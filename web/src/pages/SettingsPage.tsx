import React, { useState } from 'react';
import { apiClient } from '../services/apiClient';
import { useApp } from '../context/AppContext';

export const SettingsPage: React.FC = () => {
  const { user, refreshData, theme, toggleTheme } = useApp();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [bloodGroup, setBloodGroup] = useState(user?.blood_group || 'Unknown');
  const [address, setAddress] = useState(user?.address || '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await apiClient.updateUser(user.id, { full_name: fullName, blood_group: bloodGroup, address });
    await refreshData();
    setSavedMsg('Profile settings saved.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Profile &amp; Settings</h1>

      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', maxWidth: 620 }}>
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
        {savedMsg && <div role="status" className="badge badge-ok">{savedMsg}</div>}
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
