import React, { useState } from 'react';
import { ArrowLeft, Square, Trash2, Volume2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../i18n/localization';

const SAMPLE_PHRASES: Record<string, string[]> = {
  en: [
    'Emergency! Need immediate medical assistance at my location.',
    'All clear. Area is safe and secure.',
    'Route blocked ahead. Use alternate evacuation path.',
  ],
  hi: [
    'आपातकाल! मेरे स्थान पर तुरंत चिकित्सा सहायता भेजें।',
    'क्षेत्र सुरक्षित है और सभी लोग सुरक्षित हैं।',
  ],
  mr: [
    'आणीबाणी! माझ्या ठिकाणी तात्काळ वैद्यकीय मदत पाठवा.',
    'परिसर सुरक्षित आहे आणि सर्वजण सुखरूप आहेत.',
  ],
};

export const TtsPage: React.FC = () => {
  const { languageCode, setLanguageCode, isTtsSpeaking, speakText, stopTts, autoTtsEnabled, toggleAutoTts } = useApp();
  const navigate = useNavigate();

  const [text, setText] = useState('');
  const langMeta = getLanguageMeta(languageCode);
  const samples = SAMPLE_PHRASES[languageCode] || SAMPLE_PHRASES.en;
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {/* Header matching TtsScreen.kt */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          aria-label="Back"
          onClick={() => navigate(-1)}
          style={{ background: 'transparent', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: 4 }}
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>TEXT-TO-SPEECH (TTS) STUDIO</h1>
          <div style={{ fontSize: '0.72rem', color: 'var(--accent)' }}>Offline &amp; Browser Speech Synthesis</div>
        </div>
      </div>

      {/* Engine Status Card */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Volume2 size={20} color={isTtsSpeaking ? 'var(--accent)' : 'var(--text-muted)'} aria-hidden="true" />
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>TTS Engine Status</div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {ttsSupported ? (isTtsSpeaking ? 'Synthesizing speech...' : 'Ready') : 'Browser SpeechSynthesis unavailable'}
            </div>
          </div>
        </div>
        <span className={`badge ${isTtsSpeaking || ttsSupported ? 'badge-ok' : 'badge-danger'}`}>
          {isTtsSpeaking ? 'SPEAKING' : ttsSupported ? 'READY' : 'UNAVAILABLE'}
        </span>
      </div>

      {/* Target Voice Language */}
      <div className="card">
        <label htmlFor="tts-lang-select" className="field-label" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          TARGET VOICE LANGUAGE
        </label>
        <select
          id="tts-lang-select"
          className="select"
          value={languageCode}
          onChange={(e) => setLanguageCode(e.target.value)}
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.displayName} ({l.nativeName}) — {l.bcp47}
            </option>
          ))}
        </select>
        <div style={{ fontSize: '0.74rem', color: 'var(--accent)', marginTop: 6 }}>
          Active BCP-47: {langMeta.bcp47}
        </div>
      </div>

      {/* Text Input & Controls */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <label htmlFor="tts-input" className="field-label">
          Speech Text
        </label>
        <textarea
          id="tts-input"
          rows={4}
          className="textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter emergency message or announcement to speak aloud..."
        />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!text.trim()}
            onClick={() => speakText(text, languageCode)}
            style={{ flex: 1 }}
          >
            <Volume2 size={16} aria-hidden="true" />
            <span>SPEAK</span>
          </button>
          <button type="button" className="btn btn-danger" onClick={stopTts}>
            <Square size={16} aria-hidden="true" />
            <span>STOP</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setText('')}>
            <Trash2 size={16} aria-hidden="true" />
            <span>CLEAR</span>
          </button>
        </div>
      </div>

      {/* Quick Sample Phrases */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 8 }}>Quick Tap Sample Phrases ({langMeta.displayName})</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {samples.map((phrase) => (
            <button
              key={phrase}
              type="button"
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: 500 }}
              onClick={() => {
                setText(phrase);
                speakText(phrase, languageCode);
              }}
            >
              <Volume2 size={14} color="#00E676" aria-hidden="true" />
              <span>{phrase}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Read Toggle */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Auto-Read Incoming Chat Messages</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Speak newly received messages aloud in active chat</div>
        </div>
        <button
          type="button"
          className={`btn ${autoTtsEnabled ? 'btn-primary' : 'btn-secondary'}`}
          onClick={toggleAutoTts}
        >
          {autoTtsEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
};
