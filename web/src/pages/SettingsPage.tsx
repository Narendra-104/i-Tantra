import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  RefreshCw,
  Search,
  Share2,
  Square,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../i18n/localization';
import { p2pService } from '../services/p2pTransport';

type TransportId = 'WIFI_DIRECT' | 'BLUETOOTH_RFCOMM' | 'LAN_UDP';

const OFFLINE_TRANSPORTS: Array<{ id: TransportId; name: string; desc: string }> = [
  { id: 'WIFI_DIRECT', name: 'Wi-Fi Direct (P2P)', desc: 'High throughput, auto P2P connect' },
  { id: 'BLUETOOTH_RFCOMM', name: 'Bluetooth SPP (RFCOMM)', desc: 'Low power SPP RFCOMM, auto-pair' },
  { id: 'LAN_UDP', name: 'Hotspot / LAN UDP', desc: 'Ad-hoc Hotspot UDP, 1-click mesh' },
];

const BUNDLED_ONNX_CODES = new Set(['en', 'hi', 'mr']);

export const SettingsPage: React.FC = () => {
  const {
    user,
    users,
    languageCode,
    setLanguageCode,
    autoTtsEnabled,
    toggleAutoTts,
    isTtsSpeaking,
    speakText,
    stopTts,
    isOnline,
    backendUrl,
    backendReachable,
    isLocalOfflineSession,
    wsConnected,
    pendingCount,
    updateBackendUrl,
    syncNow,
  } = useApp();
  const navigate = useNavigate();

  const langMeta = getLanguageMeta(languageCode);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Callsign dialog state (matches SettingsScreen.kt)
  const [callsign, setCallsign] = useState<string>(() => {
    try {
      return localStorage.getItem('itantra_callsign') || user?.username || 'ALPHA-1';
    } catch {
      return user?.username || 'ALPHA-1';
    }
  });
  const [editingCallsign, setEditingCallsign] = useState(false);
  const [tempCallsign, setTempCallsign] = useState(callsign);

  // Direct Network Connection state (only new addition for hybrid web/internet link)
  const [serverInput, setServerInput] = useState(backendUrl);
  const [serverFeedback, setServerFeedback] = useState<string | null>(null);
  const [testingServer, setTestingServer] = useState(false);

  // Offline link transport + Peer Discovery state (matches SettingsScreen.kt + Web Bluetooth / Wi-Fi P2P)
  const [selectedTransport, setSelectedTransport] = useState<TransportId>('WIFI_DIRECT');
  const [isScanning, setIsScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [btPeer, setBtPeer] = useState(p2pService.bluetoothPeer);
  const [wifiP2pStatus, setWifiP2pStatus] = useState(p2pService.wifiP2pStatus);
  const [wifiOfferOut, setWifiOfferOut] = useState('');
  const [wifiTokenIn, setWifiTokenIn] = useState('');
  const [manualIp, setManualIp] = useState('');
  const [manualPeers, setManualPeers] = useState<Array<{ id: string; name: string; address: string }>>([]);

  useEffect(() => {
    return p2pService.subscribeState(() => {
      setBtPeer(p2pService.bluetoothPeer);
      setWifiP2pStatus(p2pService.wifiP2pStatus);
    });
  }, []);

  // Audio & VAD toggles (matches SettingsScreen.kt)
  const [vadSensitivity, setVadSensitivity] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('itantra_vad_sensitivity'));
      return Number.isFinite(saved) && saved >= 0.2 && saved <= 0.8 ? saved : 0.5;
    } catch {
      return 0.5;
    }
  });
  const [isReadBack, setIsReadBack] = useState<boolean>(() => {
    try {
      return localStorage.getItem('itantra_readback') === '1';
    } catch {
      return false;
    }
  });

  const handleSaveCallsign = () => {
    const clean = tempCallsign.trim().toUpperCase();
    if (clean) {
      setCallsign(clean);
      try {
        localStorage.setItem('itantra_callsign', clean);
      } catch {
        // ignore storage error
      }
    }
    setEditingCallsign(false);
  };

  const handleConnectDirectNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingServer(true);
    setServerFeedback(null);
    try {
      const ok = await updateBackendUrl(serverInput);
      setServerFeedback(
        ok
          ? 'Connected to Direct Network Server (FastAPI + WebSocket).'
          : 'Server unreachable on that URL. Continuing in Local Offline Mode (IndexedDB queue active).'
      );
    } catch (err) {
      setServerFeedback(err instanceof Error ? err.message : 'Invalid backend URL');
    } finally {
      setTestingServer(false);
    }
  };

  const handleBluetoothConnect = async () => {
    setSelectedTransport('BLUETOOTH_RFCOMM');
    if (btPeer) {
      p2pService.disconnectBluetooth();
      setScanNote('Disconnected Bluetooth device.');
      return;
    }
    setIsScanning(true);
    setScanNote('Opening browser Bluetooth device picker...');
    try {
      const paired = await p2pService.connectBluetooth();
      setScanNote(
        `Paired with ${paired.name}${paired.uartWritable ? ' (BLE UART ready)' : paired.gattConnected ? ' (GATT connected)' : ' (Device paired)'}`
      );
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Bluetooth pairing cancelled or unsupported.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleBluetoothSerialConnect = async () => {
    setSelectedTransport('BLUETOOTH_RFCOMM');
    if (btPeer) {
      p2pService.disconnectBluetooth();
      setScanNote('Disconnected Bluetooth device.');
      return;
    }
    setIsScanning(true);
    setScanNote('Opening Bluetooth Serial COM Port picker...');
    try {
      const paired = await p2pService.connectBluetoothSerial();
      setScanNote(`Connected to ${paired.name} (115200 baud)`);
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Bluetooth COM connection cancelled.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleStartScan = async () => {
    if (selectedTransport === 'BLUETOOTH_RFCOMM') {
      await handleBluetoothConnect();
      return;
    }
    setIsScanning(true);
    setScanNote(
      'Wi-Fi Direct / LAN mode ready: use "Create Wi-Fi Pairing Offer" below for direct browser-to-browser Wi-Fi P2P, or enter a local Hotspot Gateway IP (e.g. 192.168.43.1:8000).'
    );
  };

  const handleCreateWifiOffer = async () => {
    setScanNote(null);
    try {
      const token = await p2pService.createWifiOffer(callsign || user?.username || 'iTantra-Web');
      setWifiOfferOut(token);
      setScanNote('Wi-Fi P2P Offer generated! Copy & send it to the second device, then paste their Answer below.');
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Failed to create Wi-Fi P2P offer');
    }
  };

  const handleAcceptWifiOffer = async () => {
    if (!wifiTokenIn.trim()) return;
    setScanNote(null);
    try {
      const ans = await p2pService.acceptWifiOfferAndCreateAnswer(
        wifiTokenIn,
        callsign || user?.username || 'iTantra-Web'
      );
      setWifiOfferOut(ans);
      setWifiTokenIn('');
      setScanNote('Wi-Fi P2P Answer created! Copy & send it back to the first device to open direct link.');
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Invalid Wi-Fi P2P offer code');
    }
  };

  const handleCompleteWifiAnswer = async () => {
    if (!wifiTokenIn.trim()) return;
    setScanNote(null);
    try {
      await p2pService.completeWifiAnswer(wifiTokenIn);
      setWifiTokenIn('');
      setScanNote('Direct Wi-Fi P2P DataChannel active!');
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Invalid Wi-Fi P2P answer code');
    }
  };

  const discoveredPeers = [
    ...(btPeer
      ? [
          {
            id: `bt-${btPeer.id}`,
            name: `${btPeer.name} (Bluetooth)`,
            address: btPeer.uartWritable ? 'BLE UART Active' : btPeer.gattConnected ? 'GATT Connected' : 'Paired',
          },
        ]
      : []),
    ...(wifiP2pStatus.state === 'CONNECTED'
      ? [
          {
            id: 'wifi-p2p-active',
            name: wifiP2pStatus.peerLabel || 'Wi-Fi P2P Peer',
            address: 'Direct Wi-Fi WebRTC DataChannel',
          },
        ]
      : []),
    ...users.filter((u) => u.id !== user?.id).map((u) => ({
      id: u.id,
      name: u.full_name || u.username,
      address: u.is_online ? 'Online Peer' : 'Known Peer',
    })),
    ...manualPeers,
  ];

  const handleAddManualIp = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = manualIp.trim();
    if (!raw) return;
    const hasPort = raw.includes(':');
    const url = raw.startsWith('http://') || raw.startsWith('https://')
      ? raw
      : `http://${hasPort ? raw : `${raw}:8765`}`;
    setManualPeers((prev) => [
      ...prev.filter((p) => p.id !== `manual-${raw}`),
      { id: `manual-${raw}`, name: `Manual (${raw})`, address: raw },
    ]);
    setManualIp('');
    try {
      const ok = await updateBackendUrl(url);
      setScanNote(
        ok
          ? `Connected to Manual (${raw}) via ${url}`
          : `Added Manual (${raw}) to peers. Ensure target Android device is running i-Tantra-Hybrid on ${url}.`
      );
    } catch (err) {
      setScanNote(err instanceof Error ? err.message : 'Invalid IP / URL');
    }
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: 'var(--surface)',
    color: 'var(--text)',
    borderRadius: 8,
    padding: 12,
    border: '1px solid var(--border)',
    boxShadow: 'var(--shadow)',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {/* Header matching SettingsScreen.kt */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          aria-label="Back"
          onClick={() => navigate(-1)}
          style={{ background: 'transparent', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: 4 }}
        >
          <ArrowLeft size={20} />
        </button>
        <h1 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>LINK &amp; NETWORK SETTINGS</h1>
      </div>

      {/* App & Voice Language */}
      <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>App &amp; Voice Language</div>
          <div style={{ fontSize: '0.76rem', color: 'var(--accent)' }}>
            {langMeta.nativeName} ({langMeta.displayName})
          </div>
        </div>
        <select
          aria-label="App & Voice Language"
          value={languageCode}
          onChange={(e) => setLanguageCode(e.target.value)}
          style={{
            backgroundColor: 'var(--surface-alt)',
            color: 'var(--accent)',
            border: '1px solid var(--accent)',
            borderRadius: 6,
            padding: '0.4rem 0.7rem',
            fontWeight: 700,
            fontSize: '0.82rem',
          }}
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.nativeName} — {l.displayName}
            </option>
          ))}
        </select>
      </div>

      {/* Node Callsign */}
      <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Node Callsign</div>
          <div style={{ fontSize: '0.76rem', color: 'var(--accent)' }}>{callsign}</div>
        </div>
        <button
          type="button"
          onClick={() => {
            setTempCallsign(callsign);
            setEditingCallsign(true);
          }}
          style={{
            backgroundColor: 'var(--surface-alt)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 6,
            padding: '0.45rem 0.9rem',
            fontWeight: 700,
            fontSize: '0.82rem',
            cursor: 'pointer',
          }}
        >
          Edit
        </button>
      </div>

      {/* NEW: Direct Network Connection (only new setting added over existing source) */}
      <div style={{ marginTop: 4 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
          DIRECT NETWORK CONNECTION
        </div>
        <div style={{ ...cardStyle, borderColor: backendReachable && !isLocalOfflineSession ? 'var(--accent)' : 'var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 8,
                  backgroundColor: 'var(--surface-alt)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Globe size={20} color={backendReachable && !isLocalOfflineSession ? 'var(--accent)' : 'var(--text-muted)'} aria-hidden="true" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.84rem', color: backendReachable && !isLocalOfflineSession ? 'var(--accent)' : 'var(--text)' }}>
                  Internet / FastAPI Direct Server
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {isLocalOfflineSession || !backendReachable
                    ? 'Local Offline Mode • Local IndexedDB Queue'
                    : isOnline
                    ? wsConnected
                      ? 'Backend Online • WS Live Sync'
                      : 'Backend Online • WS Reconnecting'
                    : 'Offline'}
                </div>
              </div>
            </div>

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => void syncNow()}
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  color: 'var(--accent)',
                  border: '1px solid var(--accent)',
                  borderRadius: 6,
                  padding: '0.35rem 0.7rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={12} aria-hidden="true" />
                <span>Sync ({pendingCount})</span>
              </button>
            )}
          </div>

          <form onSubmit={handleConnectDirectNetwork} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="settings-backend-url" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Direct Network Server URL (leave blank for /api/v1 on same origin)
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                id="settings-backend-url"
                value={serverInput}
                onChange={(e) => setServerInput(e.target.value)}
                placeholder="https://your-fastapi-server.example.com/api/v1 (blank = same-origin /api/v1)"
                style={{
                  flex: 1,
                  minWidth: 180,
                  padding: '0.5rem 0.7rem',
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--surface-alt)',
                  color: 'var(--text)',
                  fontSize: '0.84rem',
                }}
              />
              <button
                type="submit"
                disabled={testingServer}
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                  border: 'none',
                  borderRadius: 6,
                  padding: '0 0.9rem',
                  minHeight: 38,
                  fontWeight: 800,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                }}
              >
                {testingServer ? 'TESTING...' : 'CONNECT'}
              </button>
              <button
                type="button"
                disabled={testingServer}
                onClick={async () => {
                  setServerInput('/api/v1');
                  setTestingServer(true);
                  const ok = await updateBackendUrl('');
                  setTestingServer(false);
                  setServerFeedback(
                    ok
                      ? 'Connected to built-in Direct Network Server (/api/v1).'
                      : 'Built-in /api/v1 unreachable on this host.'
                  );
                }}
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  color: 'var(--text)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '0 0.75rem',
                  minHeight: 38,
                  fontWeight: 700,
                  fontSize: '0.74rem',
                  cursor: 'pointer',
                }}
              >
                Use Default
              </button>
            </div>
            {serverFeedback && (
              <div role="status" style={{ fontSize: '0.76rem', color: 'var(--accent)', fontWeight: 600 }}>
                {serverFeedback}
              </div>
            )}
          </form>
        </div>
      </div>

      {/* OFFLINE LINK TRANSPORT (matches SettingsScreen.kt) */}
      <div style={{ marginTop: 4 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
          OFFLINE LINK TRANSPORT
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {OFFLINE_TRANSPORTS.map((t) => {
            const isSelected = selectedTransport === t.id;
            const IconComp = t.id === 'WIFI_DIRECT' ? Wifi : t.id === 'BLUETOOTH_RFCOMM' ? Bluetooth : Share2;
            return (
              <div
                key={t.id}
                style={{
                  ...cardStyle,
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 8,
                      backgroundColor: 'var(--surface-alt)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconComp size={19} color={isSelected ? 'var(--accent)' : 'var(--text-muted)'} aria-hidden="true" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: isSelected ? 'var(--accent)' : 'var(--text)' }}>
                      {t.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t.desc}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (t.id === 'BLUETOOTH_RFCOMM') {
                      void handleBluetoothConnect();
                    } else {
                      setSelectedTransport(t.id);
                    }
                  }}
                  style={{
                    backgroundColor:
                      (t.id === 'BLUETOOTH_RFCOMM' && btPeer) || (t.id !== 'BLUETOOTH_RFCOMM' && isSelected)
                        ? 'var(--surface-alt)'
                        : 'var(--accent)',
                    color:
                      (t.id === 'BLUETOOTH_RFCOMM' && btPeer) || (t.id !== 'BLUETOOTH_RFCOMM' && isSelected)
                        ? 'var(--accent)'
                        : 'var(--accent-ink)',
                    border: `1px solid ${
                      (t.id === 'BLUETOOTH_RFCOMM' && btPeer) || (t.id !== 'BLUETOOTH_RFCOMM' && isSelected)
                        ? 'var(--accent)'
                        : 'transparent'
                    }`,
                    borderRadius: 6,
                    padding: '6px 12px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                  }}
                >
                  {((t.id === 'BLUETOOTH_RFCOMM' && btPeer) || (t.id !== 'BLUETOOTH_RFCOMM' && isSelected)) && (
                    <CheckCircle2 size={13} aria-hidden="true" />
                  )}
                  <span>
                    {t.id === 'BLUETOOTH_RFCOMM'
                      ? btPeer
                        ? 'CONNECTED'
                        : 'PAIR BT'
                      : isSelected
                      ? 'SELECTED'
                      : 'CONNECT'}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* PEER DISCOVERY & PAIRING */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>PEER DISCOVERY &amp; PAIRING</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => void handleStartScan()}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontWeight: 700, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
            >
              <Search size={14} aria-hidden="true" />
              <span>{selectedTransport === 'BLUETOOTH_RFCOMM' ? 'Pair Bluetooth' : 'Scan'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsScanning(false);
                setScanNote(null);
              }}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '0.78rem', cursor: 'pointer' }}
            >
              Stop
            </button>
          </div>
        </div>

        <div style={cardStyle}>
          {scanNote && (
            <div role="status" style={{ fontSize: '0.76rem', color: 'var(--warn)', marginBottom: discoveredPeers.length > 0 ? 8 : 0 }}>
              {scanNote}
            </div>
          )}
          {discoveredPeers.length === 0 ? (
            !scanNote && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                No peers discovered. Press &apos;Scan&apos; to discover nearby devices or connect Direct Network above.
              </div>
            )
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {discoveredPeers.map((p) => (
                <div
                  key={p.id}
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderRadius: 6,
                    padding: '8px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--accent)' }}>{p.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{p.address}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/messages')}
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                      border: 'none',
                      borderRadius: 6,
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Message
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bluetooth Connection Options (BLE + Classic SPP Serial COM) */}
      {selectedTransport === 'BLUETOOTH_RFCOMM' && (
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>Direct Bluetooth Options</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Web Bluetooth scans active BLE devices; on Desktop Chrome/Edge you can also connect a OS-paired Classic Bluetooth SPP Serial COM port:
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" style={{ minHeight: 36, fontSize: '0.76rem' }} onClick={() => void handleBluetoothConnect()}>
              {btPeer ? 'Disconnect Bluetooth' : 'Pair BLE Device'}
            </button>
            <button type="button" className="btn btn-secondary" style={{ minHeight: 36, fontSize: '0.76rem' }} onClick={() => void handleBluetoothSerialConnect()}>
              Connect Bluetooth COM Port
            </button>
          </div>
        </div>
      )}

      {/* Direct Wi-Fi P2P (WebRTC Local Subnet) Pairing */}
      {selectedTransport === 'WIFI_DIRECT' && (
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              Direct Wi-Fi P2P Link (Zero-Internet Local Subnet)
            </div>
            <span className={`badge ${wifiP2pStatus.state === 'CONNECTED' ? 'badge-ok' : 'badge-info'}`}>
              {wifiP2pStatus.state}
            </span>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Connect two browsers on the same Wi-Fi or Hotspot without Internet:
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" style={{ minHeight: 36, fontSize: '0.76rem' }} onClick={() => void handleCreateWifiOffer()}>
              Create Wi-Fi Pairing Offer
            </button>
            {wifiP2pStatus.state !== 'IDLE' && (
              <button type="button" className="btn btn-secondary" style={{ minHeight: 36, fontSize: '0.76rem' }} onClick={() => p2pService.disconnectWifiP2p()}>
                Disconnect P2P
              </button>
            )}
          </div>
          {wifiOfferOut && (
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                aria-label="Generated Wi-Fi Pairing Code"
                readOnly
                value={wifiOfferOut}
                className="input"
                style={{ minHeight: 36, fontSize: '0.74rem' }}
              />
              <button
                type="button"
                aria-label="Copy Pairing Code"
                className="btn btn-secondary"
                style={{ minHeight: 36, padding: '0 0.75rem' }}
                onClick={() => void navigator.clipboard?.writeText(wifiOfferOut)}
              >
                <Copy size={14} />
              </button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input
              aria-label="Paste Peer Wi-Fi Pairing Code"
              value={wifiTokenIn}
              onChange={(e) => setWifiTokenIn(e.target.value)}
              placeholder="Paste Offer or Answer code from peer device..."
              className="input"
              style={{ flex: 1, minWidth: 160, minHeight: 36, fontSize: '0.78rem' }}
            />
            <button type="button" className="btn btn-secondary" style={{ minHeight: 36, fontSize: '0.75rem' }} onClick={() => void handleAcceptWifiOffer()}>
              Accept Offer
            </button>
            <button type="button" className="btn btn-primary" style={{ minHeight: 36, fontSize: '0.75rem' }} onClick={() => void handleCompleteWifiAnswer()}>
              Complete Answer
            </button>
          </div>
        </div>
      )}

      {/* Add Manual IP (Fallback if Broadcast blocked) — matches existing Android SettingsScreen.kt */}
      <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
          Add Manual IP (Fallback if Broadcast blocked)
        </div>
        <form onSubmit={(e) => void handleAddManualIp(e)} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            aria-label="IP Address"
            value={manualIp}
            onChange={(e) => setManualIp(e.target.value)}
            placeholder="IP Address (e.g. 192.168.43.1)"
            style={{
              flex: 1,
              padding: '0.5rem 0.7rem',
              borderRadius: 6,
              border: '1px solid var(--border)',
              backgroundColor: 'var(--surface-alt)',
              color: 'var(--text)',
            }}
          />
          <button
            type="submit"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
              border: 'none',
              borderRadius: 6,
              padding: '0.5rem 1rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Add
          </button>
        </form>
        {selectedTransport === 'LAN_UDP' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            <span>Local Hotspot Broadcast: 255.255.255.255</span>
            <button
              type="button"
              onClick={async () => {
                const ok = await updateBackendUrl('http://192.168.43.1:8765');
                setScanNote(
                  ok
                    ? 'Connected directly to Android Wi-Fi Hotspot (192.168.43.1:8765)!'
                    : 'Hotspot default 192.168.43.1:8765 unreachable from this browser.'
                );
              }}
              style={{
                background: 'transparent',
                border: '1px solid var(--accent)',
                borderRadius: 6,
                padding: '2px 8px',
                color: 'var(--accent)',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Connect Hotspot (192.168.43.1)
            </button>
          </div>
        )}
      </div>

      {/* SILERO VAD SPEECH SENSITIVITY */}
      <div>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
          SILERO VAD SPEECH SENSITIVITY
        </div>
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 500 }}>Speech Threshold</span>
            <strong style={{ fontSize: '0.84rem', color: 'var(--accent)' }}>{vadSensitivity.toFixed(2)}</strong>
          </div>
          <input
            aria-label="Speech Threshold"
            type="range"
            min="0.2"
            max="0.8"
            step="0.05"
            value={vadSensitivity}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVadSensitivity(v);
              try {
                localStorage.setItem('itantra_vad_sensitivity', String(v));
              } catch {
                // ignore
              }
            }}
            style={{ width: '100%', accentColor: 'var(--accent)' }}
          />
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
            Higher threshold requires louder/clearer speech to trigger transmission.
          </div>
        </div>
      </div>

      {/* Read-Back Before Sending */}
      <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Read-Back Before Sending</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Speaks recognized text back to sender before packet transmission
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isReadBack}
          aria-label="Read-Back Before Sending"
          onClick={() => {
            const next = !isReadBack;
            setIsReadBack(next);
            try {
              localStorage.setItem('itantra_readback', next ? '1' : '0');
            } catch {
              // ignore
            }
          }}
          style={{
            backgroundColor: isReadBack ? 'var(--accent)' : 'var(--surface-alt)',
            color: isReadBack ? 'var(--accent-ink)' : 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 999,
            padding: '5px 14px',
            fontWeight: 800,
            fontSize: '0.75rem',
            cursor: 'pointer',
          }}
        >
          {isReadBack ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* OFFLINE TEXT-TO-SPEECH (TTS) */}
      <div>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
          OFFLINE TEXT-TO-SPEECH (TTS)
        </div>
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>Auto-Read Incoming Messages</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Automatically synthesizes voice for ordinary incoming chat messages
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoTtsEnabled}
              aria-label="Auto-Read Incoming Messages"
              onClick={toggleAutoTts}
              style={{
                backgroundColor: autoTtsEnabled ? 'var(--accent)' : 'var(--surface-alt)',
                color: autoTtsEnabled ? 'var(--accent-ink)' : 'var(--text)',
                border: '1px solid var(--border)',
                borderRadius: 999,
                padding: '5px 14px',
                fontWeight: 800,
                fontSize: '0.75rem',
                cursor: 'pointer',
              }}
            >
              {autoTtsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Selected Voice Language:</div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                {langMeta.displayName} ({langMeta.nativeName})
              </div>
            </div>
            <span
              style={{
                padding: '3px 8px',
                borderRadius: 6,
                fontSize: '0.68rem',
                fontWeight: 800,
                border: `1px solid ${ttsSupported ? 'var(--accent)' : 'var(--danger)'}`,
                color: ttsSupported ? 'var(--accent)' : 'var(--danger)',
              }}
            >
              {ttsSupported ? 'OFFLINE READY' : 'UNAVAILABLE'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              disabled={isTtsSpeaking}
              onClick={() => speakText(`iTantra voice test active in ${langMeta.displayName}`, languageCode)}
              style={{
                flex: 1,
                height: 40,
                backgroundColor: isTtsSpeaking ? 'var(--surface-alt)' : 'var(--accent)',
                color: isTtsSpeaking ? 'var(--text-muted)' : 'var(--accent-ink)',
                border: 'none',
                borderRadius: 8,
                fontWeight: 800,
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Volume2 size={16} aria-hidden="true" />
              <span>Test Offline Voice</span>
            </button>
            {isTtsSpeaking && (
              <button
                type="button"
                onClick={stopTts}
                style={{
                  height: 40,
                  padding: '0 12px',
                  backgroundColor: 'var(--danger)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <Square size={14} aria-hidden="true" />
                <span>STOP</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/tts')}
            style={{
              height: 40,
              borderRadius: 8,
              border: '1px solid var(--accent)',
              backgroundColor: 'transparent',
              color: 'var(--accent)',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: 'pointer',
            }}
          >
            Open Text-to-Speech (TTS) Studio
          </button>
        </div>
      </div>

      {/* LANGUAGE MODEL PACKS (11 LANGUAGES) */}
      <div>
        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 6 }}>
          LANGUAGE MODEL PACKS (11 LANGUAGES)
        </div>
        <button
          type="button"
          onClick={() => navigate('/manage-languages')}
          style={{
            width: '100%',
            height: 42,
            borderRadius: 8,
            border: 'none',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-ink)',
            fontWeight: 800,
            fontSize: '0.84rem',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            cursor: 'pointer',
            marginBottom: 8,
          }}
        >
          <Download size={16} aria-hidden="true" />
          <span>Manage Offline Language Packs</span>
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isBundled = BUNDLED_ONNX_CODES.has(lang.code);
            return (
              <div
                key={lang.code}
                style={{
                  ...cardStyle,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                    {lang.displayName} ({lang.nativeName})
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    STT: ONNX Conformer • TTS: {ttsSupported ? 'Browser / System' : 'Unavailable'}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.72rem', color: isBundled ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {isBundled ? 'BUNDLED' : 'ON-DEMAND'}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{isBundled ? 'Android APK' : '~80 MB'}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Edit Node Callsign Dialog */}
      {editingCallsign && (
        <div role="dialog" aria-modal="true" aria-labelledby="edit-callsign-title" className="itantra-modal-backdrop">
          <div className="itantra-modal">
            <h2 id="edit-callsign-title" style={{ margin: '0 0 10px', fontSize: '1rem', color: 'var(--text)' }}>
              Change Node Callsign
            </h2>
            <label htmlFor="callsign-input" style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              Callsign (e.g. ALPHA-1)
            </label>
            <input
              id="callsign-input"
              className="input"
              value={tempCallsign}
              onChange={(e) => setTempCallsign(e.target.value.toUpperCase())}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingCallsign(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSaveCallsign}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
