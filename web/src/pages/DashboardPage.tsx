import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Volume2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES, getLanguageMeta, getStrings } from '../i18n/localization';
import type { DepartmentId } from '../types';

const DEPT_OPTIONS: Array<{ id: DepartmentId | 'GLOBAL'; title: string }> = [
  { id: 'NDRF', title: 'NDRF / Search & Rescue' },
  { id: 'MEDICAL', title: 'Medical Response' },
  { id: 'POLICE', title: 'Police' },
  { id: 'FIRE', title: 'Fire & Disaster' },
  { id: 'RAILWAY', title: 'Railway Commission' },
  { id: 'CIVIL', title: 'Civil Defence' },
  { id: 'GLOBAL', title: 'All / Global Broadcast' },
];

const QUICK_RADIO_PHRASES = [
  'Need medical backup at entrance',
  'Route blocked ahead',
  'Area secure, standing by',
  'Requesting immediate rescue',
];

export const DashboardPage: React.FC = () => {
  const {
    languageCode,
    setLanguageCode,
    isOnline,
    backendReachable,
    isLocalOfflineSession,
    wsConnected,
    speakText,
    sendHybridMessage,
  } = useApp();
  const navigate = useNavigate();
  const strings = getStrings(languageCode);
  const langMeta = getLanguageMeta(languageCode);

  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [showRecipientModal, setShowRecipientModal] = useState(false);
  const [sendStatus, setSendStatus] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const recognitionRef = useRef<{ stop?: () => void } | null>(null);

  const connectedOnline = isOnline && backendReachable && !isLocalOfflineSession;
  const connectionLabel = connectedOnline
    ? `${strings.connectedStatus}: ${wsConnected ? 'Cloud + WS Live' : 'FastAPI Direct'}`
    : `${strings.disconnectedStatus} (IndexedDB Mesh Queue)`;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
    };
  }, []);

  const stopSpeech = () => {
    setIsRecording(false);
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  };

  const toggleMic = () => {
    if (isRecording) {
      stopSpeech();
      setSendStatus(transcript.trim() ? 'Recording stopped. Tap PLAY or SEND below.' : 'Microphone stopped.');
      return;
    }
    setSendStatus(null);
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (typeof SpeechRec !== 'function') {
      setSendStatus('Voice dictation requires Chrome/Edge. Type or pick a quick radio phrase below.');
      return;
    }
    try {
      const rec = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      })();
      rec.lang = langMeta.bcp47;
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (ev) => {
        const joined = Array.from({ length: ev.results.length })
          .map((_, i) => ev.results[i][0]?.transcript || '')
          .join(' ')
          .trim();
        if (joined) setTranscript(joined);
      };
      rec.onerror = (ev) => {
        setIsRecording(false);
        setSendStatus(
          ev.error === 'not-allowed'
            ? 'Microphone permission blocked. Allow mic access or type below.'
            : `Mic notice (${ev.error || 'stopped'}). Type or pick a quick phrase below.`
        );
      };
      rec.onend = () => {
        setIsRecording(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setIsRecording(true);
      setSendStatus('Listening... Speak now, then tap Mic again to stop.');
    } catch {
      setIsRecording(false);
      setSendStatus('Could not open microphone. Type message or tap a quick phrase below.');
    }
  };

  const handleDispatch = async (target: DepartmentId | 'GLOBAL') => {
    const clean = transcript.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await sendHybridMessage({
        content: clean,
        department_id: target === 'GLOBAL' ? null : target,
        receiver_id: target === 'GLOBAL' ? null : target,
        priority: 'NORMAL',
      });
      const label = DEPT_OPTIONS.find((d) => d.id === target)?.title || target;
      setSendStatus(`Dispatched "${clean}" to ${label}`);
      setTranscript('');
      setShowRecipientModal(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', minHeight: 'calc(100vh - 155px)' }}>
      {/* Centered Header matching RadioScreen.kt */}
      <h1 style={{ margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase' }}>
        {strings.tabRadio}
      </h1>

      {/* Connection Status Dot Row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 999,
            backgroundColor: connectedOnline ? '#00E676' : '#FF3B5C',
            display: 'inline-block',
          }}
          aria-hidden="true"
        />
        <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text)' }}>{connectionLabel}</span>
      </div>

      {/* Tap-to-Talk Circular Mic Button */}
      <button
        type="button"
        onClick={toggleMic}
        aria-pressed={isRecording}
        style={{
          marginTop: '0.25rem',
          width: 132,
          height: 132,
          borderRadius: 999,
          border: `2px solid ${isRecording ? '#00E676' : '#00E5FF'}`,
          backgroundColor: isRecording ? 'rgba(0, 230, 118, 0.2)' : '#161A22',
          color: isRecording ? '#00E676' : '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          padding: 10,
          cursor: 'pointer',
          boxShadow: isRecording ? '0 0 24px rgba(0, 230, 118, 0.4)' : '0 8px 20px rgba(0,0,0,0.4)',
        }}
      >
        <Mic size={36} color={isRecording ? '#00E676' : '#FFFFFF'} aria-hidden="true" />
        <span style={{ fontSize: '0.65rem', fontWeight: 800, lineHeight: 1.2, textAlign: 'center', textTransform: 'uppercase' }}>
          {isRecording ? 'TAP TO STOP' : 'TAP TO TALK'}
        </span>
      </button>

      {/* Quick Radio Presets (1-tap dispatch even without microphone) */}
      <div style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {QUICK_RADIO_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => {
              setTranscript(phrase);
              setSendStatus('Phrase loaded. Tap PLAY or SEND.');
            }}
            style={{
              backgroundColor: 'var(--surface-alt)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 999,
              padding: '4px 10px',
              fontSize: '0.72rem',
              cursor: 'pointer',
            }}
          >
            {phrase}
          </button>
        ))}
      </div>

      {/* Transcript Box */}
      <div style={{ width: '100%' }}>
        <label htmlFor="radio-transcript" className="sr-only">
          Recognized speech or typed emergency dispatch
        </label>
        <textarea
          id="radio-transcript"
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder='Tap mic to dictate or type message here...'
          style={{
            width: '100%',
            backgroundColor: 'var(--surface-alt)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '0.9rem',
            fontSize: '1rem',
            textAlign: 'center',
            resize: 'vertical',
          }}
        />
      </div>

      {sendStatus && (
        <div role="status" style={{ color: 'var(--accent)', fontSize: '0.82rem', fontWeight: 600, textAlign: 'center' }}>
          {sendStatus}
        </div>
      )}

      {/* PLAY & SEND Actions */}
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-evenly', gap: '1rem' }}>
        <button
          type="button"
          className="btn"
          disabled={!transcript.trim()}
          onClick={() => {
            speakText(transcript, languageCode);
            setSendStatus(`Playing "${transcript}" via TTS`);
          }}
          style={{
            backgroundColor: 'var(--surface)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            minWidth: 120,
          }}
        >
          <Volume2 size={18} aria-hidden="true" />
          <span>PLAY</span>
        </button>

        <button
          type="button"
          className="btn"
          disabled={!transcript.trim() || sending}
          onClick={() => setShowRecipientModal(true)}
          style={{
            backgroundColor: '#00E676',
            color: '#161A22',
            fontWeight: 800,
            minWidth: 120,
          }}
        >
          <span>{strings.sendBtn.toUpperCase()}</span>
          <Send size={17} aria-hidden="true" />
        </button>
      </div>

      {/* Bottom info row */}
      <div
        style={{
          marginTop: 'auto',
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          paddingTop: '0.75rem',
          borderTop: '1px solid var(--border)',
          fontSize: '0.85rem',
        }}
      >
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: 'var(--text-muted)' }}>Language:</span>
          <select
            aria-label="Radio Speech Language"
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value)}
            style={{
              backgroundColor: 'var(--surface)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              padding: '0.25rem 0.5rem',
              fontWeight: 600,
            }}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.displayName} ({l.nativeName})
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text)',
            fontWeight: 600,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          Connection: {connectedOnline ? 'Direct Network' : 'Local / P2P'} ●
        </button>
      </div>

      {/* Select Receiving Department Dialog */}
      {showRecipientModal && (
        <div role="dialog" aria-modal="true" aria-labelledby="radio-dept-title" className="itantra-modal-backdrop">
          <div className="itantra-modal">
            <h2 id="radio-dept-title" style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>
              Select Receiving Department
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Choose the department to receive this audio dispatch:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DEPT_OPTIONS.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  disabled={sending}
                  onClick={() => void handleDispatch(dept.id)}
                  style={{
                    width: '100%',
                    padding: '0.65rem',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--surface-alt)',
                    color: 'var(--accent)',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  {dept.title}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowRecipientModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
