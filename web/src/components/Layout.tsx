import React, { useEffect, useState } from 'react';
import {
  BellOff,
  LogOut,
  MapPin,
  MessageSquare,
  Mic,
  Moon,
  Phone,
  ShieldAlert,
  Sun,
  UserCircle,
  Volume2,
  X,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { getStrings } from '../i18n/localization';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    theme,
    toggleTheme,
    alerts,
    messages,
    notifications,
    dismissNotification,
    clearNotifications,
    updateLocalProfile,
    languageCode,
    logout,
    announcement,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const strings = getStrings(languageCode);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMyProfile, setShowMyProfile] = useState(false);
  const [showSosHistory, setShowSosHistory] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showTopQuestions, setShowTopQuestions] = useState(false);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState(user?.full_name || '');
  const [editMobile, setEditMobile] = useState(user?.mobile_number || '');
  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [editBloodGroup, setEditBloodGroup] = useState(user?.blood_group || 'Unknown');
  const [editGender, setEditGender] = useState(user?.gender || '');
  const [editAddress, setEditAddress] = useState(user?.address || '');

  useEffect(() => {
    if (!showProfileMenu && !showMyProfile && !showSosHistory && !showNotifications && !showTopQuestions) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfileMenu(false);
        setShowMyProfile(false);
        setShowSosHistory(false);
        setShowNotifications(false);
        setShowTopQuestions(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showProfileMenu, showMyProfile, showSosHistory, showNotifications, showTopQuestions]);

  const sosHistoryItems = [
    ...alerts.map((a) => ({
      id: a.id,
      text: `[${a.status}] ${a.emergency_type}: ${a.description}`,
      time: a.created_at,
    })),
    ...messages
      .filter((m) => m.priority === 'SOS')
      .map((m) => ({
        id: m.idempotency_key,
        text: m.content,
        time: m.client_timestamp,
      })),
  ];

  const handleOpenMyProfile = () => {
    setEditName(user?.full_name || '');
    setEditMobile(user?.mobile_number || '');
    setEditEmail(user?.email || '');
    setEditBloodGroup(user?.blood_group || 'Unknown');
    setEditGender(user?.gender || '');
    setEditAddress(user?.address || '');
    setIsEditingProfile(false);
    setShowProfileMenu(false);
    setShowMyProfile(true);
  };

  const handleSaveProfile = () => {
    updateLocalProfile({
      full_name: editName.trim() || user?.full_name,
      mobile_number: editMobile.trim() || null,
      email: editEmail.trim() || null,
      blood_group: editBloodGroup.trim() || 'Unknown',
      gender: editGender.trim(),
      address: editAddress.trim(),
    });
    setIsEditingProfile(false);
  };

  const handleLogout = async () => {
    setShowProfileMenu(false);
    await logout();
    navigate('/login');
  };

  const isAudioRoute = location.pathname === '/dashboard' || location.pathname === '/audio';
  const isChatsRoute = location.pathname === '/messages' || location.pathname === '/conversations';

  return (
    <div className="itantra-scaffold">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {/* Android MainAppScaffold TopAppBar */}
      <header className="itantra-topbar">
        <span
          style={{
            fontSize: '1.2rem',
            fontWeight: 700,
            color: 'var(--accent)',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
          }}
        >
          {strings.appTitle}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          {/* TTS Quick Action Button (matches Android TopAppBar) */}
          <button
            type="button"
            onClick={() => navigate('/tts')}
            aria-label={strings.ttsMenu}
            title={strings.ttsMenu}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--accent)',
              cursor: 'pointer',
              padding: 6,
              display: 'inline-flex',
              alignItems: 'center',
              position: 'relative',
            }}
          >
            <Volume2 size={21} aria-hidden="true" />
          </button>

          {/* UI Light / Dark Mode Symbol Toggle beside Profile */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'light'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--accent)',
              cursor: 'pointer',
              padding: 6,
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </button>

          {/* Profile Account Dropdown Menu (matches Android MainAppScaffold) */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setShowProfileMenu((v) => !v)}
              aria-label="Profile"
              aria-haspopup="menu"
              aria-expanded={showProfileMenu}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                padding: 6,
                display: 'inline-flex',
                alignItems: 'center',
                position: 'relative',
              }}
            >
              <UserCircle size={23} aria-hidden="true" />
              {notifications.length > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 2,
                    minWidth: 15,
                    height: 15,
                    borderRadius: 999,
                    backgroundColor: '#00E676',
                    color: '#0F1115',
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 3px',
                  }}
                >
                  {notifications.length}
                </span>
              )}
            </button>

            {showProfileMenu && (
              <div
                role="menu"
                aria-label="Account Menu"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  marginTop: 6,
                  width: 240,
                  backgroundColor: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  boxShadow: '0 14px 36px rgba(0,0,0,0.6)',
                  padding: '0.35rem',
                  zIndex: 100,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <button type="button" role="menuitem" className="itantra-menu-item" onClick={handleOpenMyProfile}>
                  <span>{strings.myProfileMenu}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    setShowSosHistory(true);
                  }}
                >
                  <span>{strings.sosHistoryMenu}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    setShowNotifications(true);
                  }}
                >
                  <span>{strings.notificationsMenu}</span>
                  {notifications.length > 0 && (
                    <span
                      style={{
                        backgroundColor: '#00E676',
                        color: '#000',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        borderRadius: 10,
                        padding: '1px 6px',
                      }}
                    >
                      {notifications.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    setShowTopQuestions(true);
                  }}
                >
                  <span>{strings.topQuestionsMenu}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/tts');
                  }}
                >
                  <span>{strings.ttsMenu}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/department');
                  }}
                >
                  <span>{strings.departmentInboxMenu}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/settings');
                  }}
                >
                  <span>{strings.linkSettingsMenu}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/manage-languages');
                  }}
                >
                  <span>{strings.manageLanguagesMenu}</span>
                </button>
                <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />
                <button
                  type="button"
                  role="menuitem"
                  className="itantra-menu-item"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => void handleLogout()}
                >
                  <span>{strings.signOutMenu}</span>
                  <LogOut size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      {/* Scrollable Screen Body */}
      <main id="main-content" className="itantra-main">
        {children}
      </main>

      {/* Android 5-Tab Bottom Navigation Bar */}
      <nav className="itantra-bottom-nav" aria-label="Primary Navigation">
        <NavLink
          to="/dashboard"
          className={`itantra-bottom-tab ${isAudioRoute ? 'active' : ''}`}
        >
          <Mic size={20} aria-hidden="true" />
          <span>{strings.tabRadio}</span>
        </NavLink>
        <NavLink
          to="/dial"
          className={({ isActive }) => `itantra-bottom-tab ${isActive ? 'active' : ''}`}
        >
          <Phone size={20} aria-hidden="true" />
          <span>{strings.tabDial}</span>
        </NavLink>
        <NavLink
          to="/sos"
          className={({ isActive }) => `itantra-bottom-tab sos-tab ${isActive ? 'active' : ''}`}
        >
          <ShieldAlert size={20} aria-hidden="true" />
          <span>{strings.tabSos}</span>
        </NavLink>
        <NavLink
          to="/location"
          className={({ isActive }) => `itantra-bottom-tab ${isActive ? 'active' : ''}`}
        >
          <MapPin size={20} aria-hidden="true" />
          <span>{strings.tabTrackMe}</span>
        </NavLink>
        <NavLink
          to="/messages"
          className={`itantra-bottom-tab ${isChatsRoute ? 'active' : ''}`}
        >
          <MessageSquare size={20} aria-hidden="true" />
          <span>{strings.tabChats}</span>
        </NavLink>
      </nav>

      {/* My Profile Dialog (matches Android MyProfileDialog) */}
      {showMyProfile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-dialog-title"
          className="itantra-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMyProfile(false);
          }}
        >
          <div className="itantra-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 id="profile-dialog-title" style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text)' }}>
                {strings.myProfileMenu}
              </h2>
              <button
                type="button"
                onClick={() => setIsEditingProfile((e) => !e)}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '4px 10px',
                  color: 'var(--accent)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {isEditingProfile ? 'View Mode' : 'Edit Profile'}
              </button>
            </div>

            {!isEditingProfile ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.86rem' }}>
                <div className="profile-row"><span>Full Name</span><strong style={{ color: 'var(--accent)' }}>{user?.full_name || '—'}</strong></div>
                <div className="profile-row"><span>User / Callsign ID</span><strong>{user?.username || '—'}</strong></div>
                <div className="profile-row"><span>Role</span><strong>{user?.role || '—'}</strong></div>
                {user?.department_id && <div className="profile-row"><span>Department</span><strong style={{ color: 'var(--accent)' }}>{user.department_id}</strong></div>}
                <div className="profile-row"><span>Mobile</span><strong>{user?.mobile_number || '—'}</strong></div>
                <div className="profile-row"><span>Email</span><strong>{user?.email || '—'}</strong></div>
                <div className="profile-row"><span>Blood Group</span><strong>{user?.blood_group || 'Unknown'}</strong></div>
                <div className="profile-row"><span>Gender</span><strong>{user?.gender || '—'}</strong></div>
                <div className="profile-row"><span>Address</span><strong>{user?.address || '—'}</strong></div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input aria-label="Full Name" className="input" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Full Name" />
                <input aria-label="Mobile Number" className="input" value={editMobile} onChange={(e) => setEditMobile(e.target.value)} placeholder="Mobile Number" />
                <input aria-label="Email" className="input" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Email" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input aria-label="Blood Group" className="input" value={editBloodGroup} onChange={(e) => setEditBloodGroup(e.target.value)} placeholder="Blood Group" />
                  <input aria-label="Gender" className="input" value={editGender} onChange={(e) => setEditGender(e.target.value)} placeholder="Gender" />
                </div>
                <input aria-label="Address" className="input" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder="Address" />
                <button type="button" className="btn btn-primary" onClick={handleSaveProfile}>
                  Save Profile
                </button>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowMyProfile(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SOS History Modal */}
      {showSosHistory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sos-hist-title"
          className="itantra-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSosHistory(false);
          }}
        >
          <div className="itantra-modal">
            <h2 id="sos-hist-title" style={{ margin: '0 0 12px', fontSize: '1.1rem', color: 'var(--text)' }}>
              SOS History
            </h2>
            {sosHistoryItems.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No recent SOS alerts.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
                {sosHistoryItems.map((item) => (
                  <li key={item.id} style={{ color: 'var(--danger)', fontSize: '0.85rem', borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
                    • {item.text}
                  </li>
                ))}
              </ul>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowSosHistory(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Modal */}
      {showNotifications && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notif-modal-title"
          className="itantra-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNotifications(false);
          }}
        >
          <div className="itantra-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 id="notif-modal-title" style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text)' }}>
                Notifications ({notifications.length})
              </h2>
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearNotifications}
                  style={{ background: 'transparent', border: 'none', color: 'var(--danger)', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                >
                  Clear All
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem', color: 'var(--text-muted)' }}>
                <BellOff size={34} aria-hidden="true" style={{ marginBottom: 8 }} />
                <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: '0.92rem' }}>No new notifications</div>
                <div style={{ fontSize: '0.78rem', marginTop: 4 }}>
                  Real-time alerts, messages, and mesh link events will appear here.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: 'var(--surface-alt)',
                      borderRadius: 8,
                      padding: 10,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: item.category === 'SOS' ? '#D32F2F' : 'rgba(0, 230, 118, 0.2)',
                        color: item.category === 'SOS' ? '#FFF' : 'var(--accent)',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: 4,
                      }}
                    >
                      {item.category}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text)' }}>{item.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.body}</div>
                    </div>
                    <button
                      type="button"
                      aria-label="Dismiss notification"
                      onClick={() => dismissNotification(item.id)}
                      style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowNotifications(false);
                  navigate('/notifications');
                }}
              >
                Full History
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setShowNotifications(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Questions & Field FAQ Modal (matches Android MainActivity) */}
      {showTopQuestions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="faq-modal-title"
          className="itantra-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowTopQuestions(false);
          }}
        >
          <div className="itantra-modal">
            <h2 id="faq-modal-title" style={{ margin: '0 0 12px', fontSize: '1.1rem', color: 'var(--text)' }}>
              Top Questions &amp; Field FAQ
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.82rem' }}>
              <div>
                <div style={{ color: 'var(--accent)', fontWeight: 700 }}>Q: How does hybrid offline + online communication work?</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  A: On Android it uses direct phone-to-phone Bluetooth, Wi-Fi Direct &amp; LAN UDP plus FastAPI WebSockets; on Web it connects via FastAPI WebSockets and queues messages locally in IndexedDB when offline.
                </div>
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                <div style={{ color: 'var(--accent)', fontWeight: 700 }}>Q: Can I send an SOS without cellular/server coverage?</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  A: Yes. Emergency SOS alerts are stored locally and synced automatically once the backend or mesh link is reachable, and mobile users can also trigger native SMS fallback.
                </div>
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                <div style={{ color: 'var(--accent)', fontWeight: 700 }}>Q: How do department messages route?</div>
                <div style={{ color: 'var(--text-muted)' }}>
                  A: Addressed packets route to matching department desks (NDRF, Medical, Police, Fire, Railway, Civil Defence).
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', marginTop: 6 }}
                onClick={() => {
                  setShowTopQuestions(false);
                  navigate('/messages');
                }}
              >
                Open Chat Quick Questions
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowTopQuestions(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
