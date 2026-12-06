import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DepartmentId } from '../types';

const DEPTS: DepartmentId[] = ['NDRF', 'MEDICAL', 'FIRE', 'POLICE', 'RAILWAY', 'CIVIL'];

export const SosPage: React.FC = () => {
  const { alerts, triggerSos, updateSosStatus, user } = useApp();
  const [dept, setDept] = useState<DepartmentId>('NDRF');
  const [emergencyType, setEmergencyType] = useState('RESCUE_EVACUATION');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const captureBrowserGps = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Geolocation unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLon(pos.coords.longitude.toFixed(6));
        setStatusMsg('Acquired real browser GPS fix.');
      },
      (err) => setStatusMsg(`GPS unavailable: ${err.message}`)
    );
  };

  const handleTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    const parsedLat = Number(lat);
    const parsedLon = Number(lon);
    const hasCoords =
      lat.trim() !== '' &&
      lon.trim() !== '' &&
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLon) &&
      !(parsedLat === 0 && parsedLon === 0);

    await triggerSos({
      target_department_id: dept,
      emergency_type: emergencyType,
      description: description.trim(),
      location: hasCoords ? { latitude: parsedLat, longitude: parsedLon } : null,
    });
    setDescription('');
    setStatusMsg('SOS Emergency alert dispatched.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0, color: 'var(--danger)' }}>Emergency SOS Center</h1>

      <form onSubmit={handleTrigger} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div className="grid-2">
          <div>
            <label className="field-label" htmlFor="sos-dept">
              Target Emergency Department
            </label>
            <select id="sos-dept" className="select" value={dept} onChange={(e) => setDept(e.target.value as DepartmentId)}>
              {DEPTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="sos-type">
              Emergency Category
            </label>
            <select id="sos-type" className="select" value={emergencyType} onChange={(e) => setEmergencyType(e.target.value)}>
              <option value="RESCUE_EVACUATION">Search &amp; Rescue / Evacuation</option>
              <option value="MEDICAL_TRAUMA">Medical Trauma / Ambulance</option>
              <option value="FIRE_HAZARD">Fire / Gas Hazard</option>
              <option value="SECURITY_THREAT">Police / Security Threat</option>
              <option value="RAILWAY_INCIDENT">Railway Incident</option>
            </select>
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="sos-desc">
            Emergency Details
          </label>
          <textarea
            id="sos-desc"
            className="textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe emergency, number of people affected, and landmarks..."
            required
          />
        </div>

        <div className="grid-3">
          <div>
            <label className="field-label" htmlFor="sos-lat">
              Latitude (optional)
            </label>
            <input id="sos-lat" className="input" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="e.g. 28.5672" />
          </div>
          <div>
            <label className="field-label" htmlFor="sos-lon">
              Longitude (optional)
            </label>
            <input id="sos-lon" className="input" value={lon} onChange={(e) => setLon(e.target.value)} placeholder="e.g. 77.2100" />
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={captureBrowserGps} style={{ width: '100%' }}>
              Use Browser GPS
            </button>
          </div>
        </div>

        {statusMsg && <div role="status" className="badge badge-info">{statusMsg}</div>}

        <button type="submit" className="btn btn-danger" disabled={!description.trim()}>
          <AlertTriangle size={18} aria-hidden="true" />
          <span>DISPATCH EMERGENCY SOS</span>
        </button>
      </form>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>SOS Alert Feed ({alerts.length})</h2>
        {alerts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No SOS alerts recorded.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {alerts.map((a) => (
              <article key={a.id} className="card" style={{ background: 'var(--surface-alt)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong>
                    [{a.target_department_id || 'ALL'}] {a.emergency_type}
                  </strong>
                  <span className={`badge ${a.status === 'ACTIVE' ? 'badge-danger' : 'badge-ok'}`}>{a.status}</span>
                </div>
                <p>{a.description}</p>
                {a.latitude != null && a.longitude != null && (
                  <p style={{ color: 'var(--info)', fontSize: '0.85rem' }}>
                    Coordinates: {a.latitude.toFixed(5)}, {a.longitude.toFixed(5)}
                  </p>
                )}
                {(user?.role === 'DEPARTMENT' || user?.is_admin) && a.status === 'ACTIVE' && (
                  <button type="button" className="btn btn-primary" onClick={() => void updateSosStatus(a.id, 'ACKNOWLEDGED')}>
                    Acknowledge
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
