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
import { speakBrowserTts, stopBrowserTts } from '../i18n/localization';
import { p2pService } from '../services/p2pTransport';
import { wsService } from '../services/wsClient';
import type {
  AppNotificationItem,
  Department,
  DepartmentId,
  LocationUpdate,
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
  languageConfirmed: boolean;
  confirmLanguageSelection: () => void;
  autoTtsEnabled: boolean;
  toggleAutoTts: () => void;
  isTtsSpeaking: boolean;
  speakText: (text: string, langOverride?: string) => void;
  stopTts: () => void;
  departments: Department[];
  users: User[];
  onlineUserIds: Set<string>;
  messages: Message[];
  alerts: SosAlert[];
  trackedLocations: LocationUpdate[];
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
    target_user_id?: string | null;
    emergency_type: string;
    description: string;
    location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
  }) => Promise<void>;
  updateSosStatus: (alertId: string, status: SosAlert['status']) => Promise<void>;
  silenceSosAlarm: () => Promise<void>;
  sendLocationBeacon: (params: {
    target?: string;
    latitude: number;
    longitude: number;
    accuracy_meters?: number;
    is_emergency?: boolean;
  }) => Promise<void>;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
  updateLocalProfile: (patch: Partial<User>) => void;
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
  const [languageCode, setLanguageCodeState] = useState<string>(() => {
    try {
      return localStorage.getItem('itantra_language') || 'en';
    } catch {
      return 'en';
    }
  });
  const [languageConfirmed, setLanguageConfirmed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('itantra_lang_confirmed') === '1';
    } catch {
      return false;
    }
  });
  const [autoTtsEnabled, setAutoTtsEnabled] = useState(true);
  const [isTtsSpeaking, setIsTtsSpeaking] = useState(false);
  const [departments, setDepartments] = useState<Department[]>(DEFAULT_DEPARTMENTS);
  const [users, setUsers] = useState<User[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [messages, setMessages] = useState<Message[]>([]);
  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [trackedLocations, setTrackedLocations] = useState<LocationUpdate[]>([]);
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  const setLanguageCode = useCallback((code: string) => {
    setLanguageCodeState(code);
    try {
      localStorage.setItem('itantra_language', code);
    } catch {
      // ignore storage failure
    }
  }, []);

  const confirmLanguageSelection = useCallback(() => {
    setLanguageConfirmed(true);
    try {
      sessionStorage.setItem('itantra_lang_confirmed', '1');
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleAutoTts = useCallback(() => {
    setAutoTtsEnabled((prev) => !prev);
  }, []);

  const speakText = useCallback(
    (text: string, langOverride?: string) => {
      speakBrowserTts(text, langOverride || languageCode, {
        onStart: () => setIsTtsSpeaking(true),
        onEnd: () => setIsTtsSpeaking(false),
        onError: () => setIsTtsSpeaking(false),
      });
    },
    [languageCode]
  );

  const stopTts = useCallback(() => {
    stopBrowserTts();
    setIsTtsSpeaking(false);
  }, []);

  const pushNotification = useCallback((item: Omit<AppNotificationItem, 'id' | 'created_at' | 'is_read'>) => {
    const newItem: AppNotificationItem = {
      ...item,
      id: crypto.randomUUID(),
      is_read: false,
      created_at: new Date().toISOString(),
    };
    setNotifications((prev) => [newItem, ...prev].slice(0, 60));
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const updateLocalProfile = useCallback((patch: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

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
      setMessages((prev) => {
        const seen = new Set(pullData.messages.map((m) => m.idempotency_key));
        const keptLocal = prev.filter((m) => !seen.has(m.idempotency_key));
        const merged = [...pullData.messages, ...keptLocal];
        void saveMessagesLocal(merged);
        return merged;
      });
      setAlerts((prev) => {
        const seen = new Set(pullData.alerts.map((a) => a.id));
        const keptLocal = prev.filter((a) => !seen.has(a.id));
        const merged = [...pullData.alerts, ...keptLocal];
        void saveAlertsLocal(merged);
        return merged;
      });
      setNotifications(notifs);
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
    const pollTimer = window.setInterval(() => {
      if (!wsConnected && navigator.onLine) {
        void refreshData();
      }
    }, 5000);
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
          pushNotification({
            user_id: user.id,
            category: incoming.priority === 'SOS' ? 'SOS' : 'CHAT',
            title: `${incoming.sender_name || incoming.sender_id}`,
            body: incoming.content,
            reference_id: incoming.id,
          });
          if (autoTtsEnabled) {
            speakText(incoming.content, incoming.language || languageCode);
          }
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
          pushNotification({
            user_id: user.id,
            category: 'SOS',
            title: `SOS • ${alertObj.target_department_id || 'EMERGENCY'}`,
            body: alertObj.description,
            reference_id: alertObj.id,
          });
        }
      } else if (name === 'location.updated' && evt.location) {
        const loc = evt.location as LocationUpdate;
        setTrackedLocations((prev) => [loc, ...prev.filter((l) => l.user_id !== loc.user_id)]);
      }
    });
    return () => {
      window.clearInterval(pollTimer);
      unsub();
      wsService.disconnect();
    };
  }, [autoTtsEnabled, backendReachable, isLocalOfflineSession, languageCode, pushNotification, refreshData, speakText, syncNow, user, wsConnected]);

  useEffect(() => {
    if (!user) return;
    return p2pService.subscribePackets((pkt, source) => {
      if (pkt.sender_id === user.id) return;
      const incomingMsg: Message = {
        id: pkt.idempotency_key,
        idempotency_key: pkt.idempotency_key,
        sender_id: pkt.sender_id,
        sender_name: `${pkt.sender_name} [${source === 'BLUETOOTH' ? 'BLE' : 'Wi-Fi P2P'}]`,
        department_id: (pkt.department_id as DepartmentId | null) ?? null,
        message_type: pkt.priority === 'SOS' ? 'SOS' : 'DATA',
        content: pkt.content,
        priority: pkt.priority,
        language: pkt.language,
        sequence_number: 0,
        protocol_version: '1.0',
        latitude: pkt.latitude ?? null,
        longitude: pkt.longitude ?? null,
        status: 'DELIVERED',
        client_timestamp: pkt.timestamp,
        server_accepted_at: pkt.timestamp,
        local_only: true,
      };
      setMessages((prev) => {
        if (prev.some((m) => m.idempotency_key === incomingMsg.idempotency_key)) return prev;
        const next = [...prev, incomingMsg];
        void saveMessagesLocal(next);
        return next;
      });
      if (pkt.priority === 'SOS') {
        const p2pAlert: SosAlert = {
          id: pkt.idempotency_key,
          sender_id: pkt.sender_id,
          sender_name: pkt.sender_name,
          target_department_id: (pkt.department_id as DepartmentId | null) ?? null,
          emergency_type: 'SOS_P2P',
          description: pkt.content,
          severity: 'CRITICAL',
          status: 'ACTIVE',
          latitude: pkt.latitude ?? null,
          longitude: pkt.longitude ?? null,
          created_at: pkt.timestamp,
          updated_at: pkt.timestamp,
        };
        setAlerts((prev) => [p2pAlert, ...prev.filter((a) => a.id !== p2pAlert.id)]);
      }
      pushNotification({
        user_id: user.id,
        category: pkt.priority === 'SOS' ? 'SOS' : 'CHAT',
        title: `${pkt.sender_name} (${source})`,
        body: pkt.content,
        reference_id: pkt.idempotency_key,
      });
      if (autoTtsEnabled) {
        speakText(pkt.content, pkt.language || languageCode);
      }
    });
  }, [autoTtsEnabled, languageCode, pushNotification, speakText, user]);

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

      // Also transmit immediately over any open local Bluetooth BLE / Wi-Fi WebRTC P2P channel
      void p2pService.sendPacket({
        type: pending.priority === 'SOS' ? 'SOS' : 'MESSAGE',
        idempotency_key: idem,
        sender_id: user.id,
        sender_name: user.full_name,
        department_id: pending.department_id,
        content: pending.content,
        priority: pending.priority,
        language: pending.language,
        timestamp: nowIso,
        latitude: pending.latitude,
        longitude: pending.longitude,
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
      target_user_id?: string | null;
      emergency_type: string;
      description: string;
      location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
    }) => {
      if (!user) throw new Error('Login required');

      const recordLocalSos = async () => {
        const localAlert: SosAlert = {
          id: crypto.randomUUID(),
          sender_id: user.id,
          sender_name: user.full_name,
          target_department_id: params.target_department_id ?? null,
          target_user_id: params.target_user_id ?? null,
          emergency_type: params.emergency_type,
          description: params.description,
          severity: 'CRITICAL',
          status: 'ACTIVE',
          latitude: params.location?.latitude ?? null,
          longitude: params.location?.longitude ?? null,
          accuracy_meters: params.location?.accuracy_meters ?? null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setAlerts((prev) => {
          const next = [localAlert, ...prev];
          void saveAlertsLocal(next);
          return next;
        });
        pushNotification({
          user_id: user.id,
          category: 'SOS',
          title: `SOS • ${params.target_department_id || params.target_user_id || 'EMERGENCY'}`,
          body: params.description,
          reference_id: localAlert.id,
        });
        await sendHybridMessage({
          content: `[${params.emergency_type}] ${params.description}`,
          receiver_id: params.target_user_id ?? null,
          department_id: params.target_department_id ?? null,
          priority: 'SOS',
          location: params.location,
        });
      };

      if (!navigator.onLine || isLocalOfflineSession || !backendReachable) {
        await recordLocalSos();
        return;
      }

      try {
        const created = await apiClient.createSos({
          target_department_id: params.target_department_id ?? null,
          target_user_id: params.target_user_id ?? null,
          emergency_type: params.emergency_type,
          description: params.description,
          location: params.location,
          severity: 'CRITICAL',
        });
        setAlerts((prev) => {
          const next = [created, ...prev.filter((a) => a.id !== created.id)];
          void saveAlertsLocal(next);
          return next;
        });
        void refreshData();
      } catch {
        // Fallback so SOS is never lost if backend session expires or network drops
        await recordLocalSos();
      }
    },
    [backendReachable, isLocalOfflineSession, pushNotification, refreshData, sendHybridMessage, user]
  );

  const updateSosStatus = useCallback(
    async (alertId: string, status: SosAlert['status']) => {
      setAlerts((prev) => {
        const next = prev.map((a) => (a.id === alertId ? { ...a, status } : a));
        void saveAlertsLocal(next);
        return next;
      });
      if (isLocalOfflineSession || !backendReachable) return;
      try {
        const updated = await apiClient.updateSosStatus(alertId, status);
        setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      } catch {
        // retain local status update cleanly
      }
    },
    [backendReachable, isLocalOfflineSession]
  );

  const silenceSosAlarm = useCallback(async () => {
    stopTts();
    const mineActive = alerts.filter((a) => a.status === 'ACTIVE');
    for (const a of mineActive) {
      try {
        await updateSosStatus(a.id, 'CANCELLED');
      } catch {
        // best-effort cancel
      }
    }
    setAlerts((prev) => {
      const next = prev.map((a) => (a.status === 'ACTIVE' ? { ...a, status: 'CANCELLED' as const } : a));
      void saveAlertsLocal(next);
      return next;
    });
  }, [alerts, stopTts, updateSosStatus]);

  const sendLocationBeacon = useCallback(
    async (params: {
      target?: string;
      latitude: number;
      longitude: number;
      accuracy_meters?: number;
      is_emergency?: boolean;
    }) => {
      if (!user) return;
      const update: LocationUpdate = {
        id: crypto.randomUUID(),
        user_id: user.id,
        latitude: params.latitude,
        longitude: params.longitude,
        accuracy_meters: params.accuracy_meters ?? null,
        is_emergency: Boolean(params.is_emergency),
        shared_with_user_id: params.target && params.target !== 'GLOBAL' && params.target !== 'ALL' ? params.target : null,
        recorded_at: new Date().toISOString(),
      };
      setTrackedLocations((prev) => [update, ...prev.filter((l) => l.user_id !== user.id)]);
      if (!navigator.onLine || isLocalOfflineSession || !backendReachable) {
        return;
      }
      try {
        await apiClient.shareLocation({
          latitude: params.latitude,
          longitude: params.longitude,
          accuracy_meters: params.accuracy_meters,
          is_emergency: Boolean(params.is_emergency),
          shared_with_user_id: update.shared_with_user_id || undefined,
        });
      } catch {
        // retain local beacon state
      }
    },
    [backendReachable, isLocalOfflineSession, user]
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
        languageConfirmed,
        confirmLanguageSelection,
        autoTtsEnabled,
        toggleAutoTts,
        isTtsSpeaking,
        speakText,
        stopTts,
        departments,
        users,
        onlineUserIds,
        messages,
        alerts,
        trackedLocations,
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
        silenceSosAlarm,
        sendLocationBeacon,
        dismissNotification,
        clearNotifications,
        updateLocalProfile,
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
