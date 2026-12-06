import React, { useState } from 'react';
import { ArrowLeft, Bell, Send, Volume2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DeliveryBadge, PriorityBadge } from '../components/StatusBadge';
import type { DepartmentId } from '../types';

const FILTER_OPTIONS: Array<'ALL' | DepartmentId> = ['ALL', 'NDRF', 'MEDICAL', 'POLICE', 'FIRE', 'RAILWAY', 'CIVIL'];

export const DepartmentDashboardPage: React.FC = () => {
  const { user, alerts, messages, sendHybridMessage, updateSosStatus, silenceSosAlarm, speakText, languageCode } = useApp();
  const navigate = useNavigate();

  const [selectedFilter, setSelectedFilter] = useState<'ALL' | DepartmentId>(
    (user?.department_id as DepartmentId) || 'ALL'
  );
  const [replyText, setReplyText] = useState('');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);

  const activeSosAlerts = alerts.filter((a) => a.status === 'ACTIVE');

  const deptAlerts = alerts.filter(
    (a) => selectedFilter === 'ALL' || a.target_department_id === selectedFilter
  );
  const deptMessages = messages.filter(
    (m) => selectedFilter === 'ALL' || m.department_id === selectedFilter || m.receiver_id === selectedFilter
  );

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    await sendHybridMessage({
      content: replyText.trim(),
      receiver_id: replyTargetId,
      department_id: selectedFilter === 'ALL' ? null : selectedFilter,
      priority: 'URGENT',
    });
    setReplyText('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Header matching ReceiverScreen.kt */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          aria-label="Back"
          onClick={() => navigate(-1)}
          style={{ background: 'transparent', border: 'none', color: 'var(--text)', cursor: 'pointer', padding: 4 }}
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>DEPARTMENT INBOX</h1>
          <div style={{ fontSize: '0.72rem', color: '#00E676' }}>
            Identity: {user?.role} | Bound Dept: {user?.department_id || 'None (User)'}
          </div>
        </div>
      </div>

      {activeSosAlerts.length > 0 && (
        <div
          role="alert"
          style={{
            backgroundColor: 'rgba(255, 23, 68, 0.2)',
            border: '1px solid #FF3B5C',
            borderRadius: 8,
            padding: '10px 12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ color: 'var(--danger)', fontWeight: 800, fontSize: '0.84rem' }}>
              🚨 EMERGENCY ALARM ACTIVE ({activeSosAlerts.length})
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text)' }}>High priority SOS awaiting acknowledgment</div>
          </div>
          <button type="button" className="btn btn-danger" onClick={() => void silenceSosAlarm()}>
            SILENCE
          </button>
        </div>
      )}

      {/* Horizontal Department Filter Pills */}
      <div>
        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: 6 }}>
          Active Department Filter:
        </div>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          {FILTER_OPTIONS.map((dept) => {
            const isSelected = selectedFilter === dept;
            return (
              <button
                key={dept}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedFilter(dept)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  backgroundColor: isSelected ? 'var(--accent)' : 'var(--surface-alt)',
                  color: isSelected ? 'var(--accent-ink)' : 'var(--text)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {dept}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active SOS Requests */}
      {deptAlerts.length > 0 && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--danger)' }}>SOS Emergency Queue ({deptAlerts.length})</h2>
          {deptAlerts.map((alert) => (
            <div key={alert.id} style={{ backgroundColor: 'var(--surface-alt)', borderRadius: 8, padding: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <strong style={{ color: 'var(--text)' }}>
                  {alert.emergency_type} • {alert.target_department_id || alert.target_user_id || 'ALL'}
                </strong>
                <span className="badge badge-danger">{alert.status}</span>
              </div>
              <p style={{ margin: '4px 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>{alert.description}</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 32, padding: '2px 8px', fontSize: '0.75rem' }}
                  onClick={() => speakText(alert.description, languageCode)}
                >
                  <Volume2 size={13} aria-hidden="true" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 32, padding: '2px 8px', fontSize: '0.75rem' }}
                  onClick={() => void updateSosStatus(alert.id, 'ACKNOWLEDGED')}
                >
                  Acknowledge
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 32, padding: '2px 8px', fontSize: '0.75rem' }}
                  onClick={() => void updateSosStatus(alert.id, 'DISPATCHED')}
                >
                  Dispatch
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ minHeight: 32, padding: '2px 8px', fontSize: '0.75rem' }}
                  onClick={() => void updateSosStatus(alert.id, 'RESOLVED')}
                >
                  Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Department Messages List */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: '0.95rem' }}>Incoming Packets ({deptMessages.length})</h2>
        {deptMessages.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', textAlign: 'center', margin: '1rem 0' }}>
            No incoming requests{selectedFilter !== 'ALL' ? ` for ${selectedFilter}` : ''}.
          </p>
        ) : (
          deptMessages.map((msg) => (
            <div
              key={msg.idempotency_key}
              style={{
                backgroundColor: 'var(--surface-alt)',
                borderRadius: 8,
                padding: 10,
                border: replyTargetId === msg.sender_id ? '1px solid var(--accent)' : '1px solid transparent',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setReplyTargetId(msg.sender_id)}
                  aria-label={`Select ${msg.sender_name || msg.sender_id} for reply`}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    color: 'var(--accent)',
                    cursor: 'pointer',
                  }}
                >
                  <Bell size={13} aria-hidden="true" />
                  <span>{msg.sender_name || msg.sender_id}</span>
                </button>
                <div style={{ display: 'flex', gap: 6 }}>
                  <PriorityBadge priority={msg.priority} />
                  <DeliveryBadge status={msg.status} />
                </div>
              </div>
              <div style={{ fontSize: '0.88rem', color: 'var(--text)', marginTop: 4 }}>{msg.content}</div>
            </div>
          ))
        )}
      </div>

      {/* Inline Reply Composer */}
      <form onSubmit={handleReply} style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={replyTargetId ? `Reply to ${replyTargetId}...` : `Broadcast dispatch to ${selectedFilter}...`}
          aria-label="Department reply input"
        />
        <button type="submit" className="btn btn-primary" disabled={!replyText.trim()}>
          <Send size={15} aria-hidden="true" />
          <span>Reply</span>
        </button>
      </form>
    </div>
  );
};
