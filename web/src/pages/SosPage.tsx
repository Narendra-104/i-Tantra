import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getStrings } from '../i18n/localization';
import type { DepartmentId } from '../types';

const DEPT_TARGETS: Array<{ id: DepartmentId; title: string }> = [
  { id: 'NDRF', title: 'NDRF / Search & Rescue' },
  { id: 'MEDICAL', title: 'Medical Response' },
  { id: 'POLICE', title: 'Police' },
  { id: 'FIRE', title: 'Fire & Disaster' },
  { id: 'RAILWAY', title: 'Railway Commission' },
  { id: 'CIVIL', title: 'Civil Defence' },
];

export const SosPage: React.FC = () => {
  const { user, users, alerts, triggerSos, silenceSosAlarm, languageCode } = useApp();
  const strings = getStrings(languageCode);

  const [isDirectUserMode, setIsDirectUserMode] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<DepartmentId>('NDRF');
  const [customUserId, setCustomUserId] = useState('');
  const [holdProgress, setHoldProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number; accuracy_meters?: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('Searching for GPS satellites...');

  const timerRef = useRef<number | null>(null);
  const activeAlerts = alerts.filter((a) => a.status === 'ACTIVE');
  const isSosActive = activeAlerts.length > 0;

  const effectiveTarget = isDirectUserMode ? customUserId.trim() || null : selectedDeptId;
  const buttonEnabled = Boolean(effectiveTarget);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS Fix Unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy_meters: Math.round(pos.coords.accuracy),
        });
        setGpsStatus('GPS Fixed');
      },
      () => {
        setGpsStatus('GPS Fix Unavailable');
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }, []);

  const stopHold = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHoldProgress(0);
  };

  const dispatchEmergency = async () => {
    if (!effectiveTarget) return;
    setStatusMessage(null);
    await triggerSos({
      target_department_id: isDirectUserMode ? null : selectedDeptId,
      target_user_id: isDirectUserMode ? customUserId.trim() : null,
      emergency_type: 'SOS_EMERGENCY',
      description: `SOS emergency alert sent to ${effectiveTarget}`,
      location: gpsCoords,
    });
    setStatusMessage(`SOS dispatched to ${effectiveTarget}`);
  };

  const startHold = () => {
    if (!buttonEnabled || timerRef.current !== null) return;
    const started = Date.now();
    timerRef.current = window.setInterval(() => {
      const pct = Math.min(1, (Date.now() - started) / 2000);
      setHoldProgress(pct);
      if (pct >= 1) {
        stopHold();
        void dispatchEmergency();
      }
    }, 40);
  };

  const smsLoc = gpsCoords
    ? `Lat: ${gpsCoords.latitude.toFixed(5)}, Lon: ${gpsCoords.longitude.toFixed(5)} (https://maps.google.com/?q=${gpsCoords.latitude},${gpsCoords.longitude})`
    : 'Location fix unavailable';
  const smsBody = `EMERGENCY SOS! I need urgent help.\nName: ${user?.full_name || 'Citizen'}\nBlood: ${user?.blood_group || 'Unknown'}\nTarget: ${effectiveTarget || 'Emergency Response'}\nLocation: ${smsLoc}`;
  const smsHref = `sms:?body=${encodeURIComponent(smsBody)}`;

  const circumference = 2 * Math.PI * 86;
  const strokeDashoffset = circumference * (1 - holdProgress);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#FF3B5C' }}>
          {strings.tabSos.toUpperCase()}
        </h1>
        <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Direct hybrid + offline emergency dispatch
        </p>
      </div>

      {/* Active SOS Red Banner */}
      {isSosActive && (
        <div
          role="alert"
          style={{
            width: '100%',
            backgroundColor: 'rgba(255, 23, 68, 0.2)',
            border: '1px solid #FF3B5C',
            borderRadius: 10,
            padding: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div>
            <div style={{ color: '#FF3B5C', fontWeight: 800, fontSize: '0.9rem' }}>
              SOS ACTIVE ({activeAlerts.length})
            </div>
            <div style={{ fontSize: '0.76rem', color: '#FFFFFF' }}>
              Emergency alert broadcasting &amp; awaiting response
            </div>
          </div>
          <button type="button" className="btn btn-danger" onClick={() => void silenceSosAlarm()}>
            SILENCE / STOP
          </button>
        </div>
      )}

      {/* Big Circular Hold-2s SOS Button (matches SosScreen.kt) */}
      <button
        type="button"
        disabled={!buttonEnabled}
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) startHold();
        }}
        onKeyUp={(e) => {
          if (e.key === 'Enter' || e.key === ' ') stopHold();
        }}
        aria-label={strings.holdSosBtn}
        style={{
          position: 'relative',
          width: 192,
          height: 192,
          borderRadius: 999,
          border: 'none',
          backgroundColor: !buttonEnabled ? '#334155' : isSosActive ? 'rgba(255, 23, 68, 0.35)' : '#161A22',
          color: '#FFFFFF',
          cursor: buttonEnabled ? 'pointer' : 'not-allowed',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 12,
        }}
      >
        <svg
          width="192"
          height="192"
          viewBox="0 0 192 192"
          style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
          aria-hidden="true"
        >
          <circle cx="96" cy="96" r="86" stroke="#FF3B5C" strokeWidth="6" fill="none" opacity="0.35" />
          <circle
            cx="96"
            cy="96"
            r="86"
            stroke="#FFFFFF"
            strokeWidth="8"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <span style={{ fontSize: '2rem', lineHeight: 1 }} aria-hidden="true">
          🔴
        </span>
        <span style={{ fontWeight: 800, fontSize: '0.92rem', marginTop: 6, textAlign: 'center' }}>
          {isSosActive ? 'SOS ACTIVE' : strings.holdSosBtn.toUpperCase()}
        </span>
        {effectiveTarget && (
          <span style={{ fontSize: '0.75rem', color: '#00E676', fontWeight: 700, marginTop: 2 }}>
            To: {effectiveTarget}
          </span>
        )}
      </button>

      {statusMessage && (
        <div role="status" style={{ color: '#00E676', fontWeight: 700, fontSize: '0.85rem' }}>
          {statusMessage}
        </div>
      )}

      {/* Target Mode Selector */}
      <div style={{ width: '100%' }}>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>Select Emergency Recipient Target:</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
          <button
            type="button"
            onClick={() => setIsDirectUserMode(false)}
            style={{
              height: 40,
              borderRadius: 8,
              border: 'none',
              backgroundColor: !isDirectUserMode ? '#DC2626' : '#212631',
              color: '#FFFFFF',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Department
          </button>
          <button
            type="button"
            onClick={() => setIsDirectUserMode(true)}
            style={{
              height: 40,
              borderRadius: 8,
              border: 'none',
              backgroundColor: isDirectUserMode ? '#DC2626' : '#212631',
              color: '#FFFFFF',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Direct User ID
          </button>
        </div>

        {!isDirectUserMode ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            {DEPT_TARGETS.map((dept) => {
              const isSelected = selectedDeptId === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => setSelectedDeptId(dept.id)}
                  style={{
                    minHeight: 52,
                    borderRadius: 8,
                    backgroundColor: isSelected ? '#8B0000' : '#161A22',
                    border: `${isSelected ? 2 : 1}px solid ${isSelected ? '#FF3B5C' : '#30363D'}`,
                    color: '#FFFFFF',
                    fontSize: '0.78rem',
                    fontWeight: isSelected ? 700 : 500,
                    padding: '6px 8px',
                    cursor: 'pointer',
                  }}
                >
                  {dept.title}
                </button>
              );
            })}
          </div>
        ) : (
          <div style={{ backgroundColor: '#212631', borderRadius: 10, padding: 12 }}>
            <label htmlFor="sos-direct-id" style={{ display: 'block', fontSize: '0.78rem', color: '#CBD5E1', marginBottom: 6 }}>
              Enter Recipient User / Device ID:
            </label>
            <input
              id="sos-direct-id"
              className="input"
              value={customUserId}
              onChange={(e) => setCustomUserId(e.target.value)}
              placeholder="e.g. USER-02 or username"
            />
            {users.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {users.slice(0, 6).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setCustomUserId(u.id)}
                    style={{
                      backgroundColor: '#161A22',
                      border: '1px solid #30363D',
                      borderRadius: 6,
                      padding: '3px 8px',
                      color: '#00E676',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                    }}
                  >
                    {u.username}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* GPS Status Card */}
      <div
        style={{
          width: '100%',
          backgroundColor: '#212631',
          borderRadius: 10,
          padding: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <span aria-hidden="true" style={{ fontSize: '1.2rem' }}>
          📍
        </span>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.8rem', color: '#FFFFFF' }}>Emergency Location Status</div>
          <div style={{ fontSize: '0.76rem', color: gpsCoords ? '#00E676' : '#FFB300' }}>
            {gpsCoords
              ? `Lat: ${gpsCoords.latitude.toFixed(5)}, Lon: ${gpsCoords.longitude.toFixed(5)} (±${gpsCoords.accuracy_meters ?? 0}m)`
              : gpsStatus}
          </div>
        </div>
      </div>

      {/* Cellular SMS Fallback Card */}
      <div
        style={{
          width: '100%',
          backgroundColor: '#161A22',
          border: '1px solid #30363D',
          borderRadius: 10,
          padding: 14,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#FFFFFF' }}>SMS Emergency Fallback (Cellular)</div>
        <p style={{ margin: '4px 0 10px', fontSize: '0.75rem', color: '#CBD5E1' }}>
          If cellular signal is available on mobile, open your SMS app with emergency details prefilled.
        </p>
        <a
          href={smsHref}
          className="btn btn-secondary"
          style={{ width: '100%', borderColor: '#00E676', color: '#00E676' }}
        >
          OPEN IN PHONE SMS APP
        </a>
      </div>
    </div>
  );
};
