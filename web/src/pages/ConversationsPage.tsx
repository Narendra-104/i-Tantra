import React, { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { useApp } from '../context/AppContext';
import { DeliveryBadge, PriorityBadge } from '../components/StatusBadge';
import type { Conversation, Message } from '../types';

export const ConversationsPage: React.FC = () => {
  const { isOnline, messages } = useApp();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [convMessages, setConvMessages] = useState<Message[]>([]);

  useEffect(() => {
    if (!isOnline) return;
    apiClient
      .listConversations()
      .then((list) => {
        setConversations(list);
        if (list.length > 0 && !selectedConvId) setSelectedConvId(list[0].id);
      })
      .catch(() => {});
  }, [isOnline, selectedConvId]);

  useEffect(() => {
    if (!selectedConvId) return;
    if (isOnline) {
      apiClient
        .listMessages({ conversation_id: selectedConvId })
        .then(setConvMessages)
        .catch(() => setConvMessages(messages.filter((m) => m.conversation_id === selectedConvId)));
    } else {
      setConvMessages(messages.filter((m) => m.conversation_id === selectedConvId));
    }
  }, [isOnline, messages, selectedConvId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h1 style={{ margin: 0 }}>Conversations</h1>
      <div className="grid-2">
        <section className="card" aria-label="Conversation List">
          <h2 style={{ marginTop: 0 }}>Threads ({conversations.length})</h2>
          {conversations.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No conversations recorded yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {conversations.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={`btn ${selectedConvId === c.id ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ width: '100%', justifyContent: 'space-between' }}
                    onClick={() => setSelectedConvId(c.id)}
                  >
                    <span>{c.title || c.conversation_key}</span>
                    <span>{c.conversation_type}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-label="Conversation Details">
          <h2 style={{ marginTop: 0 }}>Conversation History</h2>
          {convMessages.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>Select a conversation to view messages.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {convMessages.map((m) => (
                <div key={m.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.45rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <strong>{m.sender_name || m.sender_id}</strong>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <PriorityBadge priority={m.priority} />
                      <DeliveryBadge status={m.status} />
                    </div>
                  </div>
                  <div>{m.content}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
