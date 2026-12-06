import React, { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DeliveryBadge, PriorityBadge } from '../components/StatusBadge';
import { apiClient } from '../services/apiClient';
import type { DepartmentId, Priority } from '../types';

const DEPT_LIST: DepartmentId[] = ['NDRF', 'MEDICAL', 'FIRE', 'POLICE', 'RAILWAY', 'CIVIL'];
const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'or', label: 'Odia' },
];

export const MessagesPage: React.FC = () => {
  const { user, users, onlineUserIds, messages, sendHybridMessage } = useApp();
  const [targetType, setTargetType] = useState<'GLOBAL' | 'USER' | 'DEPARTMENT'>('GLOBAL');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedDept, setSelectedDept] = useState<DepartmentId>('NDRF');
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [language, setLanguage] = useState('en');
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);

  const otherUsers = useMemo(() => users.filter((u) => u.id !== user?.id), [users, user?.id]);

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      if (targetType === 'GLOBAL') return !m.receiver_id && !m.department_id;
      if (targetType === 'DEPARTMENT') return m.department_id === selectedDept;
      if (targetType === 'USER' && selectedUserId) {
        return (
          (m.sender_id === user?.id && m.receiver_id === selectedUserId) ||
          (m.sender_id === selectedUserId && m.receiver_id === user?.id)
        );
      }
      return true;
    });
  }, [messages, selectedDept, selectedUserId, targetType, user?.id]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    if (targetType === 'USER' && !selectedUserId) return;
    setSending(true);
    try {
      await sendHybridMessage({
        content: content.trim(),
        receiver_id: targetType === 'USER' ? selectedUserId : null,
        department_id: targetType === 'DEPARTMENT' ? selectedDept : null,
        priority,
        language,
      });
      setContent('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h1 style={{ margin: 0 }}>Real-Time Hybrid Messaging</h1>

      <section className="card" aria-label="Channel Selection">
        <div className="grid-3">
          <div>
            <label className="field-label" htmlFor="msg-target-type">
              Channel Type
            </label>
            <select
              id="msg-target-type"
              className="select"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as 'GLOBAL' | 'USER' | 'DEPARTMENT')}
            >
              <option value="GLOBAL">Global Emergency Feed</option>
              <option value="USER">Direct Android / Web User</option>
              <option value="DEPARTMENT">Department Dispatch</option>
            </select>
          </div>

          {targetType === 'USER' && (
            <div>
              <label className="field-label" htmlFor="msg-peer-select">
                Recipient User
              </label>
              <select
                id="msg-peer-select"
                className="select"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
              >
                <option value="">-- Choose Recipient --</option>
                {otherUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} (@{u.username}) {onlineUserIds.has(u.id) ? '• Online' : '• Offline'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === 'DEPARTMENT' && (
            <div>
              <label className="field-label" htmlFor="msg-dept-select">
                Department
              </label>
              <select
                id="msg-dept-select"
                className="select"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value as DepartmentId)}
              >
                {DEPT_LIST.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="msg-lang-select">
              Language
            </label>
            <select id="msg-lang-select" className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.code})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="card" aria-label="Message Stream" style={{ maxHeight: 420, overflowY: 'auto' }}>
        {filteredMessages.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No messages in this channel yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {filteredMessages.map((m) => {
              const isMine = m.sender_id === user?.id;
              return (
                <article
                  key={m.idempotency_key}
                  style={{
                    alignSelf: isMine ? 'flex-end' : 'flex-start',
                    maxWidth: '82%',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '0.75rem 1rem',
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                    <strong>{isMine ? 'You' : m.sender_name || m.sender_id}</strong>
                    <PriorityBadge priority={m.priority} />
                    <DeliveryBadge status={m.status} />
                    {!isMine && m.status !== 'READ' && !m.local_only && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: 28, padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                        onClick={() => void apiClient.readMessage(m.id)}
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                  <div>{m.content}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                    {new Date(m.client_timestamp).toLocaleString()} • {m.language}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <form onSubmit={handleSend} className="card" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 260px' }}>
          <label className="field-label" htmlFor="msg-compose-input">
            Message Text
          </label>
          <input
            id="msg-compose-input"
            className="input"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type message for Android or Web recipients..."
          />
        </div>
        <div style={{ width: 140 }}>
          <label className="field-label" htmlFor="msg-priority-select">
            Priority
          </label>
          <select id="msg-priority-select" className="select" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            <option value="NORMAL">NORMAL</option>
            <option value="URGENT">URGENT</option>
            <option value="SOS">SOS</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={sending || !content.trim()}>
          <Send size={16} aria-hidden="true" />
          <span>{sending ? 'Sending...' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
};
