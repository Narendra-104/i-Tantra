import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DepartmentId, UserRole } from '../types';

const DEPARTMENTS: Array<{ id: DepartmentId; label: string }> = [
  { id: 'NDRF', label: 'NDRF Search & Rescue' },
  { id: 'MEDICAL', label: 'Medical Response' },
  { id: 'FIRE', label: 'Fire & Disaster' },
  { id: 'POLICE', label: 'Police' },
  { id: 'RAILWAY', label: 'Railway Commission' },
  { id: 'CIVIL', label: 'Civil Defence' },
];

export const RegisterPage: React.FC = () => {
  const { register } = useApp();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('USER');
  const [departmentId, setDepartmentId] = useState<DepartmentId>('NDRF');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !fullName.trim() || password.length < 6) {
      setError('Username, full name, and a password of at least 6 characters are required.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        username: username.trim(),
        full_name: fullName.trim(),
        password,
        email: email.trim() || undefined,
        mobile_number: mobile.trim() || undefined,
        role,
        department_id: role === 'DEPARTMENT' ? departmentId : null,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ maxWidth: 540, margin: '2.5rem auto', padding: '1rem' }}>
      <div className="card">
        <div className="brand" style={{ marginBottom: '1rem' }}>
          <ShieldAlert size={24} aria-hidden="true" />
          <span>Register — i-Tantra Hybrid</span>
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div>
            <label className="field-label" htmlFor="reg-username">
              Username
            </label>
            <input id="reg-username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>

          <div>
            <label className="field-label" htmlFor="reg-fullname">
              Full Name
            </label>
            <input id="reg-fullname" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label" htmlFor="reg-mobile">
                Mobile Number (optional)
              </label>
              <input id="reg-mobile" className="input" value={mobile} onChange={(e) => setMobile(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="reg-email">
                Email (optional)
              </label>
              <input id="reg-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label" htmlFor="reg-role">
                Role
              </label>
              <select id="reg-role" className="select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="USER">USER (General Citizen)</option>
                <option value="DEPARTMENT">DEPARTMENT (Emergency Responder)</option>
              </select>
            </div>
            {role === 'DEPARTMENT' && (
              <div>
                <label className="field-label" htmlFor="reg-dept">
                  Department
                </label>
                <select
                  id="reg-dept"
                  className="select"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value as DepartmentId)}
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="field-label" htmlFor="reg-password">
              Password (min 6 chars)
            </label>
            <input
              id="reg-password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div role="alert" className="badge badge-danger" style={{ borderRadius: 8, padding: '0.6rem' }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ marginTop: '1rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 700 }}>
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
};
