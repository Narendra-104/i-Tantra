import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneCall, PhoneOff, Send, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getLanguageMeta, speakBrowserTts } from '../i18n/localization';

type CallState = 'IDLE' | 'OUTGOING_CALL' | 'CONNECTED';

function playDialToneBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 440;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    window.setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, 350);
  } catch {
    // ignore audio context block
  }
}

export const DialPage: React.FC = () => {
  const { user, users, departments, messages, sendHybridMessage, languageCode } = useApp();
  const langMeta = getLanguageMeta(languageCode);

  const [selectedPeer, setSelectedPeer] = useState<string>('NDRF');
  const [customPeer, setCustomPeer] = useState('');
  const [callState, setCallState] = useState<CallState>('IDLE');
  const [isMuted, setIsMuted] = useState(false);
  const [isMicListening, setIsMicListening] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [voiceSegment, setVoiceSegment] = useState('');
  const [dialNote, setDialNote] = useState<string | null>(null);
  const recRef = useRef<{ stop?: () => void } | null>(null);

  const availableTargets = [
    ...users.filter((u) => u.id !== user?.id).map((u) => ({ id: u.id, label: `${u.full_name} (@${u.username})` })),
    ...departments.map((d) => ({ id: d.id, label: `${d.display_name} (${d.id})` })),
  ];

  const activeTarget = customPeer.trim() || selectedPeer;

  useEffect(() => {
    if (!selectedPeer && availableTargets.length > 0) {
      setSelectedPeer(availableTargets[0].id);
    }
  }, [availableTargets, selectedPeer]);

  useEffect(() => {
    if (callState !== 'CONNECTED') return;
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop?.();
      } catch {
        // ignore
      }
    };
  }, []);

  const formatDuration = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const stopCallMic = () => {
    setIsMicListening(false);
    try {
      recRef.current?.stop?.();
    } catch {
      // ignore
    }
    recRef.current = null;
  };

  const startCallMic = () => {
    if (isMuted) return;
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (typeof SpeechRec !== 'function') {
      setDialNote('Voice dictation needs Chrome/Edge; type speech packet below.');
      return;
    }
    try {
      const rec = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<{ isFinal?: boolean; 0?: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      })();
      rec.lang = langMeta.bcp47;
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (ev) => {
        const lastIdx = ev.results.length - 1;
        const result = ev.results[lastIdx];
        const spoken = result?.[0]?.transcript?.trim() || '';
        if (spoken) {
          setVoiceSegment(spoken);
          if (result?.isFinal && activeTarget) {
            setVoiceSegment('');
            void sendHybridMessage({
              content: `[CALL] ${spoken}`,
              receiver_id: activeTarget,
              priority: 'NORMAL',
            });
          }
        }
      };
      rec.onerror = () => setIsMicListening(false);
      rec.onend = () => setIsMicListening(false);
      recRef.current = rec;
      rec.start();
      setIsMicListening(true);
      setDialNote('Call microphone active — speak to transmit.');
    } catch {
      setIsMicListening(false);
    }
  };

  const handleStartCall = async () => {
    if (!activeTarget) return;
    playDialToneBeep();
    setCallState('OUTGOING_CALL');
    setCallSeconds(0);
    setDialNote(null);
    await sendHybridMessage({
      content: `[CALL-SIGNAL] Voice call started by ${user?.full_name || 'Operator'}`,
      receiver_id: activeTarget,
      priority: 'URGENT',
    });
    window.setTimeout(() => {
      setCallState((prev) => {
        if (prev === 'OUTGOING_CALL') {
          return 'CONNECTED';
        }
        return prev;
      });
    }, 500);
  };

  const handleEndCall = () => {
    stopCallMic();
    setCallState('IDLE');
    setDialNote('Call ended.');
  };

  const handleSendSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = voiceSegment.trim();
    if (!clean || !activeTarget || isMuted) return;
    setVoiceSegment('');
    await sendHybridMessage({
      content: clean,
      receiver_id: activeTarget,
      priority: 'NORMAL',
    });
    speakBrowserTts(clean, languageCode);
  };

  const callTranscripts = messages.filter(
    (m) =>
      !m.content.startsWith('[TRACK-ME]') &&
      (m.receiver_id === activeTarget || m.sender_id === activeTarget || m.department_id === activeTarget)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.9rem', minHeight: 'calc(100vh - 155px)' }}>
      {/* Header matching DialScreen.kt */}
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>DIAL / VOICE CALL</h1>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Hands-free Speech-over-Packet Telephony
          </div>
        </div>
        {callState !== 'IDLE' && (
          <span
            style={{
              padding: '4px 10px',
              borderRadius: 12,
              fontSize: '0.76rem',
              fontWeight: 700,
              border: `1px solid ${callState === 'CONNECTED' ? '#00E676' : '#8B949E'}`,
              backgroundColor: callState === 'CONNECTED' ? 'rgba(0,230,118,0.2)' : 'var(--surface-alt)',
              color: callState === 'CONNECTED' ? 'var(--accent)' : 'var(--text)',
            }}
          >
            {callState === 'CONNECTED' ? formatDuration(callSeconds) : 'CALLING'}
          </span>
        )}
      </div>

      {/* Recipient Selector Card */}
      {callState === 'IDLE' && (
        <div
          className="card"
          style={{
            width: '100%',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <label htmlFor="dial-recipient" style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Call Recipient:
          </label>
          <select
            id="dial-recipient"
            className="select"
            value={selectedPeer}
            onChange={(e) => {
              setSelectedPeer(e.target.value);
              setCustomPeer('');
            }}
          >
            {availableTargets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            aria-label="Or enter custom Peer ID or Callsign"
            className="input"
            value={customPeer}
            onChange={(e) => setCustomPeer(e.target.value)}
            placeholder="Or enter custom Peer ID / Callsign directly..."
          />
        </div>
      )}

      {/* Pulsing Call Avatar */}
      <div
        style={{
          width: 102,
          height: 102,
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: `3px solid ${
            callState === 'CONNECTED'
              ? isMuted
                ? '#FF9800'
                : '#00E676'
              : callState === 'OUTGOING_CALL'
              ? '#00E5FF'
              : '#64748B'
          }`,
          backgroundColor:
            callState === 'CONNECTED'
              ? isMuted
                ? 'rgba(255,152,0,0.22)'
                : 'rgba(0,230,118,0.22)'
              : callState === 'OUTGOING_CALL'
              ? 'rgba(0,229,255,0.22)'
              : '#161A22',
        }}
      >
        {callState === 'CONNECTED' ? (
          <PhoneCall size={42} color={isMuted ? '#FF9800' : '#00E676'} aria-hidden="true" />
        ) : callState === 'OUTGOING_CALL' ? (
          <Phone size={42} color="#00E5FF" aria-hidden="true" />
        ) : (
          <User size={42} color="#64748B" aria-hidden="true" />
        )}
      </div>

      <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>
        {callState === 'OUTGOING_CALL'
          ? `Calling ${activeTarget}...`
          : availableTargets.find((t) => t.id === activeTarget)?.label || activeTarget || 'Select Peer'}
      </div>

      {dialNote && (
        <div role="status" style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 600 }}>
          {dialNote}
        </div>
      )}

      {/* Live Call Transcript Card */}
      <div
        className="card"
        style={{
          width: '100%',
          flex: 1,
          minHeight: 190,
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>
          <span>LIVE CALL TRANSCRIPT</span>
          <span>{callTranscripts.length} segments</span>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {callTranscripts.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)', padding: '1rem' }}>
              Tap START CALL to initiate hands-free voice exchange.
              <br />
              Speak via Mic or type speech packets during the call.
            </div>
          ) : (
            callTranscripts.map((seg) => {
              const isMe = seg.sender_id === user?.id;
              return (
                <div key={seg.idempotency_key} style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
                  <div
                    style={{
                      backgroundColor: isMe ? '#004D00' : '#212631',
                      border: `1px solid ${isMe ? 'rgba(0,230,118,0.5)' : 'rgba(148,163,184,0.3)'}`,
                      borderRadius: 8,
                      padding: '6px 10px',
                      maxWidth: '80%',
                      color: '#FFFFFF',
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: isMe ? '#00E676' : '#00E5FF' }}>
                      {isMe ? 'Me' : seg.sender_name || seg.sender_id}
                    </div>
                    <div style={{ fontSize: '0.88rem' }}>{seg.content}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {callState === 'CONNECTED' && (
          <form onSubmit={handleSendSegment} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <button
              type="button"
              className={`btn ${isMicListening ? 'btn-primary' : 'btn-secondary'}`}
              disabled={isMuted}
              onClick={() => (isMicListening ? stopCallMic() : startCallMic())}
              aria-label="Toggle call microphone dictation"
              style={{ padding: '0 0.7rem' }}
            >
              {isMicListening ? <Mic size={16} /> : <MicOff size={16} />}
            </button>
            <input
              aria-label="Voice caption text"
              className="input"
              value={voiceSegment}
              onChange={(e) => setVoiceSegment(e.target.value)}
              placeholder={isMuted ? 'Microphone muted...' : 'Speak or type speech packet...'}
              disabled={isMuted}
            />
            <button type="submit" aria-label="Send voice caption" className="btn btn-primary" disabled={isMuted || !voiceSegment.trim()}>
              <Send size={16} aria-hidden="true" />
            </button>
          </form>
        )}
      </div>

      {/* Call Control Buttons */}
      <div style={{ width: '100%' }}>
        {callState === 'IDLE' && (
          <button
            type="button"
            disabled={!activeTarget}
            onClick={() => void handleStartCall()}
            className="btn btn-primary"
            style={{ width: '100%', height: 50, fontSize: '0.95rem' }}
          >
            <Phone size={18} aria-hidden="true" />
            <span>START CALL</span>
          </button>
        )}

        {callState === 'OUTGOING_CALL' && (
          <button
            type="button"
            onClick={handleEndCall}
            className="btn btn-danger"
            style={{ width: '100%', height: 50, fontSize: '0.95rem' }}
          >
            <PhoneOff size={18} aria-hidden="true" />
            <span>CANCEL CALL</span>
          </button>
        )}

        {callState === 'CONNECTED' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="button"
              onClick={() => {
                if (!isMuted) stopCallMic();
                setIsMuted((m) => !m);
              }}
              className="btn btn-secondary"
              style={{
                height: 50,
                borderColor: isMuted ? '#FF9800' : 'var(--border)',
                color: isMuted ? '#FF9800' : 'var(--text)',
              }}
            >
              {isMuted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
              <span>{isMuted ? 'UNMUTE' : 'MUTE'}</span>
            </button>
            <button type="button" onClick={handleEndCall} className="btn btn-danger" style={{ height: 50 }}>
              <PhoneOff size={18} aria-hidden="true" />
              <span>END CALL</span>
            </button>
          </div>
        )}
      </div>

      <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>
        Speech-over-Packet • Live packet transcript • Remote speaks via browser TTS
      </p>
    </div>
  );
};
