import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  enqueuePendingLocal,
  getAlertsLocal,
  getMessagesLocal,
  getPendingLocal,
  removePendingLocal,
  saveAlertsLocal,
  saveMessagesLocal,
} from '../database/indexedDb';
import { apiClient } from '../services/apiClient';
import { wsService } from '../services/wsClient';
import type {
  AppNotificationItem,
  Department,
  DepartmentId,
  Message,
  PendingOutboundMessage,
  Priority,
  SosAlert,
  User,
} from '../types';

interface AppContextValue {
  user: User | null;
  authChecked: boolean;
  isOnline: boolean;
  wsConnected: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  departments: Department[];
  users: User[];
  onlineUserIds: Set<string>;
  messages: Message[];
  alerts: SosAlert[];
  notifications: AppNotificationItem[];
  pendingCount: number;
  announcement: string;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: Parameters<typeof apiClient.register>[0]) => Promise<void>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;
  sendHybridMessage: (params: {
    content: string;
    receiver_id?: string | null;
    department_id?: DepartmentId | null;
    priority?: Priority;
    language?: string;
    location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
  }) => Promise<void>;
  triggerSos: (params: {
    target_department_id?: DepartmentId | null;
    emergency_type: string;
    description: string;
    location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
  }) => Promise<void>;
  updateSosStatus: (alertId: string, status: SosAlert['status']) => Promise<void>;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [wsConnected, setWsConnected] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Message[]>([]);
  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshPendingCount = useCallback(async () => {
    const pending = await getPendingLocal();
    setPendingCount(pending.length);
  }, []);

  const refreshData = useCallback(async () => {
    const [localMsgs, localAlerts] = await Promise.all([getMessagesLocal(), getAlertsLocal()]);
    if (localMsgs.length > 0) setMessages(localMsgs);
    if (localAlerts.length > 0) setAlerts(localAlerts);
    await refreshPendingCount();

    if (!navigator.onLine) return;
    try {
      const [depts, userList, pullData, notifs] = await Promise.all([
        apiClient.listDepartments(),
        apiClient.listUsers(),
        apiClient.syncPull(),
        apiClient.listNotifications(),
      ]);
      setDepartments(depts);
      setUsers(userList);
      const online = new Set(userList.filter((u) => u.is_online).map((u) => u.id));
      setOnlineUserIds(online);
      setMessages(pullData.messages);
      setAlerts(pullData.alerts);
      setNotifications(notifs);
      await Promise.all([saveMessagesLocal(pullData.messages), saveAlertsLocal(pullData.alerts)]);
    } catch {
      // keep cached IndexedDB view when offline or unauthenticated
    }
  }, [refreshPendingCount]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || !user) return;
    const pending = await getPendingLocal();
    if (pending.length > 0) {
      const res = await apiClient.syncPush(pending);
      for (const ack of res.accepted) {
        await removePendingLocal(ack.idempotency_key);
      }
      setAnnouncement(`Synchronized ${res.accepted.length} queued message(s)`);
    }
    await refreshData();
  }, [refreshData, user]);

  // Initial session restore via HttpOnly cookie or refresh
  useEffect(() => {
    (async () => {
      try {
        const me = await apiClient.me();
        setUser(me);
      } catch {
        try {
          const refreshed = await apiClient.refresh();
          setUser(refreshed.user);
        } catch {
          setUser(null);
        }
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setAnnouncement('Internet connectivity restored. Synchronizing pending messages.');
      void syncNow();
    };
    const onOffline = () => {
      setIsOnline(false);
      setWsConnected(false);
      setAnnouncement('Offline mode active. Outbound messages will queue in IndexedDB.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncNow]);

  useEffect(() => {
    if (!user) {
      wsService.disconnect();
      setWsConnected(false);
      return;
    }
    void refreshData();
    wsService.connect();
    const unsub = wsService.subscribe((evt) => {
      const name = String(evt.event || '');
      if (name === 'connection.established') {
        setWsConnected(true);
        void syncNow();
      } else if (name === 'ws.disconnected') {
        setWsConnected(false);
      } else if (name === 'user.online') {
        const uid = String(evt.user_id || '');
        if (uid) setOnlineUserIds((prev) => new Set(prev).add(uid));
      } else if (name === 'user.offline') {
        const uid = String(evt.user_id || '');
        if (uid) {
          setOnlineUserIds((prev) => {
            const next = new Set(prev);
            next.delete(uid);
            return next;
          });
        }
      } else if (name === 'message.received' && evt.message) {
        const incoming = evt.message as Message;
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === incoming.id || m.idempotency_key === incoming.idempotency_key);
          const updated = exists
            ? prev.map((m) => (m.idempotency_key === incoming.idempotency_key ? incoming : m))
            : [...prev, incoming];
          void saveMessagesLocal(updated);
          return updated;
        });
        if (incoming.sender_id !== user.id) {
          wsService.send({ event: 'message.delivered', message_id: incoming.id });
          setAnnouncement(`New ${incoming.priority} message from ${incoming.sender_name || incoming.sender_id}`);
        }
      } else if (name === 'message.delivered' || name === 'message.read') {
        const msgId = String(evt.message_id || '');
        const newStatus = name === 'message.read' ? 'READ' : 'DELIVERED';
        setMessages((prev) =>
          prev.map((m) => (m.id === msgId && m.status !== 'READ' ? { ...m, status: newStatus } : m))
        );
      } else if ((name === 'sos.created' || name === 'sos.updated') && evt.alert) {
        const alertObj = evt.alert as SosAlert;
        setAlerts((prev) => {
          const exists = prev.some((a) => a.id === alertObj.id);
          const next = exists ? prev.map((a) => (a.id === alertObj.id ? alertObj : a)) : [alertObj, ...prev];
          void saveAlertsLocal(next);
          return next;
        });
        if (name === 'sos.created') {
          setAnnouncement(`CRITICAL SOS ALERT: ${alertObj.description}`);
        }
      }
    });
    return () => {
      unsub();
      wsService.disconnect();
    };
  }, [refreshData, syncNow, user]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiClient.login(identifier, password);
    setUser(res.user);
  }, []);

  const register = useCallback(async (payload: Parameters<typeof apiClient.register>[0]) => {
    const res = await apiClient.register(payload);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await apiClient.logout();
    wsService.disconnect();
    setUser(null);
  }, []);

  const sendHybridMessage = useCallback(
    async (params: {
      content: string;
      receiver_id?: string | null;
      department_id?: DepartmentId | null;
      priority?: Priority;
      language?: string;
      location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
    }) => {
      if (!user) throw new Error('Login required');
      const trimmed = params.content.trim();
      if (!trimmed) return;

      const idem = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const pending: PendingOutboundMessage = {
        idempotency_key: idem,
        receiver_id: params.receiver_id || null,
        department_id: params.department_id || null,
        message_type: params.priority === 'SOS' ? 'SOS' : 'DATA',
        content: trimmed,
        priority: params.priority || 'NORMAL',
        language: params.language || 'en',
        client_timestamp: nowIso,
        latitude: params.location?.latitude ?? null,
        longitude: params.location?.longitude ?? null,
        accuracy_meters: params.location?.accuracy_meters ?? null,
      };

      const optimisticMsg: Message = {
        id: idem,
        idempotency_key: idem,
        sender_id: user.id,
        sender_name: user.full_name,
        receiver_id: pending.receiver_id,
        department_id: pending.department_id,
        message_type: pending.message_type,
        content: pending.content,
        priority: pending.priority,
        language: pending.language,
        sequence_number: 0,
        protocol_version: '1.0',
        latitude: pending.latitude,
        longitude: pending.longitude,
        status: 'PENDING',
        client_timestamp: nowIso,
        server_accepted_at: nowIso,
        local_only: true,
      };

      setMessages((prev) => {
        const next = [...prev, optimisticMsg];
        void saveMessagesLocal(next);
        return next;
      });

      if (!navigator.onLine) {
        await enqueuePendingLocal(pending);
        await refreshPendingCount();
        setAnnouncement('Offline: message saved locally and queued for sync');
        return;
      }

      try {
        const saved = await apiClient.sendMessage({
          ...pending,
          ...(params.location ? { location: params.location } : {}),
        } as PendingOutboundMessage);
        setMessages((prev) => {
          const next = prev.map((m) => (m.idempotency_key === idem ? saved : m));
          void saveMessagesLocal(next);
          return next;
        });
      } catch {
        await enqueuePendingLocal(pending);
        await refreshPendingCount();
        setAnnouncement('Server unreachable: message queued in IndexedDB');
      }
    },
    [refreshPendingCount, user]
  );

  const triggerSos = useCallback(
    async (params: {
      target_department_id?: DepartmentId | null;
      emergency_type: string;
      description: string;
      location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
    }) => {
      if (!user) throw new Error('Login required');
      if (!navigator.onLine) {
        await sendHybridMessage({
          content: `[${params.emergency_type}] ${params.description}`,
          department_id: params.target_department_id ?? 'NDRF',
          priority: 'SOS',
          location: params.location,
        });
        return;
      }
      const created = await apiClient.createSos({
        ...params,
        severity: 'CRITICAL',
      });
      setAlerts((prev) => {
        const next = [created, ...prev.filter((a) => a.id !== created.id)];
        void saveAlertsLocal(next);
        return next;
      });
      await refreshData();
    },
    [refreshData, sendHybridMessage, user]
  );

  const updateSosStatus = useCallback(async (alertId: string, status: SosAlert['status']) => {
    const updated = await apiClient.updateSosStatus(alertId, status);
    setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authChecked,
        isOnline,
        wsConnected,
        theme,
        toggleTheme,
        departments,
        users,
        onlineUserIds,
        messages,
        alerts,
        notifications,
        pendingCount,
        announcement,
        login,
        register,
        logout,
        refreshData,
        sendHybridMessage,
        triggerSos,
        updateSosStatus,
        syncNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
