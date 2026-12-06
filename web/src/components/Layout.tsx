import React from 'react';
import {
  AlertTriangle,
  Bell,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  MessagesSquare,
  Moon,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    isOnline,
    backendReachable,
    isLocalOfflineSession,
    wsConnected,
    pendingCount,
    theme,
    toggleTheme,
    syncNow,
    logout,
    announcement,
  } = useApp();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <aside className="sidebar" aria-label="Primary Navigation">
        <div className="brand">
          <ShieldAlert size={24} aria-hidden="true" />
          <span>i-Tantra Hybrid</span>
        </div>

        <nav className="nav-list">
          <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <LayoutDashboard size={18} aria-hidden="true" />
            <span>User Dashboard</span>
          </NavLink>
          {user?.role === 'DEPARTMENT' && (
            <NavLink to="/department" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Shield size={18} aria-hidden="true" />
              <span>Department Desk</span>
            </NavLink>
          )}
          <NavLink to="/messages" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <MessageSquare size={18} aria-hidden="true" />
            <span>Messages</span>
          </NavLink>
          <NavLink to="/conversations" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <MessagesSquare size={18} aria-hidden="true" />
            <span>Conversations</span>
          </NavLink>
          <NavLink to="/sos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <AlertTriangle size={18} aria-hidden="true" />
            <span>Emergency SOS</span>
          </NavLink>
          <NavLink to="/location" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <MapPin size={18} aria-hidden="true" />
            <span>Location</span>
          </NavLink>
          <NavLink to="/notifications" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Bell size={18} aria-hidden="true" />
            <span>Notifications</span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Settings size={18} aria-hidden="true" />
            <span>Profile &amp; Settings</span>
          </NavLink>
          <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Shield size={18} aria-hidden="true" />
            <span>Admin Overview</span>
          </NavLink>
        </nav>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" onClick={toggleTheme} aria-label="Toggle light or dark theme">
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <strong>{user?.full_name}</strong>{' '}
            <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              ({user?.role}
              {user?.department_id ? ` • ${user.department_id}` : ''})
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <span className={`badge ${isOnline && backendReachable && !isLocalOfflineSession ? 'badge-ok' : 'badge-warn'}`}>
              {isOnline && backendReachable && !isLocalOfflineSession ? (
                <Wifi size={14} aria-hidden="true" />
              ) : (
                <WifiOff size={14} aria-hidden="true" />
              )}
              {isLocalOfflineSession || !backendReachable
                ? 'Local Offline Mode'
                : isOnline
                ? 'Backend Online'
                : 'Offline Mode'}
            </span>
            <span className={`badge ${wsConnected ? 'badge-ok' : 'badge-info'}`}>
              {wsConnected ? 'WS Live' : isLocalOfflineSession ? 'Local IndexedDB' : 'WS Reconnecting'}
            </span>
            {pendingCount > 0 && (
              <button type="button" className="btn btn-secondary" onClick={() => void syncNow()}>
                <RefreshCw size={14} aria-hidden="true" />
                <span>Sync ({pendingCount})</span>
              </button>
            )}
          </div>
        </header>

        <div className="sr-only" aria-live="polite" role="status">
          {announcement}
        </div>

        <main id="main-content" className="content">
          {children}
        </main>
      </div>
    </div>
  );
};
