import React from 'react';
import { useApp } from '../context/AppContext';

export const AdminPage: React.FC = () => {
  const { departments, users, onlineUserIds, alerts, messages } = useApp();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Ecosystem Overview &amp; Directory</h1>

      <section className="grid-3">
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Registered Users</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>{users.length}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Departments Active</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent)' }}>{departments.length}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Total Messages / SOS</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>
            {messages.length} / {alerts.length}
          </div>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Emergency Departments</h2>
        <div className="grid-3">
          {departments.map((d) => (
            <div key={d.id} className="card" style={{ background: 'var(--surface-alt)' }}>
              <strong>{d.display_name}</strong>
              <div style={{ fontSize: '0.82rem', color: 'var(--accent)' }}>{d.id}</div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 0 }}>{d.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Connected Users &amp; Responders</h2>
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {users.map((u) => (
            <li key={u.id} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem' }}>
              <span>
                <strong>{u.full_name}</strong> (@{u.username}) — {u.role}
                {u.department_id ? ` [${u.department_id}]` : ''}
              </span>
              <span className={`badge ${onlineUserIds.has(u.id) ? 'badge-ok' : 'badge-warn'}`}>
                {onlineUserIds.has(u.id) ? 'Online' : 'Offline'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
