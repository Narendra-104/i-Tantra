import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Globe, Lock, Server, Signal, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_LANGUAGES, getStrings } from '../i18n/localization';

const BRAND_NAVY = '#0F1E36';
const BRAND_ORANGE = '#C07D3E';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';

export const LoginPage: React.FC = () => {
  const { login, backendReachable, backendUrl, updateBackendUrl, languageCode, setLanguageCode } = useApp();
  const navigate = useNavigate();
  const strings = getStrings(languageCode);

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [showForgotDialog, setShowForgotDialog] = useState(false);
  const [showServerPanel, setShowServerPanel] = useState(false);
  const [serverInput, setServerInput] = useState(backendUrl);
  const [serverFeedback, setServerFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginId.trim() || !password) {
      setError('Please enter both User ID and Password');
      return;
    }
    setSubmitting(true);
    try {
      await login(loginId.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid User ID or Password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckServer = async () => {
    setServerFeedback('Checking...');
    const ok = await updateBackendUrl(serverInput);
    setServerFeedback(ok ? 'Backend connected!' : 'Backend unreachable (HTTP 404/offline). Local IndexedDB mode remains available.');
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: '#F8FAFC',
        color: BRAND_NAVY,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1.25rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem' }}>
          <Link
            to="/language"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '0.35rem 0.65rem',
              borderRadius: 8,
              border: `1px solid ${BORDER}`,
              backgroundColor: '#FFFFFF',
              color: BRAND_NAVY,
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            <Globe size={14} aria-hidden="true" />
            <span>{strings.selectLanguageTitle}</span>
          </Link>
          <label htmlFor="login-lang" className="sr-only">
            Choose App Language
          </label>
          <select
            id="login-lang"
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value)}
            style={{
              padding: '0.35rem 0.6rem',
              borderRadius: 8,
              border: `1px solid ${BORDER}`,
              backgroundColor: '#FFFFFF',
              color: BRAND_NAVY,
              fontSize: '0.82rem',
            }}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.displayName})
              </option>
            ))}
          </select>
        </div>

        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: BRAND_NAVY, margin: 0 }}>{strings.appTitle}</h1>
        <p style={{ fontSize: '0.85rem', marginTop: 4, marginBottom: '1.75rem' }}>
          <span style={{ color: '#334155', fontWeight: 500 }}>Stay Connected. </span>
          <span style={{ color: BRAND_ORANGE, fontWeight: 700 }}>Stay Safe.</span>
        </p>

        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: BRAND_NAVY, margin: 0 }}>{strings.welcomeBack}</h2>
        <p style={{ fontSize: '0.85rem', color: TEXT_MUTED, marginTop: 4, marginBottom: '1.5rem' }}>
          {strings.signInToAccess}
        </p>

        <section
          aria-label="Login Form"
          style={{
            width: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: '1.5rem',
            boxShadow: '0 4px 20px rgba(15, 30, 54, 0.08)',
            border: `1px solid ${BORDER}`,
          }}
        >
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
            <div>
              <label htmlFor="login-identifier" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                {strings.mobileOrUserId}
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <UserIcon size={17} color={TEXT_MUTED} style={{ position: 'absolute', left: 12 }} aria-hidden="true" />
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => {
                    setLoginId(e.target.value);
                    setError(null);
                  }}
                  style={{
                    width: '100%',
                    minHeight: 46,
                    padding: '0.6rem 0.75rem 0.6rem 2.35rem',
                    borderRadius: 10,
                    border: `1px solid ${BORDER}`,
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '0.95rem',
                  }}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                {strings.passwordLabel}
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Lock size={17} color={TEXT_MUTED} style={{ position: 'absolute', left: 12 }} aria-hidden="true" />
                <input
                  id="login-password"
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  style={{
                    width: '100%',
                    minHeight: 46,
                    padding: '0.6rem 2.6rem 0.6rem 2.35rem',
                    borderRadius: 10,
                    border: `1px solid ${BORDER}`,
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '0.95rem',
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible((v) => !v)}
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 8,
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: TEXT_MUTED,
                    padding: 6,
                  }}
                >
                  {passwordVisible ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
              <button
                type="button"
                onClick={() => setShowServerPanel((s) => !s)}
                style={{ background: 'transparent', border: 'none', color: TEXT_MUTED, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: 0 }}
              >
                <Server size={13} aria-hidden="true" />
                <span>{backendReachable ? 'Cloud Backend Connected' : 'Local / Server Config'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowForgotDialog(true)}
                style={{ background: 'transparent', border: 'none', color: BRAND_ORANGE, fontWeight: 700, cursor: 'pointer', padding: 0 }}
              >
                {strings.forgotPassword}
              </button>
            </div>

            {showServerPanel && (
              <div style={{ padding: '0.75rem', borderRadius: 10, backgroundColor: '#F1F5F9', border: `1px solid ${BORDER}`, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <label htmlFor="backend-url-input" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155' }}>
                  FastAPI Backend URL (optional — leave blank for local offline mode)
                </label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    id="backend-url-input"
                    value={serverInput}
                    onChange={(e) => setServerInput(e.target.value)}
                    placeholder="https://your-backend.example.com/api/v1"
                    style={{ flex: 1, padding: '0.45rem 0.6rem', borderRadius: 8, border: `1px solid ${BORDER}`, fontSize: '0.82rem', color: '#0F172A', background: '#FFFFFF' }}
                  />
                  <button
                    type="button"
                    onClick={() => void handleCheckServer()}
                    style={{ padding: '0.45rem 0.75rem', borderRadius: 8, border: 'none', backgroundColor: BRAND_NAVY, color: '#FFFFFF', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    Connect
                  </button>
                </div>
                {serverFeedback && <div style={{ fontSize: '0.78rem', color: '#334155' }}>{serverFeedback}</div>}
              </div>
            )}

            {error && (
              <div role="alert" style={{ color: '#DC2626', fontSize: '0.82rem', fontWeight: 600 }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                minHeight: 48,
                borderRadius: 10,
                border: 'none',
                backgroundColor: BRAND_NAVY,
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '1rem',
                cursor: 'pointer',
              }}
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.35rem 0' }}>
              <hr style={{ flex: 1, border: 'none', borderTop: `1px solid ${BORDER}` }} />
              <span style={{ fontSize: '0.78rem', color: TEXT_MUTED }}>New to i-Tantra?</span>
              <hr style={{ flex: 1, border: 'none', borderTop: `1px solid ${BORDER}` }} />
            </div>

            <Link
              to="/register"
              style={{
                width: '100%',
                minHeight: 48,
                borderRadius: 10,
                border: `1.5px solid ${BRAND_ORANGE}`,
                color: BRAND_ORANGE,
                fontWeight: 700,
                fontSize: '0.96rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              Create Account
            </Link>
          </form>
        </section>

        {showForgotDialog && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-title"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
              zIndex: 50,
            }}
          >
            <div style={{ background: '#FFFFFF', borderRadius: 12, maxWidth: 380, width: '100%', padding: '1.25rem', color: '#334155' }}>
              <h3 id="forgot-title" style={{ marginTop: 0, color: BRAND_NAVY }}>
                Offline Account Recovery
              </h3>
              <p style={{ fontSize: '0.88rem' }}>
                i-Tantra supports offline-first emergency networks when central servers are unreachable. Tap &apos;Create Account&apos; to register your profile locally or on the connected backend.
              </p>
              <button
                type="button"
                onClick={() => setShowForgotDialog(false)}
                style={{ background: 'transparent', border: 'none', color: BRAND_ORANGE, fontWeight: 700, cursor: 'pointer', float: 'right' }}
              >
                OK
              </button>
            </div>
          </div>
        )}

        <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: 6, color: TEXT_MUTED, fontSize: '0.8rem' }}>
          <Signal size={15} aria-hidden="true" />
          <span>Built for limited-connectivity situations</span>
        </div>
        <Link to="/overview" style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: BRAND_ORANGE, fontWeight: 600 }}>
          Platform Overview &amp; Android APK
        </Link>
      </div>
    </main>
  );
};
