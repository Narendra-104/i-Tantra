import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES } from '../i18n/localization';

const BUNDLED_ONNX_CODES = new Set(['en', 'hi', 'mr']);

export const ManageLanguagesPage: React.FC = () => {
  const { languageCode, setLanguageCode } = useApp();
  const navigate = useNavigate();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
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
          <h1 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>MANAGE OFFLINE LANGUAGES</h1>
          <div style={{ fontSize: '0.72rem', color: '#00E676' }}>
            11 Supported Languages • Android Pre-Bundled &amp; Web Voices
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
          LANGUAGE PACK OVERVIEW
        </div>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          • English, Hindi &amp; Marathi: Pre-bundled offline ONNX speech models in i-Tantra Android APK.
          <br />• All 11 Indian + English languages: Supported for UI localization &amp; Web Speech Synthesis.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isActive = languageCode === lang.code;
          const isBundled = BUNDLED_ONNX_CODES.has(lang.code);
          return (
            <div
              key={lang.code}
              className="card"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                borderColor: isActive ? '#00E676' : 'var(--border)',
                padding: '0.85rem 1rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: isActive ? '#00E676' : 'var(--text)' }}>{lang.greeting}</strong>
                  <span style={{ fontWeight: 700 }}>
                    {lang.nativeName} ({lang.displayName})
                  </span>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  BCP-47: {lang.bcp47} • {isBundled ? 'Pre-bundled Android + Web UI' : 'Web UI + OS Speech Pack'}
                </div>
              </div>

              <button
                type="button"
                className={`btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setLanguageCode(lang.code)}
                style={{ minHeight: 36, padding: '0.35rem 0.85rem', fontSize: '0.8rem' }}
              >
                {isActive && <Check size={14} aria-hidden="true" />}
                <span>{isActive ? 'Active' : 'Select'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
