import React, { useState } from 'react';
import { HelpCircle, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DeliveryBadge } from '../components/StatusBadge';
import { getStrings } from '../i18n/localization';
import type { DepartmentId } from '../types';

const DEPT_IDS: DepartmentId[] = ['NDRF', 'MEDICAL', 'POLICE', 'FIRE', 'RAILWAY', 'CIVIL'];

const QUICK_QUESTIONS = [
  'Need immediate assistance.',
  'What is your status and location?',
  'Send backup and medical supplies.',
  'Area secured and checkpoint clear.',
  'Heading towards target coordinates.',
  'Casualty count update requested.',
  'Route blocked, requesting alternate path.',
  'All personnel accounted for.',
];

export const MessagesPage: React.FC = () => {
  const {
    user,
    users,
    messages,
    autoTtsEnabled,
    toggleAutoTts,
    isTtsSpeaking,
    speakText,
    stopTts,
    sendHybridMessage,
    languageCode,
  } = useApp();
  const strings = getStrings(languageCode);

  const [selectedRecipient, setSelectedRecipient] = useState('GLOBAL');
  const [inputText, setInputText] = useState('');
  const [showQuickQuestions, setShowQuickQuestions] = useState(false);

  const recipientOptions: Array<{ value: string; label: string }> = [
    { value: 'ALL', label: 'ALL (Unified Feed)' },
    { value: 'GLOBAL', label: 'GLOBAL (Broadcast)' },
    ...users.filter((u) => u.id !== user?.id).map((u) => ({ value: u.id, label: `${u.full_name} (@${u.username})` })),
    ...DEPT_IDS.map((d) => ({ value: d, label: `${d} Department` })),
  ];

  const visibleMessages = messages
    .filter((m) => !m.content.startsWith('[TRACK-ME]'))
    .filter((m) => {
      if (selectedRecipient === 'ALL') return true;
      if (selectedRecipient === 'GLOBAL') {
        return (!m.receiver_id && !m.department_id) || m.priority === 'SOS' || m.receiver_id === user?.id;
      }
      if (DEPT_IDS.includes(selectedRecipient as DepartmentId)) {
        return m.department_id === selectedRecipient || m.receiver_id === selectedRecipient;
      }
      return m.receiver_id === selectedRecipient || m.sender_id === selectedRecipient;
    });

  const dispatchText = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const isDept = DEPT_IDS.includes(selectedRecipient as DepartmentId);
    await sendHybridMessage({
      content: clean,
      receiver_id: selectedRecipient === 'ALL' || selectedRecipient === 'GLOBAL' || isDept ? null : selectedRecipient,
      department_id: isDept ? (selectedRecipient as DepartmentId) : null,
      priority: 'NORMAL',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const msg = inputText;
    setInputText('');
    await dispatchText(msg);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 150px)', minHeight: 460 }}>
      {/* Header matching ChatsScreen.kt */}
      <div
        style={{
          backgroundColor: '#161A22',
          borderRadius: '10px 10px 0 0',
          padding: '0.75rem 1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          border: '1px solid #30363D',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#FFFFFF' }}>CHAT</h1>

        <button
          type="button"
          onClick={toggleAutoTts}
          aria-pressed={autoTtsEnabled}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 12px',
            borderRadius: 20,
            border: `1px solid ${autoTtsEnabled ? '#00E676' : '#64748B'}`,
            backgroundColor: autoTtsEnabled ? 'rgba(0, 230, 118, 0.15)' : 'rgba(100,116,139,0.25)',
            color: autoTtsEnabled ? '#00E676' : '#CBD5E1',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {autoTtsEnabled ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
          <span>{autoTtsEnabled ? 'Auto-Read: ON' : 'Auto-Read: OFF'}</span>
        </button>
      </div>

      {/* Recipient Dropdown */}
      <div style={{ backgroundColor: '#212631', padding: '0.5rem 0.75rem', borderLeft: '1px solid #30363D', borderRight: '1px solid #30363D' }}>
        <label htmlFor="chat-recipient" className="sr-only">
          Select Chat Recipient
        </label>
        <select
          id="chat-recipient"
          value={selectedRecipient}
          onChange={(e) => setSelectedRecipient(e.target.value)}
          style={{
            width: '100%',
            backgroundColor: '#161A22',
            color: '#FFFFFF',
            border: '1px solid #30363D',
            borderRadius: 8,
            padding: '0.5rem 0.75rem',
            fontWeight: 600,
          }}
        >
          {recipientOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              Recipient: {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Active TTS Banner */}
      {isTtsSpeaking && (
        <div
          style={{
            backgroundColor: '#1E3A1E',
            border: '1px solid #00E676',
            borderRadius: 8,
            padding: '6px 12px',
            margin: '6px 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '0.82rem', color: '#FFFFFF', fontWeight: 600 }}>Speaking message...</span>
          <button type="button" className="btn btn-danger" style={{ minHeight: 30, padding: '2px 10px' }} onClick={stopTts}>
            <Square size={12} aria-hidden="true" />
            <span>STOP</span>
          </button>
        </div>
      )}

      {/* Chat Messages Feed */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '0.85rem',
          borderLeft: '1px solid #30363D',
          borderRight: '1px solid #30363D',
          backgroundColor: '#0F1115',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}
      >
        {visibleMessages.length === 0 ? (
          <div style={{ margin: 'auto', textAlign: 'center', color: '#8B949E', fontSize: '0.88rem' }}>
            No messages with {selectedRecipient} yet.
            <br />
            Type a message below or tap Quick Questions to dispatch.
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine = msg.sender_id === user?.id;
            return (
              <div
                key={msg.idempotency_key}
                style={{ display: 'flex', justifyContent: isMine ? 'flex-end' : 'flex-start' }}
              >
                <div
                  onClick={() => {
                    if (!isMine && msg.sender_id) setSelectedRecipient(msg.sender_id);
                  }}
                  style={{
                    maxWidth: '82%',
                    backgroundColor: isMine ? '#004D00' : '#212631',
                    color: '#FFFFFF',
                    borderRadius: isMine ? '12px 12px 0 12px' : '12px 12px 12px 0',
                    padding: '10px 12px',
                    cursor: isMine ? 'default' : 'pointer',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  {!isMine && (
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#00E676', marginBottom: 2 }}>
                      {msg.sender_name || msg.sender_id}
                      {msg.department_id ? ` • ${msg.department_id}` : ''}
                    </div>
                  )}
                  <div style={{ fontSize: '0.96rem', whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginTop: 6,
                      fontSize: '0.7rem',
                      color: '#CBD5E1',
                    }}
                  >
                    <span>{new Date(msg.client_timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <DeliveryBadge status={msg.status} />
                      <button
                        type="button"
                        aria-label="Speak message"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          speakText(msg.content, msg.language);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#00E676',
                          cursor: 'pointer',
                          padding: 2,
                        }}
                      >
                        <Volume2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Composer Bar */}
      <form
        onSubmit={handleSubmit}
        style={{
          backgroundColor: '#161A22',
          border: '1px solid #30363D',
          borderRadius: '0 0 10px 10px',
          padding: '0.55rem',
          display: 'flex',
          gap: 6,
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          aria-label="Quick Dispatch Questions"
          title="Quick Dispatch Questions"
          onClick={() => setShowQuickQuestions(true)}
          className="btn btn-secondary"
          style={{ padding: '0 0.7rem' }}
        >
          <HelpCircle size={18} color="#00E676" aria-hidden="true" />
        </button>

        <input
          className="input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={strings.typeMessageHint}
          aria-label="Chat message input"
        />

        <button type="submit" className="btn btn-primary" disabled={!inputText.trim()}>
          <Send size={16} aria-hidden="true" />
          <span>{strings.sendBtn}</span>
        </button>
      </form>

      {/* Quick Dispatch Questions Modal (matches ChatsScreen.kt) */}
      {showQuickQuestions && (
        <div role="dialog" aria-modal="true" aria-labelledby="quick-q-title" className="itantra-modal-backdrop">
          <div className="itantra-modal">
            <h2 id="quick-q-title" style={{ margin: '0 0 4px', fontSize: '1.05rem', color: '#FFFFFF' }}>
              Quick Dispatch Questions
            </h2>
            <div style={{ fontSize: '0.75rem', color: '#00E676', fontWeight: 600, marginBottom: 10 }}>
              Recipient: {selectedRecipient}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
              {QUICK_QUESTIONS.map((q) => (
                <div key={q} style={{ backgroundColor: '#212631', borderRadius: 8, padding: 10 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#FFF', marginBottom: 6 }}>{q}</div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ minHeight: 30, padding: '2px 10px', fontSize: '0.75rem' }}
                      onClick={() => {
                        setInputText(q);
                        setShowQuickQuestions(false);
                      }}
                    >
                      Edit in Composer
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 30, padding: '2px 10px', fontSize: '0.75rem' }}
                      onClick={() => {
                        setShowQuickQuestions(false);
                        void dispatchText(q);
                      }}
                    >
                      Send
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowQuickQuestions(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
