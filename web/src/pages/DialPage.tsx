import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Phone, PhoneCall, PhoneOff, Send, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { speakBrowserTts } from '../i18n/localization';

type CallState = 'IDLE' | 'OUTGOING_CALL' | 'CONNECTED';

export const DialPage: React.FC = () => {
  const { user, users, departments, messages, sendHybridMessage, languageCode } = useApp();

  const [selectedPeer, setSelectedPeer] = useState<string>('');
  const [callState, setCallState] = useState<CallState>('IDLE');
  const [isMuted, setIsMuted] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [voiceSegment, setVoiceSegment] = useState('');

  const availableTargets = [
    ...users.filter((u) => u.id !== user?.id).map((u) => ({ id: u.id, label: `${u.full_name} (@${u.username})` })),
    ...departments.map((d) => ({ id: d.id, label: `${d.display_name} (${d.id})` })),
  ];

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

  const formatDuration = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleStartCall = async () => {
    if (!selectedPeer) return;
    setCallState('OUTGOING_CALL');
    setCallSeconds(0);
    await sendHybridMessage({
      content: `[CALL-SIGNAL] Voice call initiated by ${user?.full_name || 'Operator'}`,
      receiver_id: selectedPeer,
      priority: 'URGENT',
    });
    window.setTimeout(() => {
      setCallState((prev) => (prev === 'OUTGOING_CALL' ? 'CONNECTED' : prev));
    }, 800);
  };

  const handleSendSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = voiceSegment.trim();
    if (!clean || !selectedPeer || isMuted) return;
    setVoiceSegment('');
    await sendHybridMessage({
      content: clean,
      receiver_id: selectedPeer,
      priority: 'NORMAL',
    });
    speakBrowserTts(clean, languageCode);
  };

  const callTranscripts = messages.filter(
    (m) =>
      !m.content.startsWith('[TRACK-ME]') &&
      (m.receiver_id === selectedPeer || m.sender_id === selectedPeer || m.department_id === selectedPeer)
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
              backgroundColor: callState === 'CONNECTED' ? 'rgba(0,230,118,0.2)' : '#212631',
              color: callState === 'CONNECTED' ? '#00E676' : '#CBD5E1',
            }}
          >
            {callState === 'CONNECTED' ? formatDuration(callSeconds) : 'CALLING'}
          </span>
        )}
      </div>

      {/* Recipient Selector Card */}
      {callState === 'IDLE' && (
        <div
          style={{
            width: '100%',
            backgroundColor: '#161A22',
            border: '1px solid #30363D',
            borderRadius: 10,
            padding: 12,
          }}
        >
          <label htmlFor="dial-recipient" style={{ display: 'block', fontSize: '0.78rem', color: '#CBD5E1', marginBottom: 6 }}>
            Call Recipient:
          </label>
          <select
            id="dial-recipient"
            value={selectedPeer}
            onChange={(e) => setSelectedPeer(e.target.value)}
            style={{
              width: '100%',
              backgroundColor: '#F1F5F9',
              color: '#0F172A',
              border: '1px solid #94A3B8',
              borderRadius: 8,
              padding: '0.65rem 0.75rem',
              fontWeight: 600,
            }}
          >
            {availableTargets.length === 0 ? (
              <option value="">No peers available</option>
            ) : (
              availableTargets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))
            )}
          </select>
        </div>
      )}

      {/* Pulsing Call Avatar */}
      <div
        style={{
          width: 108,
          height: 108,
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
          <PhoneCall size={46} color={isMuted ? '#FF9800' : '#00E676'} aria-hidden="true" />
        ) : callState === 'OUTGOING_CALL' ? (
          <Phone size={46} color="#00E5FF" aria-hidden="true" />
        ) : (
          <User size={46} color="#64748B" aria-hidden="true" />
        )}
      </div>

      <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>
        {callState === 'OUTGOING_CALL'
          ? `Calling ${selectedPeer}...`
          : availableTargets.find((t) => t.id === selectedPeer)?.label || selectedPeer || 'Select Peer'}
      </div>

      {/* Live Call Transcript Card */}
      <div
        style={{
          width: '100%',
          flex: 1,
          minHeight: 190,
          backgroundColor: '#161A22',
          border: '1px solid #30363D',
          borderRadius: 10,
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700, color: '#8B949E', paddingBottom: 6, borderBottom: '1px solid #30363D' }}>
          <span>LIVE CALL TRANSCRIPT</span>
          <span>{callTranscripts.length} segments</span>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {callTranscripts.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', fontSize: '0.8rem', color: '#8B949E', padding: '1rem' }}>
              Start a call to initiate hands-free voice exchange.
              <br />
              (Speech segments sync via WebSocket / IndexedDB &amp; speak via TTS)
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
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', fontWeight: 700, color: isMe ? '#00E676' : '#00E5FF' }}>
                      {isMe ? 'Me' : seg.sender_name || seg.sender_id}
                    </div>
                    <div style={{ fontSize: '0.88rem', color: '#FFFFFF' }}>{seg.content}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {callState === 'CONNECTED' && (
          <form onSubmit={handleSendSegment} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <input
              className="input"
              value={voiceSegment}
              onChange={(e) => setVoiceSegment(e.target.value)}
              placeholder={isMuted ? 'Microphone muted...' : 'Speak or type speech packet...'}
              disabled={isMuted}
            />
            <button type="submit" className="btn btn-primary" disabled={isMuted || !voiceSegment.trim()}>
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
            disabled={!selectedPeer}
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
            onClick={() => setCallState('IDLE')}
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
              onClick={() => setIsMuted((m) => !m)}
              className="btn btn-secondary"
              style={{
                height: 50,
                borderColor: isMuted ? '#FF9800' : '#64748B',
                color: isMuted ? '#FF9800' : '#FFFFFF',
              }}
            >
              {isMuted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
              <span>{isMuted ? 'UNMUTE' : 'MUTE'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCallState('IDLE')}
              className="btn btn-danger"
              style={{ height: 50 }}
            >
              <PhoneOff size={18} aria-hidden="true" />
              <span>END CALL</span>
            </button>
          </div>
        )}
      </div>

      <p style={{ margin: 0, fontSize: '0.7rem', color: '#8B949E', textAlign: 'center' }}>
        Speech-over-Packet • Live packet transcript • Remote speaks via browser TTS
      </p>
    </div>
  );
};
