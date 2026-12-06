import React, { useState } from 'react';
import { apiClient } from '../services/apiClient';
import { useApp } from '../context/AppContext';

export const SettingsPage: React.FC = () => {
  const { user, refreshData, theme, toggleTheme, backendUrl, updateBackendUrl, backendReachable, isLocalOfflineSession } =
    useApp();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [bloodGroup, setBloodGroup] = useState(user?.blood_group || 'Unknown');
  const [address, setAddress] = useState(user?.address || '');
  const [serverInput, setServerInput] = useState(backendUrl);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (isLocalOfflineSession || !backendReachable) {
      setSavedMsg('Local offline session active. Connect a live FastAPI backend URL below to sync profile changes.');
      return;
    }
    await apiClient.updateUser(user.id, { full_name: fullName, blood_group: bloodGroup, address });
    await refreshData();
    setSavedMsg('Profile settings saved.');
  };

  const handleTestBackend = async () => {
    const ok = await updateBackendUrl(serverInput);
    setSavedMsg(ok ? 'Backend health check passed!' : 'Backend unreachable at this URL.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Link, Network &amp; Profile Settings</h1>

      <section className="card" style={{ maxWidth: 620, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Hybrid Backend Connection</h2>
        <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          Status:{' '}
          <strong style={{ color: backendReachable ? 'var(--accent)' : 'var(--warn)' }}>
            {backendReachable ? 'Connected to FastAPI Backend' : 'Local Offline Mode (No Backend at URL)'}
          </strong>
        </div>
        <div>
          <label className="field-label" htmlFor="set-backend-url">
            FastAPI Backend Base URL
          </label>
          <input
            id="set-backend-url"
            className="input"
            value={serverInput}
            onChange={(e) => setServerInput(e.target.value)}
            placeholder="http://localhost:8000/api/v1"
          />
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void handleTestBackend()} style={{ alignSelf: 'flex-start' }}>
          Save &amp; Test Backend Connection
        </button>
      </section>

      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxWidth: 620 }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>My Profile</h2>
        <div>
          <label className="field-label" htmlFor="set-name">
            Full Name
          </label>
          <input id="set-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div>
          <label className="field-label" htmlFor="set-blood">
            Blood Group
          </label>
          <input id="set-blood" className="input" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="set-addr">
            Address
          </label>
          <input id="set-addr" className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        {savedMsg && (
          <div role="status" className="badge badge-info">
            {savedMsg}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-primary">
            Save Profile
          </button>
          <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
          </button>
        </div>
      </form>
    </div>
  );
};
