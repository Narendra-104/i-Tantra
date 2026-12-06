import React, { useEffect, useRef, useState } from 'react';
import { Navigation, Play, Send, Square } from 'lucide-react';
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
  const { user, users, trackedLocations, sendLocationBeacon } = useApp();

  const [isTracking, setIsTracking] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState('GLOBAL');
  const [selectedTab, setSelectedTab] = useState<'RADAR' | 'LIST'>('RADAR');
  const [coords, setCoords] = useState<{ lat: number; lon: number; acc: number; ts: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('Searching for GPS satellite fix...');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const peerLocations = trackedLocations.filter((l) => l.user_id !== user?.id);

  const fetchGps = (broadcast: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          acc: Math.round(pos.coords.accuracy),
          ts: Date.now(),
        };
        setCoords(next);
        setGpsStatus('GPS Fix acquired');
        if (broadcast) {
          void sendLocationBeacon({
            target: selectedTarget,
            latitude: next.lat,
            longitude: next.lon,
            accuracy_meters: next.acc,
          });
        }
      },
      () => {
        setGpsStatus('Location permission needed or GPS signal unavailable.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  useEffect(() => {
    fetchGps(false);
  }, []);

  useEffect(() => {
    if (!isTracking) return;
    fetchGps(true);
    const id = window.setInterval(() => fetchGps(true), 4000);
    return () => window.clearInterval(id);
  }, [isTracking, selectedTarget]);

  // Sweeping Radar Canvas matching TrackMeScreen.kt RadarVectorView
  useEffect(() => {
    if (selectedTab !== 'RADAR') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let angleDeg = 0;

    const maxDist =
      coords && peerLocations.length > 0
        ? Math.max(
            200,
            Math.max(...peerLocations.map((p) => haversineMeters(coords.lat, coords.lon, p.latitude, p.longitude))) * 1.25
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

      // 4 concentric range rings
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

      // Crosshairs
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

      // Sweeping beam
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

      // Center local node dot
      ctx.fillStyle = '#00E676';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();

      // Genuine peer blips via Haversine
      if (coords) {
        for (const peer of peerLocations) {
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
          ctx.fillText(peer.user_id.slice(0, 8), px + 7, py + 3);
        }
      }

      angleDeg = (angleDeg + 2.2) % 360;
      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animId);
  }, [coords, peerLocations, selectedTab]);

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
            border: `1px solid ${isTracking ? '#00E676' : '#64748B'}`,
            backgroundColor: isTracking ? 'rgba(0,230,118,0.2)' : '#212631',
            color: isTracking ? '#00E676' : '#CBD5E1',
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
        style={{
          backgroundColor: '#161A22',
          border: `1px solid ${isTracking ? '#00E676' : '#30363D'}`,
          borderRadius: 10,
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.85rem', color: '#FFF' }}>
            <Navigation size={16} color={coords ? '#00E676' : '#8B949E'} aria-hidden="true" />
            <span>My Device: {user?.username}</span>
          </div>

          <select
            aria-label="Tracking Target"
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            style={{
              backgroundColor: '#212631',
              color: '#00E676',
              border: '1px solid #30363D',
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

        <div>
          {coords ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 600 }}>
                <span style={{ color: '#00E676' }}>
                  Lat: {coords.lat.toFixed(5)}°, Lon: {coords.lon.toFixed(5)}°
                </span>
                <span style={{ color: '#CBD5E1' }}>±{coords.acc}m</span>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#8B949E' }}>
                Fix acquired: {new Date(coords.ts).toLocaleTimeString()} ({gpsStatus})
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.8rem', color: '#FFB300' }}>{gpsStatus}</div>
          )}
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
            style={{ borderColor: '#00E676', color: '#00E676' }}
            onClick={() => fetchGps(true)}
          >
            <Send size={15} aria-hidden="true" />
            <span>BEACON</span>
          </button>
        </div>
      </div>

      {/* Tab Selector: RADAR VECTOR vs PEER LIST */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', backgroundColor: '#161A22', borderRadius: 8, overflow: 'hidden', border: '1px solid #30363D' }}>
        <button
          type="button"
          onClick={() => setSelectedTab('RADAR')}
          style={{
            padding: '0.65rem',
            border: 'none',
            borderBottom: `2px solid ${selectedTab === 'RADAR' ? '#00E676' : 'transparent'}`,
            backgroundColor: 'transparent',
            color: selectedTab === 'RADAR' ? '#00E676' : '#8B949E',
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
            borderBottom: `2px solid ${selectedTab === 'LIST' ? '#00E676' : 'transparent'}`,
            backgroundColor: 'transparent',
            color: selectedTab === 'LIST' ? '#00E676' : '#8B949E',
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
          border: '1px solid #30363D',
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
            No tracked peer coordinates received yet. Click BEACON to transmit your fix.
          </div>
        ) : (
          <ul style={{ width: '100%', listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {peerLocations.map((peer) => {
              const dist = coords ? Math.round(haversineMeters(coords.lat, coords.lon, peer.latitude, peer.longitude)) : null;
              return (
                <li
                  key={peer.id}
                  style={{
                    backgroundColor: '#161A22',
                    borderRadius: 8,
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#00E676', fontSize: '0.86rem' }}>{peer.user_id}</div>
                    <div style={{ fontSize: '0.75rem', color: '#CBD5E1' }}>
                      {peer.latitude.toFixed(5)}, {peer.longitude.toFixed(5)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.78rem', color: '#8B949E' }}>
                    {dist !== null ? `${dist}m away` : 'Live'}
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
