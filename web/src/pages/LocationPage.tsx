import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigation, Play, RefreshCw, Send, Square } from 'lucide-react';
import { useApp } from '../context/AppContext';

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDegrees(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export const LocationPage: React.FC = () => {
  const { user, users, alerts, trackedLocations, sendLocationBeacon } = useApp();

  const [isTracking, setIsTracking] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState('GLOBAL');
  const [selectedTab, setSelectedTab] = useState<'RADAR' | 'LIST'>('RADAR');
  const [coords, setCoords] = useState<{ lat: number; lon: number; acc: number; ts: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('Searching for GPS satellite fix...');
  const [manualLat, setManualLat] = useState('');
  const [manualLon, setManualLon] = useState('');
  const [beaconStatus, setBeaconStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const peerLocations = useMemo(() => {
    const alertNodes = alerts
      .filter((a) => typeof a.latitude === 'number' && typeof a.longitude === 'number' && a.sender_id !== user?.id)
      .map((a) => ({
        id: `sos-${a.id}`,
        user_id: `${a.sender_name || a.sender_id} (SOS)`,
        latitude: a.latitude as number,
        longitude: a.longitude as number,
        accuracy_meters: a.accuracy_meters ?? 50,
        is_emergency: true,
        recorded_at: a.created_at,
      }));
    return [...trackedLocations, ...alertNodes];
  }, [alerts, trackedLocations, user?.id]);

  const fetchGps = (broadcast: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation API unavailable; enter manual coordinates below.');
      return;
    }
    setGpsStatus('Acquiring GPS / Network location...');
    const applyPos = (pos: GeolocationPosition, label: string) => {
      const next = {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        acc: Math.round(pos.coords.accuracy),
        ts: Date.now(),
      };
      setCoords(next);
      setGpsStatus(label);
      if (broadcast) {
        void sendLocationBeacon({
          target: selectedTarget,
          latitude: next.lat,
          longitude: next.lon,
          accuracy_meters: next.acc,
        });
        setBeaconStatus(`Beacon transmitted (${next.lat.toFixed(4)}, ${next.lon.toFixed(4)})`);
      }
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => applyPos(pos, 'Real GPS Fix'),
      () => {
        // Stage 2 fallback: lower accuracy (Wi-Fi/IP/Network location for laptops & indoor phones)
        navigator.geolocation.getCurrentPosition(
          (pos) => applyPos(pos, 'Network Location Fix'),
          () => {
            if (broadcast && coords) {
              void sendLocationBeacon({
                target: selectedTarget,
                latitude: coords.lat,
                longitude: coords.lon,
                accuracy_meters: coords.acc,
              });
              setBeaconStatus(`Beacon transmitted from current coordinates (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)})`);
            } else {
              setGpsStatus('GPS permission denied/timed out. Tap Refresh or set manual coordinates below.');
            }
          },
          { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 }
        );
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  useEffect(() => {
    fetchGps(false);
  }, []);

  useEffect(() => {
    if (!isTracking) return;
    fetchGps(true);
    const id = window.setInterval(() => fetchGps(true), 5000);
    return () => window.clearInterval(id);
  }, [isTracking, selectedTarget]);

  const handleSetManualCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(manualLat);
    const lon = Number(manualLon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setBeaconStatus('Enter valid Latitude (-90..90) and Longitude (-180..180).');
      return;
    }
    const next = { lat, lon, acc: 25, ts: Date.now() };
    setCoords(next);
    setGpsStatus('Manual GPS Coordinates');
    void sendLocationBeacon({ target: selectedTarget, latitude: lat, longitude: lon, accuracy_meters: 25 });
    setBeaconStatus(`Beacon sent from ${lat.toFixed(5)}, ${lon.toFixed(5)}`);
  };

  // Sweeping Radar Canvas matching TrackMeScreen.kt RadarVectorView
  useEffect(() => {
    if (selectedTab !== 'RADAR') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let angleDeg = 0;

    const remotePeers = peerLocations.filter((p) => p.user_id !== user?.id);
    const maxDist =
      coords && remotePeers.length > 0
        ? Math.max(
            200,
            Math.max(...remotePeers.map((p) => haversineMeters(coords.lat, coords.lon, p.latitude, p.longitude))) * 1.25
          )
        : 1000;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) / 2 - 22;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      for (let i = 1; i <= 4; i++) {
        const rr = (radius * i) / 4;
        ctx.strokeStyle = 'rgba(0, 230, 118, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();

        const distM = Math.round((maxDist * i) / 4);
        const label = distM >= 1000 ? `${(distM / 1000).toFixed(1)}km` : `${distM}m`;
        ctx.fillStyle = '#8B949E';
        ctx.font = '10px sans-serif';
        ctx.fillText(label, cx + 4, cy - rr + 12);
      }

      ctx.strokeStyle = 'rgba(0, 230, 118, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.stroke();

      ctx.fillStyle = '#00E676';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', cx, cy - radius - 6);
      ctx.textAlign = 'left';

      const rad = (angleDeg * Math.PI) / 180;
      ctx.fillStyle = 'rgba(0, 230, 118, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, rad - 0.25, rad);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#00E676';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + radius * Math.cos(rad), cy + radius * Math.sin(rad));
      ctx.stroke();

      ctx.fillStyle = '#00E676';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      if (coords) {
        for (const peer of remotePeers) {
          const dist = haversineMeters(coords.lat, coords.lon, peer.latitude, peer.longitude);
          const brg = bearingDegrees(coords.lat, coords.lon, peer.latitude, peer.longitude);
          const normR = Math.min(1, Math.max(0.06, dist / maxDist)) * radius;
          const theta = ((brg - 90) * Math.PI) / 180;
          const px = cx + normR * Math.cos(theta);
          const py = cy + normR * Math.sin(theta);

          ctx.fillStyle = peer.is_emergency ? '#FF3B5C' : '#00E5FF';
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '10px sans-serif';
          ctx.fillText(peer.user_id.slice(0, 10), px + 7, py + 3);
        }
      }

      angleDeg = (angleDeg + 2.2) % 360;
      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animId);
  }, [coords, peerLocations, selectedTab, user?.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {/* Header matching TrackMeScreen.kt */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>TRACK ME</h1>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Real GPS Telemetry &amp; Mesh Visualization
          </div>
        </div>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 10px',
            borderRadius: 12,
            fontSize: '0.72rem',
            fontWeight: 700,
            border: `1px solid ${isTracking ? '#00E676' : 'var(--border)'}`,
            backgroundColor: isTracking ? 'rgba(0,230,118,0.2)' : 'var(--surface-alt)',
            color: isTracking ? 'var(--accent)' : 'var(--text-muted)',
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: isTracking ? '#00E676' : '#64748B',
            }}
          />
          {isTracking ? 'TRACKING ON' : 'STOPPED'}
        </span>
      </div>

      {/* Local Device Location & Controller Card */}
      <div
        className="card"
        style={{
          borderColor: isTracking ? 'var(--accent)' : 'var(--border)',
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.85rem' }}>
            <Navigation size={16} color={coords ? 'var(--accent)' : 'var(--text-muted)'} aria-hidden="true" />
            <span>My Device: {user?.username}</span>
          </div>

          <select
            aria-label="Tracking Target"
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            style={{
              backgroundColor: 'var(--surface-alt)',
              color: 'var(--accent)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              padding: '3px 8px',
              fontSize: '0.78rem',
              fontWeight: 600,
            }}
          >
            <option value="GLOBAL">Target: GLOBAL</option>
            <option value="ALL">Target: ALL</option>
            {users
              .filter((u) => u.id !== user?.id)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  Target: {u.username}
                </option>
              ))}
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ flex: 1 }}>
            {coords ? (
              <>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--accent)' }}>
                  Lat: {coords.lat.toFixed(5)}°, Lon: {coords.lon.toFixed(5)}° (±{coords.acc}m)
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  Fix acquired: {new Date(coords.ts).toLocaleTimeString()} ({gpsStatus})
                </div>
              </>
            ) : (
              <div style={{ fontSize: '0.8rem', color: 'var(--warn)' }}>{gpsStatus}</div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            aria-label="Refresh GPS"
            style={{ minHeight: 34, padding: '0 0.6rem', fontSize: '0.74rem' }}
            onClick={() => fetchGps(false)}
          >
            <RefreshCw size={14} aria-hidden="true" />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.8fr', gap: 8 }}>
          <button
            type="button"
            onClick={() => setIsTracking((t) => !t)}
            className="btn"
            style={{
              backgroundColor: isTracking ? '#D32F2F' : '#00E676',
              color: isTracking ? '#FFFFFF' : '#161A22',
            }}
          >
            {isTracking ? <Square size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            <span>{isTracking ? 'STOP TRACKING' : 'START TRACKING'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
            onClick={() => fetchGps(true)}
          >
            <Send size={15} aria-hidden="true" />
            <span>BEACON</span>
          </button>
        </div>

        {beaconStatus && (
          <div role="status" style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 600 }}>
            {beaconStatus}
          </div>
        )}

        {/* Manual Coordinate Fallback when desktop browser lacks GPS hardware */}
        {!coords && (
          <form onSubmit={handleSetManualCoords} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
            <input
              aria-label="Manual Latitude"
              className="input"
              style={{ flex: 1, minWidth: 100, minHeight: 34, fontSize: '0.78rem' }}
              placeholder="Lat (e.g. 19.0760)"
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
            />
            <input
              aria-label="Manual Longitude"
              className="input"
              style={{ flex: 1, minWidth: 100, minHeight: 34, fontSize: '0.78rem' }}
              placeholder="Lon (e.g. 72.8777)"
              value={manualLon}
              onChange={(e) => setManualLon(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary" style={{ minHeight: 34, fontSize: '0.76rem' }}>
              Set GPS
            </button>
          </form>
        )}
      </div>

      {/* Tab Selector: RADAR VECTOR vs PEER LIST */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', backgroundColor: 'var(--surface)', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)' }}>
        <button
          type="button"
          onClick={() => setSelectedTab('RADAR')}
          style={{
            padding: '0.65rem',
            border: 'none',
            borderBottom: `2px solid ${selectedTab === 'RADAR' ? 'var(--accent)' : 'transparent'}`,
            backgroundColor: 'transparent',
            color: selectedTab === 'RADAR' ? 'var(--accent)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: 'pointer',
          }}
        >
          RADAR VECTOR ({peerLocations.length})
        </button>
        <button
          type="button"
          onClick={() => setSelectedTab('LIST')}
          style={{
            padding: '0.65rem',
            border: 'none',
            borderBottom: `2px solid ${selectedTab === 'LIST' ? 'var(--accent)' : 'transparent'}`,
            backgroundColor: 'transparent',
            color: selectedTab === 'LIST' ? 'var(--accent)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.8rem',
            cursor: 'pointer',
          }}
        >
          PEER LIST ({peerLocations.length})
        </button>
      </div>

      {/* Radar or Directory Box */}
      <div
        style={{
          backgroundColor: '#000000',
          border: '1px solid var(--border)',
          borderRadius: 10,
          minHeight: 300,
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selectedTab === 'RADAR' ? (
          <canvas ref={canvasRef} width={320} height={290} aria-label="Tactical GPS Radar Vector" style={{ maxWidth: '100%' }} />
        ) : peerLocations.length === 0 ? (
          <div style={{ color: '#8B949E', fontSize: '0.85rem', textAlign: 'center' }}>
            No tracked beacons yet. Tap BEACON or START TRACKING above to plot coordinates.
          </div>
        ) : (
          <ul style={{ width: '100%', listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {peerLocations.map((peer) => {
              const isSelf = peer.user_id === user?.id;
              const dist = !isSelf && coords ? Math.round(haversineMeters(coords.lat, coords.lon, peer.latitude, peer.longitude)) : null;
              return (
                <li
                  key={peer.id}
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderRadius: 8,
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: peer.is_emergency ? 'var(--danger)' : 'var(--accent)', fontSize: '0.86rem' }}>
                      {isSelf ? `${user?.full_name || 'My Device'} (Self)` : peer.user_id}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {peer.latitude.toFixed(5)}, {peer.longitude.toFixed(5)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {isSelf ? 'Center' : dist !== null ? `${dist}m away` : 'Live'}
                    <div>{new Date(peer.recorded_at).toLocaleTimeString()}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
