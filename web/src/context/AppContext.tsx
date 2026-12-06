import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  enqueuePendingLocal,
  findAndVerifyLocalAccount,
  getAlertsLocal,
  getMessagesLocal,
  getPendingLocal,
  hashPasswordPbkdf2,
  removePendingLocal,
  saveAlertsLocal,
  saveLocalAccount,
  saveMessagesLocal,
} from '../database/indexedDb';
import { ApiError, apiClient, getApiBaseUrl, setApiBaseUrl } from '../services/apiClient';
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

const DEFAULT_DEPARTMENTS: Department[] = [
  { id: 'NDRF', display_name: 'NDRF Search & Rescue', description: 'National Disaster Response Force' },
  { id: 'MEDICAL', display_name: 'Medical Response', description: 'Emergency Medical & Ambulance Services' },
  { id: 'FIRE', display_name: 'Fire & Disaster', description: 'Fire Brigade & Hazard Containment' },
  { id: 'POLICE', display_name: 'Police', description: 'Law Enforcement & Citizen Safety' },
  { id: 'RAILWAY', display_name: 'Railway Commission', description: 'Railway Emergency & Accident Relief' },
  { id: 'CIVIL', display_name: 'Civil Defence', description: 'Civil Defence & Community Evacuation' },
];

export interface ExtendedRegisterInput {
  username: string;
  full_name: string;
  password: string;
  aadhar?: string;
  email?: string;
  mobile_number?: string;
  address?: string;
  birth_date?: string;
  blood_group?: string;
  gender?: string;
  role: 'USER' | 'DEPARTMENT';
  department_id?: DepartmentId | null;
}

interface AppContextValue {
  user: User | null;
  authChecked: boolean;
  isOnline: boolean;
  backendReachable: boolean;
  isLocalOfflineSession: boolean;
  backendUrl: string;
  updateBackendUrl: (url: string) => Promise<boolean>;
  wsConnected: boolean;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  languageCode: string;
  setLanguageCode: (code: string) => void;
  departments: Department[];
  users: User[];
  onlineUserIds: Set<string>;
  messages: Message[];
  alerts: SosAlert[];
  notifications: AppNotificationItem[];
  pendingCount: number;
  announcement: string;
  login: (identifier: string, password: string) => Promise<{ mode: 'cloud' | 'local' }>;
  register: (payload: ExtendedRegisterInput) => Promise<{ mode: 'cloud' | 'local' }>;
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
  const [backendReachable, setBackendReachable] = useState(false);
  const [isLocalOfflineSession, setIsLocalOfflineSession] = useState(false);
  const [backendUrl, setBackendUrlState] = useState(getApiBaseUrl());
  const [wsConnected, setWsConnected] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [languageCode, setLanguageCode] = useState('en');
  const [departments, setDepartments] = useState<Department[]>(DEFAULT_DEPARTMENTS);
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

  const checkBackendHealth = useCallback(async (): Promise<boolean> => {
    try {
      const h = await apiClient.health();
      const ok = h.status === 'ok' || h.status === 'degraded';
      setBackendReachable(ok);
      return ok;
    } catch {
      setBackendReachable(false);
      return false;
    }
  }, []);

  const updateBackendUrl = useCallback(
    async (url: string): Promise<boolean> => {
      setApiBaseUrl(url);
      setBackendUrlState(getApiBaseUrl());
      return checkBackendHealth();
    },
    [checkBackendHealth]
  );

  const refreshPendingCount = useCallback(async () => {
    const pending = await getPendingLocal();
    setPendingCount(pending.length);
  }, []);

  const refreshData = useCallback(async () => {
    const [localMsgs, localAlerts] = await Promise.all([getMessagesLocal(), getAlertsLocal()]);
    if (localMsgs.length > 0) setMessages(localMsgs);
    if (localAlerts.length > 0) setAlerts(localAlerts);
    await refreshPendingCount();

    if (!navigator.onLine || isLocalOfflineSession) return;
    try {
      const [depts, userList, pullData, notifs] = await Promise.all([
        apiClient.listDepartments(),
        apiClient.listUsers(),
        apiClient.syncPull(),
        apiClient.listNotifications(),
      ]);
      if (depts.length > 0) setDepartments(depts);
      setUsers(userList);
      setOnlineUserIds(new Set(userList.filter((u) => u.is_online).map((u) => u.id)));
      setMessages(pullData.messages);
      setAlerts(pullData.alerts);
      setNotifications(notifs);
      await Promise.all([saveMessagesLocal(pullData.messages), saveAlertsLocal(pullData.alerts)]);
      setBackendReachable(true);
    } catch {
      // keep cached IndexedDB view when offline or unauthenticated
    }
  }, [isLocalOfflineSession, refreshPendingCount]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || !user || isLocalOfflineSession) return;
    const pending = await getPendingLocal();
    if (pending.length > 0) {
      const res = await apiClient.syncPush(pending);
      for (const ack of res.accepted) {
        await removePendingLocal(ack.idempotency_key);
      }
      setAnnouncement(`Synchronized ${res.accepted.length} queued message(s)`);
    }
    await refreshData();
  }, [isLocalOfflineSession, refreshData, user]);

  useEffect(() => {
    (async () => {
      const healthy = await checkBackendHealth();
      if (healthy) {
        try {
          const me = await apiClient.me();
          setUser(me);
          setIsLocalOfflineSession(false);
        } catch {
          try {
            const refreshed = await apiClient.refresh();
            setUser(refreshed.user);
            setIsLocalOfflineSession(false);
          } catch {
            setUser(null);
          }
        }
      }
      setAuthChecked(true);
    })();
  }, [checkBackendHealth]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setAnnouncement('Internet connectivity restored.');
      void checkBackendHealth();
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
  }, [checkBackendHealth, syncNow]);

  useEffect(() => {
    if (!user || isLocalOfflineSession || !backendReachable) {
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
      }
    });
    return () => {
      unsub();
      wsService.disconnect();
    };
  }, [backendReachable, isLocalOfflineSession, refreshData, syncNow, user]);

  const register = useCallback(async (payload: ExtendedRegisterInput): Promise<{ mode: 'cloud' | 'local' }> => {
    // Always store salted PBKDF2 local account copy in IndexedDB (matches Android offline-first auth)
    const { saltB64, hashB64 } = await hashPasswordPbkdf2(payload.password);
    const localId = `IT-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;

    try {
      const res = await apiClient.register(payload);
      await saveLocalAccount({
        id: res.user.id,
        username: res.user.username,
        full_name: res.user.full_name,
        aadhar: payload.aadhar || '',
        email: payload.email || '',
        mobile_number: payload.mobile_number || '',
        address: payload.address || '',
        birth_date: payload.birth_date || '',
        blood_group: payload.blood_group || 'Unknown',
        gender: payload.gender || '',
        role: payload.role,
        department_id: payload.department_id || null,
        password_salt_b64: saltB64,
        password_hash_b64: hashB64,
        created_at: new Date().toISOString(),
      });
      setUser(res.user);
      setBackendReachable(true);
      setIsLocalOfflineSession(false);
      return { mode: 'cloud' };
    } catch (err) {
      // If backend server is missing (404 static host / network unreachable), use Offline Local Mode cleanly
      if (err instanceof ApiError && (err.isBackendUnavailable || err.status === 0 || err.status === 404)) {
        await saveLocalAccount({
          id: localId,
          username: payload.username,
          full_name: payload.full_name,
          aadhar: payload.aadhar || '',
          email: payload.email || '',
          mobile_number: payload.mobile_number || '',
          address: payload.address || '',
          birth_date: payload.birth_date || '',
          blood_group: payload.blood_group || 'Unknown',
          gender: payload.gender || '',
          role: payload.role,
          department_id: payload.role === 'DEPARTMENT' ? payload.department_id || 'NDRF' : null,
          password_salt_b64: saltB64,
          password_hash_b64: hashB64,
          created_at: new Date().toISOString(),
        });
        setUser({
          id: localId,
          username: payload.username,
          full_name: payload.full_name,
          email: payload.email || null,
          mobile_number: payload.mobile_number || null,
          role: payload.role,
          department_id: payload.role === 'DEPARTMENT' ? payload.department_id || 'NDRF' : null,
          blood_group: payload.blood_group || 'Unknown',
          gender: payload.gender || '',
          address: payload.address || '',
          is_active: true,
          is_admin: false,
          is_online: false,
        });
        setBackendReachable(false);
        setIsLocalOfflineSession(true);
        setAnnouncement('Backend not reachable; account created in Local Offline IndexedDB Mode.');
        return { mode: 'local' };
      }
      throw err;
    }
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<{ mode: 'cloud' | 'local' }> => {
    try {
      const res = await apiClient.login(identifier, password);
      setUser(res.user);
      setBackendReachable(true);
      setIsLocalOfflineSession(false);
      return { mode: 'cloud' };
    } catch (err) {
      if (err instanceof ApiError && (err.isBackendUnavailable || err.status === 0 || err.status === 404)) {
        const localUser = await findAndVerifyLocalAccount(identifier, password);
        if (localUser) {
          setUser(localUser);
          setBackendReachable(false);
          setIsLocalOfflineSession(true);
          setAnnouncement('Signed in via Local Offline IndexedDB Mode.');
          return { mode: 'local' };
        }
        throw new Error(
          'Backend API not reachable at this host (404). Tap "Create Account" to register locally in offline mode, or configure your FastAPI Backend URL.'
        );
      }
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    if (!isLocalOfflineSession) {
      await apiClient.logout();
    }
    wsService.disconnect();
    setUser(null);
    setIsLocalOfflineSession(false);
  }, [isLocalOfflineSession]);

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
        language: params.language || languageCode,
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

      if (!navigator.onLine || isLocalOfflineSession || !backendReachable) {
        await enqueuePendingLocal(pending);
        await refreshPendingCount();
        setAnnouncement('Saved locally in IndexedDB queue (no active backend connection).');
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
      }
    },
    [backendReachable, isLocalOfflineSession, languageCode, refreshPendingCount, user]
  );

  const triggerSos = useCallback(
    async (params: {
      target_department_id?: DepartmentId | null;
      emergency_type: string;
      description: string;
      location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
    }) => {
      if (!user) throw new Error('Login required');
      if (!navigator.onLine || isLocalOfflineSession || !backendReachable) {
        const localAlert: SosAlert = {
          id: crypto.randomUUID(),
          sender_id: user.id,
          sender_name: user.full_name,
          target_department_id: params.target_department_id ?? 'NDRF',
          emergency_type: params.emergency_type,
          description: params.description,
          severity: 'CRITICAL',
          status: 'ACTIVE',
          latitude: params.location?.latitude ?? null,
          longitude: params.location?.longitude ?? null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setAlerts((prev) => {
          const next = [localAlert, ...prev];
          void saveAlertsLocal(next);
          return next;
        });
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
    [backendReachable, isLocalOfflineSession, refreshData, sendHybridMessage, user]
  );

  const updateSosStatus = useCallback(
    async (alertId: string, status: SosAlert['status']) => {
      if (isLocalOfflineSession || !backendReachable) {
        setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status } : a)));
        return;
      }
      const updated = await apiClient.updateSosStatus(alertId, status);
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    },
    [backendReachable, isLocalOfflineSession]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authChecked,
        isOnline,
        backendReachable,
        isLocalOfflineSession,
        backendUrl,
        updateBackendUrl,
        wsConnected,
        theme,
        toggleTheme,
        languageCode,
        setLanguageCode,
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
