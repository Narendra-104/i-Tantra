import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DeliveryBadge, PriorityBadge } from '../components/StatusBadge';

export const DashboardPage: React.FC = () => {
  const { user, messages, alerts, onlineUserIds, pendingCount, isOnline, wsConnected } = useApp();
  const activeSos = alerts.filter((a) => a.status === 'ACTIVE');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>User Dashboard</h1>

      <section className="grid-3" aria-label="Status Overview">
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Active SOS Alerts</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--danger)' }}>{activeSos.length}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Messages Synced</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent)' }}>{messages.length}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Online Peers / Pending Queue</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>
            {onlineUserIds.size} / <span style={{ color: 'var(--warn)' }}>{pendingCount}</span>
          </div>
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Quick Actions</h2>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/messages" className="btn btn-primary">
              Send Message
            </Link>
            <Link to="/sos" className="btn btn-danger">
              Trigger Emergency SOS
            </Link>
            <Link to="/location" className="btn btn-secondary">
              Share GPS Location
            </Link>
          </div>
          <p style={{ color: 'var(--text-muted)', marginTop: '1rem', fontSize: '0.9rem' }}>
            Connectivity: {isOnline ? 'Internet Reachable' : 'Offline (IndexedDB Queue Active)'} • WebSocket:{' '}
            {wsConnected ? 'Connected' : 'Disconnected'} • Identity: {user?.username}
          </p>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Recent Dispatches</h2>
          {messages.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No messages yet. Start a conversation from Messages.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {messages.slice(-4).reverse().map((m) => (
                <li key={m.idempotency_key} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{m.sender_name || m.sender_id}</strong>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <PriorityBadge priority={m.priority} />
                      <DeliveryBadge status={m.status} />
                    </div>
                  </div>
                  <div style={{ fontSize: '0.92rem', marginTop: '0.25rem' }}>{m.content}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
