import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Languages } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES, getStrings } from '../i18n/localization';

const WEB_BUILTIN_VOICES = new Set(['en', 'hi', 'mr']);

export const LanguagePage: React.FC = () => {
  const { languageCode, setLanguageCode, confirmLanguageSelection } = useApp();
  const navigate = useNavigate();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const strings = getStrings(languageCode);

  const handleSelect = (code: string, displayName: string) => {
    setLanguageCode(code);
    if (WEB_BUILTIN_VOICES.has(code)) {
      setStatusMessage(null);
    } else {
      setStatusMessage(
        `${displayName} selected. Full web UI translation is active; browser voice synthesis uses your OS/browser language pack (pre-bundled Android ONNX models: English, Hindi & Marathi).`
      );
    }
  };

  const handleNext = () => {
    confirmLanguageSelection();
    navigate('/login');
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: '#0F1115',
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: '500px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ textAlign: 'center' }}>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, color: '#00E676' }}>
            Welcome to iTantra
          </h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#8B949E' }}>
            Stay Connected. Stay Safe. • Offline + Internet Hybrid Mesh
          </p>
        </div>

        <section
          aria-labelledby="select-language-heading"
          style={{
            backgroundColor: '#161A22',
            borderRadius: '10px',
            padding: '14px',
            border: '1px solid #30363D',
            boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Languages size={20} color="#00E5FF" aria-hidden="true" />
            <h2 id="select-language-heading" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#FFFFFF' }}>
              Select Language
            </h2>
          </div>

          <div
            role="radiogroup"
            aria-label="Select Application Language"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '10px',
            }}
          >
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isSelected = languageCode === lang.code;
              const isInstalled = WEB_BUILTIN_VOICES.has(lang.code);
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelect(lang.code, lang.displayName)}
                  style={{
                    borderRadius: '8px',
                    padding: '12px 6px',
                    border: `1px solid ${isSelected ? '#00E676' : 'transparent'}`,
                    backgroundColor: isSelected
                      ? 'rgba(0, 230, 118, 0.2)'
                      : isInstalled
                      ? '#212631'
                      : 'rgba(33, 38, 49, 0.55)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    minHeight: '66px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.92rem',
                      fontWeight: 800,
                      color: isSelected ? '#00E676' : isInstalled ? '#00E5FF' : '#94A3B8',
                    }}
                  >
                    {lang.greeting}
                  </span>
                  <span
                    style={{
                      fontSize: '0.76rem',
                      fontWeight: 500,
                      color: isSelected ? '#FFFFFF' : isInstalled ? '#E2E8F0' : '#94A3B8',
                    }}
                  >
                    {lang.nativeName} ({lang.displayName})
                  </span>
                  {!isInstalled && (
                    <span style={{ fontSize: '0.75rem', color: '#FFB300', fontWeight: 600 }}>
                      [Web Pack / Browser]
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {statusMessage && (
          <div
            role="status"
            style={{
              color: '#FFB300',
              fontSize: '0.78rem',
              fontWeight: 600,
              textAlign: 'center',
              padding: '0 8px',
            }}
          >
            {statusMessage}
          </div>
        )}

        <button
          type="button"
          onClick={handleNext}
          style={{
            width: '100%',
            height: '52px',
            borderRadius: '10px',
            border: 'none',
            backgroundColor: '#00E676',
            color: '#161A22',
            fontWeight: 700,
            fontSize: '1rem',
            cursor: 'pointer',
          }}
        >
          {strings.nextBtn}
        </button>

        <nav
          aria-label="Platform Information"
          style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', fontSize: '0.82rem', color: '#94A3B8' }}
        >
          <Link to="/overview" style={{ color: '#00E5FF', textDecoration: 'underline' }}>
            Platform Overview
          </Link>
          <Link to="/login" style={{ color: '#00E676', textDecoration: 'underline' }}>
            Responder Sign In
          </Link>
        </nav>
      </div>
    </main>
  );
};
