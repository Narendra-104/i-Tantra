import React, { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useApp } from '../context/AppContext';
import type { DepartmentId, LocationUpdate } from '../types';

export const LocationPage: React.FC = () => {
  const { user } = useApp();
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [dept, setDept] = useState<DepartmentId>('NDRF');
  const [isEmergency, setIsEmergency] = useState(false);
  const [history, setHistory] = useState<LocationUpdate[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    apiClient.getUserLocation(user.id).then(setHistory).catch(() => {});
  }, [user]);

  const acquireGps = () => {
    if (!navigator.geolocation) {
      setStatus('Geolocation API unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLon(pos.coords.longitude.toFixed(6));
        setStatus(`GPS fix acquired (±${Math.round(pos.coords.accuracy)} m).`);
      },
      (err) => setStatus(`GPS error: ${err.message}`)
    );
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    const la = Number(lat);
    const lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || (la === 0 && lo === 0)) {
      setStatus('Valid non-zero coordinates are required.');
      return;
    }
    const created = await apiClient.shareLocation({
      latitude: la,
      longitude: lo,
      is_emergency: isEmergency,
      shared_with_department_id: dept,
    });
    setHistory((prev) => [created, ...prev]);
    setStatus(`Location shared securely with ${dept}.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Authorized Location Dashboard</h1>

      <form onSubmit={handleShare} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div className="grid-3">
          <div>
            <label className="field-label" htmlFor="loc-lat">
              Latitude
            </label>
            <input id="loc-lat" className="input" value={lat} onChange={(e) => setLat(e.target.value)} required />
          </div>
          <div>
            <label className="field-label" htmlFor="loc-lon">
              Longitude
            </label>
            <input id="loc-lon" className="input" value={lon} onChange={(e) => setLon(e.target.value)} required />
          </div>
          <div>
            <label className="field-label" htmlFor="loc-dept">
              Share With Department
            </label>
            <select id="loc-dept" className="select" value={dept} onChange={(e) => setDept(e.target.value as DepartmentId)}>
              <option value="NDRF">NDRF</option>
              <option value="MEDICAL">MEDICAL</option>
              <option value="FIRE">FIRE</option>
              <option value="POLICE">POLICE</option>
              <option value="RAILWAY">RAILWAY</option>
              <option value="CIVIL">CIVIL</option>
            </select>
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input type="checkbox" checked={isEmergency} onChange={(e) => setIsEmergency(e.target.checked)} />
          <span>Mark as Emergency Location Beacon</span>
        </label>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={acquireGps}>
            Acquire Browser GPS
          </button>
          <button type="submit" className="btn btn-primary">
            <MapPin size={16} aria-hidden="true" />
            <span>Share Location</span>
          </button>
        </div>

        {status && <div role="status" className="badge badge-info">{status}</div>}
      </form>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Shared Location History ({history.length})</h2>
        {history.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No location updates shared yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {history.map((h) => (
              <li key={h.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.45rem' }}>
                <strong>
                  {h.latitude.toFixed(5)}, {h.longitude.toFixed(5)}
                </strong>{' '}
                — Shared with {h.shared_with_department_id || 'Authorized Peers'} ({new Date(h.recorded_at).toLocaleString()})
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
