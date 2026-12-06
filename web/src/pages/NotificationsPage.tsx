import React from 'react';
import { apiClient } from '../services/apiClient';
import { useApp } from '../context/AppContext';

export const NotificationsPage: React.FC = () => {
  const { notifications, refreshData } = useApp();

  const markRead = async (id: string) => {
    await apiClient.markNotificationRead(id);
    await refreshData();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h1 style={{ margin: 0 }}>Notification Center</h1>
      <section className="card">
        {notifications.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No notifications yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {notifications.map((n) => (
              <li
                key={n.id}
                style={{
                  borderBottom: '1px solid var(--border)',
                  paddingBottom: '0.65rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <span className={`badge ${n.category === 'SOS' ? 'badge-danger' : 'badge-info'}`}>{n.category}</span>{' '}
                  <strong>{n.title}</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{n.body}</div>
                </div>
                {!n.is_read && (
                  <button type="button" className="btn btn-secondary" onClick={() => void markRead(n.id)}>
                    Mark Read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
