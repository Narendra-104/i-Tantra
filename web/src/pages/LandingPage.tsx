import React from 'react';
import { Link } from 'react-router-dom';
import { Radio, ShieldAlert, Smartphone, Wifi } from 'lucide-react';

export const LandingPage: React.FC = () => {
  return (
    <main style={{ maxWidth: 1080, margin: '0 auto', padding: '3rem 1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div className="brand" style={{ fontSize: '1.5rem' }}>
          <ShieldAlert size={28} aria-hidden="true" />
          <span>i-Tantra Hybrid Ecosystem</span>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/login" className="btn btn-secondary">
            Sign In
          </Link>
          <Link to="/register" className="btn btn-primary">
            Create Account
          </Link>
        </div>
      </header>

      <section className="card" style={{ marginBottom: '2rem', padding: '2rem' }}>
        <h1 style={{ fontSize: '2.2rem', marginTop: 0 }}>Unified Offline Mesh + Internet Emergency Communication</h1>
        <p style={{ color: 'var(--text-muted)', maxWidth: '68ch' }}>
          Connecting Android field devices (Bluetooth RFCOMM, Wi-Fi Direct, LAN UDP, Offline 11-language STT/TTS) and Web emergency responders through a shared FastAPI + WebSocket + PostgreSQL backbone.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.25rem' }}>
          <Link to="/register" className="btn btn-primary">
            Get Started
          </Link>
          <Link to="/login" className="btn btn-secondary">
            Responder Login
          </Link>
        </div>
      </section>

      <section className="grid-3" aria-label="Core Ecosystem Capabilities">
        <article className="card">
          <Radio size={24} color="var(--accent)" aria-hidden="true" />
          <h2>Offline Android Mesh</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Direct Bluetooth, Wi-Fi Direct, and Hotspot UDP communication with CRC32 binary packets and offline speech recognition when cellular networks fail.
          </p>
        </article>
        <article className="card">
          <Wifi size={24} color="var(--info)" aria-hidden="true" />
          <h2>Real-Time Internet Sync</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Cross-city Android-to-Android, Android-to-Web, and Web-to-Web messaging with idempotent offline queues and true delivery/read receipts.
          </p>
        </article>
        <article className="card">
          <Smartphone size={24} color="var(--danger)" aria-hidden="true" />
          <h2>6-Department SOS Dispatch</h2>
          <p style={{ color: 'var(--text-muted)' }}>
            Role-isolated emergency coordination for NDRF, Medical, Fire, Police, Railway, and Civil Defence with authorized GPS coordinates.
          </p>
        </article>
      </section>
    </main>
  );
};
