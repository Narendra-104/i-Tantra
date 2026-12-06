export type UserRole = 'USER' | 'DEPARTMENT';
export type DepartmentId = 'NDRF' | 'MEDICAL' | 'FIRE' | 'POLICE' | 'RAILWAY' | 'CIVIL';
export type Priority = 'NORMAL' | 'URGENT' | 'SOS';
export type DeliveryStatus = 'PENDING' | 'SENDING' | 'ACCEPTED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';

export interface User {
  id: string;
  username: string;
  full_name: string;
  email?: string | null;
  mobile_number?: string | null;
  role: UserRole;
  department_id?: DepartmentId | null;
  blood_group: string;
  gender: string;
  address: string;
  is_active: boolean;
  is_admin: boolean;
  is_online: boolean;
  last_seen_at?: string | null;
}

export interface Department {
  id: DepartmentId;
  display_name: string;
  description: string;
}

export interface Message {
  id: string;
  legacy_msg_id?: number | null;
  idempotency_key: string;
  conversation_id?: string | null;
  sender_id: string;
  sender_name?: string | null;
  receiver_id?: string | null;
  department_id?: DepartmentId | null;
  message_type: string;
  content: string;
  priority: Priority;
  language: string;
  sequence_number: number;
  protocol_version: string;
  latitude?: number | null;
  longitude?: number | null;
  accuracy_meters?: number | null;
  status: DeliveryStatus;
  client_timestamp: string;
  server_accepted_at: string;
  delivered_count?: number;
  read_count?: number;
  local_only?: boolean;
}

export interface PendingOutboundMessage {
  idempotency_key: string;
  receiver_id?: string | null;
  department_id?: DepartmentId | null;
  conversation_id?: string | null;
  message_type: string;
  content: string;
  priority: Priority;
  language: string;
  client_timestamp: string;
  latitude?: number | null;
  longitude?: number | null;
  accuracy_meters?: number | null;
}

export interface Conversation {
  id: string;
  conversation_key: string;
  conversation_type: string;
  title?: string | null;
  department_id?: DepartmentId | null;
  created_at: string;
  updated_at: string;
}

export interface SosAlert {
  id: string;
  message_id?: string | null;
  sender_id: string;
  sender_name?: string | null;
  target_department_id?: DepartmentId | null;
  target_user_id?: string | null;
  emergency_type: string;
  description: string;
  severity: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'DISPATCHED' | 'RESOLVED' | 'CANCELLED';
  latitude?: number | null;
  longitude?: number | null;
  accuracy_meters?: number | null;
  created_at: string;
  updated_at: string;
}

export interface LocationUpdate {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  accuracy_meters?: number | null;
  is_emergency: boolean;
  shared_with_department_id?: DepartmentId | null;
  shared_with_user_id?: string | null;
  recorded_at: string;
}

export interface AppNotificationItem {
  id: string;
  user_id: string;
  category: string;
  title: string;
  body: string;
  reference_id?: string | null;
  is_read: boolean;
  created_at: string;
}
