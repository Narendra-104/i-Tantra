import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../i18n/localization';

export const SettingsPage: React.FC = () => {
  const {
    user,
    languageCode,
    setLanguageCode,
    theme,
    toggleTheme,
    backendUrl,
    backendReachable,
    isLocalOfflineSession,
    updateBackendUrl,
  } = useApp();
  const navigate = useNavigate();

  const [serverInput, setServerInput] = useState(backendUrl);
  const [serverFeedback, setServerFeedback] = useState<string | null>(null);
  const [testingServer, setTestingServer] = useState(false);

  const langMeta = getLanguageMeta(languageCode);

  const handleSaveBackend = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingServer(true);
    setServerFeedback(null);
    const ok = await updateBackendUrl(serverInput);
    setTestingServer(false);
    setServerFeedback(
      ok
        ? 'Connected to FastAPI backend!'
        : 'Could not reach /health on that URL. Continuing in Local Offline Mode.'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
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
        <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>LINK &amp; NETWORK SETTINGS</h1>
      </div>

      {/* App & Voice Language */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>App &amp; Voice Language</div>
          <div style={{ fontSize: '0.8rem', color: '#00E676' }}>
            {langMeta.nativeName} ({langMeta.displayName})
          </div>
        </div>
        <select
          aria-label="App and Voice Language"
          className="select"
          style={{ width: 'auto', minWidth: 180 }}
          value={languageCode}
          onChange={(e) => setLanguageCode(e.target.value)}
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.nativeName} — {l.displayName}
            </option>
          ))}
        </select>
      </div>

      {/* Node Callsign & Profile Summary */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 6 }}>Node Callsign &amp; Identity</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 6, fontSize: '0.84rem' }}>
          <div><strong>Callsign:</strong> {user?.username}</div>
          <div><strong>Full Name:</strong> {user?.full_name}</div>
          <div><strong>Role:</strong> {user?.role}</div>
          {user?.department_id && <div><strong>Department:</strong> {user.department_id}</div>}
          <div><strong>Blood Group:</strong> {user?.blood_group || 'Unknown'}</div>
          <div><strong>Mobile:</strong> {user?.mobile_number || '—'}</div>
        </div>
      </div>

      {/* Offline + Online Hybrid Link Transport */}
      <div className="card">
        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
          HYBRID COMMUNICATION TRANSPORT
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: '1rem', fontSize: '0.84rem' }}>
          <div style={{ padding: '8px 10px', borderRadius: 8, backgroundColor: 'var(--surface-alt)', border: '1px solid #00E676' }}>
            <strong style={{ color: '#00E676' }}>IndexedDB Local Queue + PBKDF2 Auth:</strong> Active (Offline resilient)
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, backgroundColor: 'var(--surface-alt)' }}>
            <strong>FastAPI WebSocket + REST:</strong>{' '}
            {backendReachable && !isLocalOfflineSession ? 'Connected' : 'Standby / Configure Server URL below'}
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, backgroundColor: 'var(--surface-alt)' }}>
            <strong>Android Native Mesh (Wi-Fi Direct / Bluetooth SPP / LAN UDP):</strong> Available in i-Tantra Android App
          </div>
        </div>

        <form onSubmit={handleSaveBackend} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <label htmlFor="settings-backend-url" className="field-label">
            FastAPI Backend Base URL (leave empty to use same-origin /api/v1)
          </label>
          <input
            id="settings-backend-url"
            className="input"
            value={serverInput}
            onChange={(e) => setServerInput(e.target.value)}
            placeholder="https://your-fastapi-host.example.com/api/v1"
          />
          {serverFeedback && <div role="status" style={{ fontSize: '0.82rem', color: '#00E676' }}>{serverFeedback}</div>}
          <button type="submit" className="btn btn-primary" disabled={testingServer}>
            {testingServer ? 'Testing Connection...' : 'Save & Test Backend URL'}
          </button>
        </form>
      </div>

      {/* Tools & Theme Controls matching SettingsScreen quick links */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/tts')}>
            Open Text-to-Speech Studio
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/manage-languages')}>
            Manage Languages (11)
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/admin')}>
            Admin Overview
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <span>Theme: <strong>{theme}</strong></span>
          <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
            Switch Theme
          </button>
        </div>
      </div>
    </div>
  );
};
