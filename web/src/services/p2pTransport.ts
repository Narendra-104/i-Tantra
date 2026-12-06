export interface PairedBluetoothPeer {
  id: string;
  name: string;
  gattConnected: boolean;
  uartWritable: boolean;
}

export interface WifiP2pStatus {
  state: 'IDLE' | 'GATHERING' | 'WAITING_ANSWER' | 'CONNECTED' | 'ERROR';
  peerLabel?: string;
  error?: string;
}

export interface P2pPacket {
  type: 'MESSAGE' | 'SOS' | 'LOCATION';
  idempotency_key: string;
  sender_name: string;
  sender_id: string;
  department_id?: string | null;
  content: string;
  priority: 'NORMAL' | 'URGENT' | 'SOS';
  language: string;
  timestamp: string;
  latitude?: number | null;
  longitude?: number | null;
}

type PacketListener = (packet: P2pPacket, source: 'BLUETOOTH' | 'WIFI_P2P') => void;

// Nordic UART BLE Service UUIDs commonly used by BLE mesh/bridge firmware
const NUS_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const NUS_RX_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const NUS_TX_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

interface NavigatorBluetoothDevice {
  id: string;
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<{
          writeValue?: (data: BufferSource) => Promise<void>;
          startNotifications?: () => Promise<void>;
          addEventListener?: (evt: string, fn: (ev: { target?: { value?: DataView } }) => void) => void;
        }>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener?: (evt: string, fn: () => void) => void;
}

function encodeSignal(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function decodeSignal<T>(token: string): T {
  const clean = token.trim();
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 1500): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, timeoutMs);
    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        window.clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

class HybridBrowserP2pService {
  private bluetoothDevice: NavigatorBluetoothDevice | null = null;
  private bleWriteChar: { writeValue?: (data: BufferSource) => Promise<void> } | null = null;
  private rtcPeer: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private packetListeners = new Set<PacketListener>();
  private stateListeners = new Set<() => void>();

  public bluetoothPeer: PairedBluetoothPeer | null = null;
  public wifiP2pStatus: WifiP2pStatus = { state: 'IDLE' };

  constructor() {
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel('itantra_local_wifi_mesh');
        this.broadcastChannel.onmessage = (ev) => {
          if (ev.data && typeof ev.data === 'object') {
            this.emitPacket(ev.data as P2pPacket, 'WIFI_P2P');
          }
        };
      } catch {
        // ignore if unsupported
      }
    }
  }

  subscribePackets(listener: PacketListener): () => void {
    this.packetListeners.add(listener);
    return () => this.packetListeners.delete(listener);
  }

  subscribeState(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  private notifyState(): void {
    for (const fn of this.stateListeners) fn();
  }

  private emitPacket(pkt: P2pPacket, source: 'BLUETOOTH' | 'WIFI_P2P'): void {
    for (const fn of this.packetListeners) fn(pkt, source);
  }

  isWebBluetoothSupported(): boolean {
    const nav = typeof navigator !== 'undefined' ? (navigator as unknown as { bluetooth?: { requestDevice?: unknown } }) : undefined;
    return Boolean(nav?.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
  }

  isWebRtcSupported(): boolean {
    return typeof RTCPeerConnection !== 'undefined';
  }

  async connectBluetooth(): Promise<PairedBluetoothPeer> {
    if (!this.isWebBluetoothSupported()) {
      throw new Error(
        'Web Bluetooth API is not available in this browser. Open in Chrome or Edge (HTTPS / localhost) on Desktop or Android, or use the i-Tantra Android APK for Classic Bluetooth RFCOMM.'
      );
    }

    const navBt = (navigator as unknown as {
      bluetooth: {
        requestDevice: (opts: Record<string, unknown>) => Promise<NavigatorBluetoothDevice>;
      };
    }).bluetooth;

    const device = await navBt.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['generic_access', 'device_information', 'battery_service', NUS_SERVICE_UUID],
    });

    this.bluetoothDevice = device;
    let gattConnected = false;
    let uartWritable = false;

    if (device.gatt) {
      try {
        const server = await device.gatt.connect();
        gattConnected = true;
        try {
          const service = await server.getPrimaryService(NUS_SERVICE_UUID);
          const rx = await service.getCharacteristic(NUS_RX_CHAR_UUID);
          this.bleWriteChar = rx;
          uartWritable = Boolean(rx?.writeValue);
          const tx = await service.getCharacteristic(NUS_TX_CHAR_UUID);
          await tx.startNotifications?.();
          tx.addEventListener?.('characteristicvaluechanged', (ev) => {
            const view = ev.target?.value;
            if (!view) return;
            try {
              const raw = new TextDecoder().decode(view.buffer);
              const parsed = JSON.parse(raw) as P2pPacket;
              this.emitPacket(parsed, 'BLUETOOTH');
            } catch {
              // non-JSON BLE frame
            }
          });
        } catch {
          // Device does not expose Nordic UART GATT; paired over standard GATT/LE
        }
      } catch {
        gattConnected = false;
      }
    }

    device.addEventListener?.('gattserverdisconnected', () => {
      if (this.bluetoothPeer && this.bluetoothPeer.id === device.id) {
        this.bluetoothPeer = { ...this.bluetoothPeer, gattConnected: false, uartWritable: false };
        this.bleWriteChar = null;
        this.notifyState();
      }
    });

    this.bluetoothPeer = {
      id: device.id,
      name: device.name || `Bluetooth Device (${device.id.slice(0, 6)})`,
      gattConnected,
      uartWritable,
    };
    this.notifyState();
    return this.bluetoothPeer;
  }

  disconnectBluetooth(): void {
    try {
      this.bluetoothDevice?.gatt?.disconnect();
    } catch {
      // ignore
    }
    this.bluetoothDevice = null;
    this.bleWriteChar = null;
    this.bluetoothPeer = null;
    this.notifyState();
  }

  private attachDataChannel(dc: RTCDataChannel, peerLabel: string): void {
    this.dataChannel = dc;
    dc.onopen = () => {
      this.wifiP2pStatus = { state: 'CONNECTED', peerLabel };
      this.notifyState();
    };
    dc.onclose = () => {
      this.wifiP2pStatus = { state: 'IDLE' };
      this.notifyState();
    };
    dc.onmessage = (ev) => {
      try {
        const pkt = JSON.parse(String(ev.data)) as P2pPacket;
        this.emitPacket(pkt, 'WIFI_P2P');
      } catch {
        // ignore malformed payload
      }
    };
  }

  async createWifiOffer(localLabel: string): Promise<string> {
    if (!this.isWebRtcSupported()) {
      throw new Error('WebRTC DataChannel is not supported in this browser.');
    }
    this.disconnectWifiP2p();
    this.wifiP2pStatus = { state: 'GATHERING' };
    this.notifyState();

    // iceServers: [] uses direct LAN/Wi-Fi/Hotspot host candidates without Internet STUN
    const pc = new RTCPeerConnection({ iceServers: [] });
    this.rtcPeer = pc;
    const dc = pc.createDataChannel('itantra-p2p', { ordered: true });
    this.attachDataChannel(dc, 'Wi-Fi P2P Peer');

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc);

    this.wifiP2pStatus = { state: 'WAITING_ANSWER', peerLabel: 'Awaiting Peer Answer' };
    this.notifyState();

    return encodeSignal({
      v: 1,
      from: localLabel,
      sdp: pc.localDescription,
    });
  }

  async acceptWifiOfferAndCreateAnswer(offerToken: string, localLabel: string): Promise<string> {
    if (!this.isWebRtcSupported()) {
      throw new Error('WebRTC DataChannel is not supported in this browser.');
    }
    const payload = decodeSignal<{ v: number; from: string; sdp: RTCSessionDescriptionInit }>(offerToken);
    this.disconnectWifiP2p();
    this.wifiP2pStatus = { state: 'GATHERING', peerLabel: payload.from };
    this.notifyState();

    const pc = new RTCPeerConnection({ iceServers: [] });
    this.rtcPeer = pc;
    pc.ondatachannel = (ev) => {
      this.attachDataChannel(ev.channel, payload.from || 'Wi-Fi P2P Host');
    };

    await pc.setRemoteDescription(payload.sdp);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceGathering(pc);

    this.wifiP2pStatus = { state: 'CONNECTED', peerLabel: payload.from || 'Wi-Fi P2P Host' };
    this.notifyState();

    return encodeSignal({
      v: 1,
      from: localLabel,
      sdp: pc.localDescription,
    });
  }

  async completeWifiAnswer(answerToken: string): Promise<void> {
    if (!this.rtcPeer) {
      throw new Error('Create a Wi-Fi Direct Pairing Offer first.');
    }
    const payload = decodeSignal<{ v: number; from: string; sdp: RTCSessionDescriptionInit }>(answerToken);
    await this.rtcPeer.setRemoteDescription(payload.sdp);
    this.wifiP2pStatus = { state: 'CONNECTED', peerLabel: payload.from || 'Wi-Fi P2P Peer' };
    this.notifyState();
  }

  disconnectWifiP2p(): void {
    try {
      this.dataChannel?.close();
      this.rtcPeer?.close();
    } catch {
      // ignore
    }
    this.dataChannel = null;
    this.rtcPeer = null;
    this.wifiP2pStatus = { state: 'IDLE' };
    this.notifyState();
  }

  async sendPacket(pkt: P2pPacket): Promise<{ sentWifiP2p: boolean; sentBle: boolean }> {
    let sentWifiP2p = false;
    let sentBle = false;

    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      try {
        this.dataChannel.send(JSON.stringify(pkt));
        sentWifiP2p = true;
      } catch {
        // ignore
      }
    }

    try {
      this.broadcastChannel?.postMessage(pkt);
    } catch {
      // ignore
    }

    if (this.bleWriteChar?.writeValue) {
      try {
        const bytes = new TextEncoder().encode(JSON.stringify(pkt));
        await this.bleWriteChar.writeValue(bytes);
        sentBle = true;
      } catch {
        // ignore
      }
    }

    return { sentWifiP2p, sentBle };
  }
}

export const p2pService = new HybridBrowserP2pService();
