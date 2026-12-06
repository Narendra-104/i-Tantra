import React, { useState } from 'react';
import {
  ArrowLeft,
  Bluetooth,
  CheckCircle2,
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

  // Offline link transport + Peer Discovery state (matches SettingsScreen.kt)
  const [selectedTransport, setSelectedTransport] = useState<TransportId>('WIFI_DIRECT');
  const [isScanning, setIsScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [manualIp, setManualIp] = useState('');
  const [manualPeers, setManualPeers] = useState<Array<{ id: string; name: string; address: string }>>([]);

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

  const handleStartScan = () => {
    setIsScanning(true);
    setScanNote(
      'Web browsers cannot directly access Bluetooth RFCOMM or Wi-Fi P2P hardware sockets. Use Direct Network Connection above for Web sync, or use the i-Tantra Android app for hardware mesh.'
    );
  };

  const discoveredPeers = [
    ...users.filter((u) => u.id !== user?.id).map((u) => ({
      id: u.id,
      name: u.full_name || u.username,
      address: u.is_online ? 'Online Peer' : 'Known Peer',
    })),
    ...manualPeers,
  ];

  const handleAddManualIp = (e: React.FormEvent) => {
    e.preventDefault();
    const ip = manualIp.trim();
    if (!ip) return;
    setManualPeers((prev) => [...prev, { id: `manual-${ip}`, name: `Node (${ip})`, address: `${ip}:9999` }]);
    setManualIp('');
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
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="settings-backend-url"
                value={serverInput}
                onChange={(e) => setServerInput(e.target.value)}
                placeholder="https://your-fastapi-server.example.com/api/v1"
                style={{
                  flex: 1,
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
                  fontWeight: 800,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                }}
              >
                {testingServer ? 'TESTING...' : 'CONNECT'}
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
                  onClick={() => setSelectedTransport(t.id)}
                  style={{
                    backgroundColor: isSelected ? 'var(--surface-alt)' : 'var(--accent)',
                    color: isSelected ? 'var(--accent)' : 'var(--accent-ink)',
                    border: `1px solid ${isSelected ? 'var(--accent)' : 'transparent'}`,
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
                  {isSelected && <CheckCircle2 size={13} aria-hidden="true" />}
                  <span>{isSelected ? 'SELECTED' : 'CONNECT'}</span>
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
              onClick={handleStartScan}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontWeight: 700, fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
            >
              <Search size={14} aria-hidden="true" />
              <span>Scan</span>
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
          {isScanning && scanNote && (
            <div style={{ fontSize: '0.76rem', color: 'var(--warn)', marginBottom: discoveredPeers.length > 0 ? 8 : 0 }}>
              {scanNote}
            </div>
          )}
          {discoveredPeers.length === 0 ? (
            !isScanning && (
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

      {/* Add Manual IP when LAN UDP is selected */}
      {selectedTransport === 'LAN_UDP' && (
        <div style={cardStyle}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 8 }}>
            Add Manual IP (Fallback if Broadcast blocked)
          </div>
          <form onSubmit={handleAddManualIp} style={{ display: 'flex', gap: 8 }}>
            <input
              aria-label="IP Address"
              value={manualIp}
              onChange={(e) => setManualIp(e.target.value)}
              placeholder="192.168.43.1"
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
                padding: '0 1rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Add
            </button>
          </form>
        </div>
      )}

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
