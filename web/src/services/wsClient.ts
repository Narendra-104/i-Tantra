import { getApiBaseUrl, getMemoryAccessToken } from './apiClient';

export type WsEventHandler = (event: Record<string, unknown>) => void;

function resolveWsBaseUrl(): string {
  const envWs = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WS_BASE_URL;
  const apiBase = getApiBaseUrl();
  if (apiBase.startsWith('https://')) {
    return `${apiBase.replace(/^https:/, 'wss:')}/ws`;
  }
  if (apiBase.startsWith('http://')) {
    return `${apiBase.replace(/^http:/, 'ws:')}/ws`;
  }
  if (envWs) return envWs;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${apiBase}/ws`;
}

export class WebSocketService {
  private ws: WebSocket | null = null;
  private listeners = new Set<WsEventHandler>();
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private attempts = 0;
  private active = false;

  subscribe(handler: WsEventHandler): () => void {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  connect(): void {
    this.active = true;
    const token = getMemoryAccessToken();
    const base = resolveWsBaseUrl();
    const url = token ? `${base}?token=${encodeURIComponent(token)}` : base;

    try {
      this.ws?.close();
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.attempts = 0;
        this.startHeartbeat();
      };

      socket.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data) as Record<string, unknown>;
          for (const listener of this.listeners) {
            listener(parsed);
          }
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = (evt) => {
        this.stopHeartbeat();
        this.emitLocal({ event: 'ws.disconnected', code: evt.code });
        if (this.active && evt.code !== 1000 && evt.code !== 1008) {
          this.scheduleReconnect();
        }
      };

      socket.onerror = () => {
        this.stopHeartbeat();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  send(payload: Record<string, unknown>): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  disconnect(): void {
    this.active = false;
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close(1000, 'Client disconnect');
    this.ws = null;
  }

  private emitLocal(evt: Record<string, unknown>): void {
    for (const listener of this.listeners) {
      listener(evt);
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      this.send({ event: 'ping', ts: Date.now() });
    }, 25000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (!this.active) return;
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    const delayMs = Math.min(30000, 1000 * Math.pow(2, Math.min(this.attempts, 5)));
    this.attempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      if (this.active) this.connect();
    }, delayMs);
  }
}

export const wsService = new WebSocketService();
