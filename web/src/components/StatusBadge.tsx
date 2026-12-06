import React from 'react';
import type { DeliveryStatus, Priority } from '../types';

export const DeliveryBadge: React.FC<{ status: DeliveryStatus }> = ({ status }) => {
  const cls =
    status === 'DELIVERED' || status === 'READ'
      ? 'badge-ok'
      : status === 'FAILED'
      ? 'badge-danger'
      : status === 'ACCEPTED' || status === 'SENT'
      ? 'badge-info'
      : 'badge-warn';

  const label =
    status === 'ACCEPTED'
      ? 'Server Accepted'
      : status === 'DELIVERED'
      ? 'Delivered to Device'
      : status === 'READ'
      ? 'Read by Recipient'
      : status === 'PENDING'
      ? 'Pending Sync'
      : status;

  return <span className={`badge ${cls}`}>{label}</span>;
};

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  const cls = priority === 'SOS' ? 'badge-danger' : priority === 'URGENT' ? 'badge-warn' : 'badge-info';
  return <span className={`badge ${cls}`}>{priority}</span>;
};
