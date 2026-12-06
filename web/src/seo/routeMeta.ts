export interface RouteSeoMeta {
  path: string;
  title: string;
  description: string;
  indexable: boolean;
}

export const PUBLIC_ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/language': {
    path: '/language',
    title: 'Select Language — i-Tantra Hybrid Emergency Communication',
    description:
      'Choose from 11 Indian and English voice/UI languages to launch i-Tantra Hybrid offline Bluetooth, Wi-Fi Direct, LAN mesh, and WebSocket emergency alerts.',
    indexable: true,
  },
  '/overview': {
    path: '/overview',
    title: 'Platform Overview — i-Tantra Hybrid Mesh & SOS System',
    description:
      'Explore i-Tantra Hybrid Ecosystem architecture: offline Android Bluetooth/Wi-Fi Direct mesh, real-time WebSocket sync, GPS radar, and 6-department SOS coordination.',
    indexable: true,
  },
  '/login': {
    path: '/login',
    title: 'Responder Sign In — i-Tantra Hybrid Ecosystem',
    description:
      'Sign in to i-Tantra Hybrid Ecosystem using cloud FastAPI authentication or offline IndexedDB emergency mode for cross-device SOS and responder dispatch.',
    indexable: true,
  },
  '/register': {
    path: '/register',
    title: 'Create Account — i-Tantra Hybrid Emergency Network',
    description:
      'Register a citizen or department responder account (NDRF, Medical, Fire, Police, Railway, Civil Defence) with offline fallback on i-Tantra Hybrid Ecosystem.',
    indexable: true,
  },
};

export const PRIVATE_ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/dashboard': {
    path: '/dashboard',
    title: 'Voice Radio Dispatch | i-Tantra Hybrid Responder',
    description: 'Authenticated voice-to-text emergency dispatch console for i-Tantra responders.',
    indexable: false,
  },
  '/audio': {
    path: '/audio',
    title: 'Audio Dispatch | i-Tantra Hybrid Responder',
    description: 'Authenticated live speech-to-text and TTS emergency broadcast panel.',
    indexable: false,
  },
  '/dial': {
    path: '/dial',
    title: 'Voice Call & Live Captions | i-Tantra Hybrid Responder',
    description: 'Authenticated peer-to-peer WebRTC voice call and multilingual live caption console.',
    indexable: false,
  },
  '/sos': {
    path: '/sos',
    title: 'Emergency SOS Alert Dispatch | i-Tantra Hybrid',
    description: 'Authenticated one-tap SOS broadcast with GPS location and department routing.',
    indexable: false,
  },
  '/location': {
    path: '/location',
    title: 'Live GPS Radar & Location Sharing | i-Tantra Hybrid',
    description: 'Authenticated emergency proximity radar and authorized GPS location beacon.',
    indexable: false,
  },
  '/messages': {
    path: '/messages',
    title: 'Encrypted Chats & Delivery Receipts | i-Tantra Hybrid',
    description: 'Authenticated responder messaging with server acceptance, delivery, and read receipts.',
    indexable: false,
  },
  '/conversations': {
    path: '/conversations',
    title: 'Active Conversations | i-Tantra Hybrid',
    description: 'Authenticated responder conversation threads and department channels.',
    indexable: false,
  },
  '/department': {
    path: '/department',
    title: 'Department Emergency Inbox | i-Tantra Hybrid',
    description: 'Department-isolated SOS queue and dispatch inbox for NDRF, Medical, Fire, Police, Railway, and Civil Defence.',
    indexable: false,
  },
  '/notifications': {
    path: '/notifications',
    title: 'Emergency Notifications | i-Tantra Hybrid',
    description: 'Authenticated SOS alert and responder notification history.',
    indexable: false,
  },
  '/settings': {
    path: '/settings',
    title: 'Link & Network Settings | i-Tantra Hybrid',
    description: 'Configure Bluetooth BLE, Bluetooth COM Serial, Wi-Fi Direct P2P, and Direct Network Connection.',
    indexable: false,
  },
  '/tts': {
    path: '/tts',
    title: 'Multilingual TTS Studio | i-Tantra Hybrid',
    description: 'Authenticated Text-to-Speech synthesis studio across 11 languages.',
    indexable: false,
  },
  '/manage-languages': {
    path: '/manage-languages',
    title: 'Manage Language Packs | i-Tantra Hybrid',
    description: 'Manage offline speech and UI language packs across 11 supported languages.',
    indexable: false,
  },
  '/admin': {
    path: '/admin',
    title: 'Administration Console | i-Tantra Hybrid',
    description: 'Authenticated administrative responder and department oversight console.',
    indexable: false,
  },
};

export function resolveRouteSeo(pathname: string): RouteSeoMeta {
  if (pathname === '/' || pathname === '') {
    return PUBLIC_ROUTE_SEO['/language'];
  }
  return (
    PUBLIC_ROUTE_SEO[pathname] ||
    PRIVATE_ROUTE_SEO[pathname] || {
      path: pathname,
      title: 'i-Tantra Hybrid Ecosystem — Emergency Communication Platform',
      description:
        'Unified offline mesh and real-time internet emergency communication platform for Android and Web.',
      indexable: true,
    }
  );
}
