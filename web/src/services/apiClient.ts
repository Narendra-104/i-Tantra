import type {
  AppNotificationItem,
  Conversation,
  Department,
  LocationUpdate,
  Message,
  PendingOutboundMessage,
  SosAlert,
  User,
} from '../types';

const ENV_API_BASE =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '/api/v1';

let customBackendUrl: string | null = null;

export function getApiBaseUrl(): string {
  if (customBackendUrl) return customBackendUrl;
  try {
    const saved = sessionStorage.getItem('itantra_backend_url');
    if (saved) {
      customBackendUrl = saved;
      return saved;
    }
  } catch {
    // ignore in non-browser
  }
  return ENV_API_BASE;
}

export function setApiBaseUrl(url: string): void {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) {
    customBackendUrl = null;
    try {
      sessionStorage.removeItem('itantra_backend_url');
    } catch {
      // ignore
    }
    return;
  }
  if (!clean.startsWith('/')) {
    let parsed: URL;
    try {
      parsed = new URL(clean);
    } catch {
      throw new Error('Invalid backend URL format');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Backend URL must use http:// or https://');
    }
  }
  const normalized = clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
  customBackendUrl = normalized;
  try {
    sessionStorage.setItem('itantra_backend_url', normalized);
  } catch {
    // ignore
  }
}

// In-memory short-lived token fallback for cross-origin/non-cookie dev; HttpOnly cookie is primary.
let memoryAccessToken: string | null = null;

export function setMemoryAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function getMemoryAccessToken(): string | null {
  return memoryAccessToken;
}

export class ApiError extends Error {
  status: number;
  isBackendUnavailable: boolean;

  constructor(message: string, status: number, isBackendUnavailable = false) {
    super(message);
    this.status = status;
    this.isBackendUnavailable = isBackendUnavailable;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (memoryAccessToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${memoryAccessToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError('Backend server unreachable', 0, true);
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    let isJson = false;
    try {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const errBody = await res.json();
        detail = errBody.detail || detail;
        isJson = true;
      }
    } catch {
      // ignore non-JSON 404/502 HTML responses (e.g. static Vercel host without backend)
    }
    // A 404 on /auth/* or /health with non-JSON body means no FastAPI backend is mounted at API_BASE
    const backendMissing = res.status === 404 && !isJson;
    throw new ApiError(detail, res.status, backendMissing);
  }
  return (await res.json()) as T;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export const apiClient = {
  health: () => request<{ status: string; online_ws_users: number; ai_provider: string }>('/health'),

  register: async (payload: {
    username: string;
    full_name: string;
    password: string;
    email?: string;
    mobile_number?: string;
    role: 'USER' | 'DEPARTMENT';
    department_id?: string | null;
    blood_group?: string;
    gender?: string;
    address?: string;
  }) => {
    const data = await request<AuthTokenResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...payload, platform: 'WEB', device_name: 'i-Tantra Web Client' }),
    });
    setMemoryAccessToken(data.access_token);
    return data;
  },

  login: async (identifier: string, password: string) => {
    const data = await request<AuthTokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, platform: 'WEB', device_name: 'i-Tantra Web Client' }),
    });
    setMemoryAccessToken(data.access_token);
    return data;
  },

  refresh: async () => {
    const data = await request<AuthTokenResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setMemoryAccessToken(data.access_token);
    return data;
  },

  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    } finally {
      setMemoryAccessToken(null);
    }
  },

  me: () => request<User>('/auth/me'),
  listUsers: (q = '') => request<User[]>(`/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  updateUser: (userId: string, body: Partial<User>) =>
    request<User>(`/users/${userId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  listDepartments: () => request<Department[]>('/departments'),
  listConversations: () => request<Conversation[]>('/conversations'),
  createConversation: (payload: {
    conversation_type: 'DIRECT' | 'DEPARTMENT' | 'GLOBAL';
    title?: string;
    department_id?: string;
    participant_ids?: string[];
  }) => request<Conversation>('/conversations', { method: 'POST', body: JSON.stringify(payload) }),

  listMessages: (params?: { conversation_id?: string; department_id?: string; peer_user_id?: string }) => {
    const sp = new URLSearchParams();
    if (params?.conversation_id) sp.set('conversation_id', params.conversation_id);
    if (params?.department_id) sp.set('department_id', params.department_id);
    if (params?.peer_user_id) sp.set('peer_user_id', params.peer_user_id);
    const qs = sp.toString();
    return request<Message[]>(`/messages${qs ? `?${qs}` : ''}`);
  },

  sendMessage: (payload: PendingOutboundMessage) =>
    request<Message>('/messages', { method: 'POST', body: JSON.stringify(payload) }),

  ackMessage: (messageId: string) =>
    request<{ message_id: string; status: string }>(`/messages/${messageId}/ack`, {
      method: 'POST',
      body: JSON.stringify({ status: 'DELIVERED' }),
    }),

  readMessage: (messageId: string) =>
    request<{ message_id: string; status: string }>(`/messages/${messageId}/read`, {
      method: 'POST',
      body: JSON.stringify({ status: 'READ' }),
    }),

  listSos: () => request<SosAlert[]>('/sos'),
  createSos: (payload: {
    target_department_id?: string | null;
    target_user_id?: string | null;
    emergency_type: string;
    description: string;
    severity: 'HIGH' | 'CRITICAL';
    language?: string;
    location?: { latitude: number; longitude: number; accuracy_meters?: number } | null;
  }) => request<SosAlert>('/sos', { method: 'POST', body: JSON.stringify(payload) }),

  updateSosStatus: (alertId: string, status: SosAlert['status']) =>
    request<SosAlert>(`/sos/${alertId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  shareLocation: (payload: {
    latitude: number;
    longitude: number;
    accuracy_meters?: number;
    is_emergency: boolean;
    shared_with_department_id?: string | null;
    shared_with_user_id?: string | null;
  }) => request<LocationUpdate>('/location', { method: 'POST', body: JSON.stringify(payload) }),

  getUserLocation: (userId: string) => request<LocationUpdate[]>(`/location/${userId}`),

  syncPush: (messages: PendingOutboundMessage[]) =>
    request<{ accepted: Array<{ idempotency_key: string; message_id: string; status: string; duplicate: boolean }> }>(
      '/sync/push',
      { method: 'POST', body: JSON.stringify({ messages }) }
    ),

  syncPull: () => request<{ messages: Message[]; alerts: SosAlert[]; server_time: string }>('/sync/pull'),

  listNotifications: () => request<AppNotificationItem[]>('/notifications'),
  markNotificationRead: (id: string) => request(`/notifications/${id}/read`, { method: 'POST' }),
};
