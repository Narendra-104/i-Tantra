import React from 'react';
import { useApp } from '../context/AppContext';
import { PriorityBadge } from '../components/StatusBadge';

export const DepartmentDashboardPage: React.FC = () => {
  const { user, alerts, messages, updateSosStatus } = useApp();
  const myDept = user?.department_id;
  const deptAlerts = alerts.filter((a) => !myDept || a.target_department_id === myDept || !a.target_department_id);
  const deptMessages = messages.filter((m) => !myDept || m.department_id === myDept);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Department Dispatch Desk {myDept ? `(${myDept})` : ''}</h1>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Incoming Department SOS Alerts ({deptAlerts.length})</h2>
        {deptAlerts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No SOS alerts assigned to your department.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {deptAlerts.map((a) => (
              <article key={a.id} className="card" style={{ background: 'var(--surface-alt)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong>{a.emergency_type}</strong> — from {a.sender_name || a.sender_id}
                  </div>
                  <span className={`badge ${a.status === 'ACTIVE' ? 'badge-danger' : 'badge-ok'}`}>{a.status}</span>
                </div>
                <p style={{ margin: '0.5rem 0' }}>{a.description}</p>
                {a.latitude != null && a.longitude != null && (
                  <p style={{ fontSize: '0.85rem', color: 'var(--info)' }}>
                    GPS: {a.latitude.toFixed(5)}, {a.longitude.toFixed(5)}
                  </p>
                )}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {a.status === 'ACTIVE' && (
                    <button type="button" className="btn btn-primary" onClick={() => void updateSosStatus(a.id, 'ACKNOWLEDGED')}>
                      Acknowledge SOS
                    </button>
                  )}
                  {(a.status === 'ACTIVE' || a.status === 'ACKNOWLEDGED') && (
                    <button type="button" className="btn btn-secondary" onClick={() => void updateSosStatus(a.id, 'DISPATCHED')}>
                      Mark Dispatched
                    </button>
                  )}
                  {a.status !== 'RESOLVED' && (
                    <button type="button" className="btn btn-secondary" onClick={() => void updateSosStatus(a.id, 'RESOLVED')}>
                      Resolve
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Department Messages ({deptMessages.length})</h2>
        {deptMessages.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No department messages yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {deptMessages.map((m) => (
              <li key={m.idempotency_key} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.45rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{m.sender_name || m.sender_id}</strong>
                  <PriorityBadge priority={m.priority} />
                </div>
                <div>{m.content}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
