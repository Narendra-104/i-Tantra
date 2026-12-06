import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DepartmentId, UserRole } from '../types';

const BRAND_NAVY = '#0F1E36';
const BRAND_ORANGE = '#C07D3E';
const TEXT_MUTED = '#64748B';
const BORDER = '#E2E8F0';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const GENDERS = ['Male', 'Female', 'Other'];
const DEPARTMENTS: Array<{ id: DepartmentId; label: string }> = [
  { id: 'NDRF', label: 'NDRF' },
  { id: 'MEDICAL', label: 'Medical' },
  { id: 'POLICE', label: 'Police' },
  { id: 'FIRE', label: 'Fire & Disaster' },
  { id: 'RAILWAY', label: 'Railway' },
  { id: 'CIVIL', label: 'Civil Defence' },
];

const inputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 44,
  padding: '0.6rem 0.75rem',
  borderRadius: 10,
  border: `1px solid ${BORDER}`,
  backgroundColor: '#FFFFFF',
  color: '#0F172A',
  fontSize: '0.94rem',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: 600,
  color: '#334155',
  marginBottom: 4,
};

export const RegisterPage: React.FC = () => {
  const { register } = useApp();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [aadhar, setAadhar] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [address, setAddress] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [bloodGroup, setBloodGroup] = useState('Unknown');
  const [gender, setGender] = useState('Male');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwVisible, setPwVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [isDepartmentMember, setIsDepartmentMember] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<DepartmentId>('NDRF');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Please enter your Full Name');
      return;
    }
    if (!password) {
      setError('Please enter a password');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const cleanName = fullName.trim();
    const derivedUsername =
      mobileNumber.trim() ||
      email.trim() ||
      cleanName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '') ||
      `user_${Date.now()}`;
    const role: UserRole = isDepartmentMember ? 'DEPARTMENT' : 'USER';

    setSubmitting(true);
    try {
      await register({
        username: derivedUsername.length >= 3 ? derivedUsername : `${derivedUsername}_user`,
        full_name: cleanName,
        password,
        aadhar: aadhar.trim(),
        email: email.trim() || undefined,
        mobile_number: mobileNumber.trim() || undefined,
        address: address.trim(),
        birth_date: birthDate.trim(),
        blood_group: bloodGroup,
        gender,
        role,
        department_id: isDepartmentMember ? selectedDepartment : null,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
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
        padding: '2rem 1rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: BRAND_NAVY, margin: 0 }}>i-Tantra</h1>
        <p style={{ fontSize: '0.8rem', marginTop: 4, marginBottom: '1.25rem' }}>
          <span style={{ color: '#334155', fontWeight: 500 }}>Stay Connected. </span>
          <span style={{ color: BRAND_ORANGE, fontWeight: 700 }}>Stay Safe.</span>
        </p>

        <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: BRAND_NAVY, margin: 0 }}>Create Account</h2>
        <p style={{ fontSize: '0.85rem', color: TEXT_MUTED, marginTop: 4, marginBottom: '1.25rem', textAlign: 'center' }}>
          Register for offline mesh emergency communication
        </p>

        <section
          aria-label="Registration Form"
          style={{
            width: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: '1.35rem',
            boxShadow: '0 4px 20px rgba(15, 30, 54, 0.08)',
            border: `1px solid ${BORDER}`,
          }}
        >
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label htmlFor="reg-fullname" style={labelStyle}>
                Full Name
              </label>
              <input id="reg-fullname" style={inputStyle} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="reg-aadhar" style={labelStyle}>
                  Aadhar Number
                </label>
                <input id="reg-aadhar" style={inputStyle} value={aadhar} onChange={(e) => setAadhar(e.target.value)} />
              </div>
              <div>
                <label htmlFor="reg-mobile" style={labelStyle}>
                  Mobile number
                </label>
                <input id="reg-mobile" style={inputStyle} value={mobileNumber} onChange={(e) => setMobileNumber(e.target.value)} />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="reg-email" style={labelStyle}>
                  Email
                </label>
                <input id="reg-email" type="email" style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label htmlFor="reg-birthdate" style={labelStyle}>
                  Birth Date (DD/MM/YYYY)
                </label>
                <input id="reg-birthdate" style={inputStyle} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} placeholder="DD/MM/YYYY" />
              </div>
            </div>

            <div>
              <label htmlFor="reg-address" style={labelStyle}>
                Address
              </label>
              <input id="reg-address" style={inputStyle} value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="reg-blood" style={labelStyle}>
                  Blood Group
                </label>
                <select id="reg-blood" style={inputStyle} value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  {BLOOD_GROUPS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="reg-gender" style={labelStyle}>
                  Gender
                </label>
                <select id="reg-gender" style={inputStyle} value={gender} onChange={(e) => setGender(e.target.value)}>
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="reg-password" style={labelStyle}>
                  Create Password
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="reg-password"
                    type={pwVisible ? 'text' : 'password'}
                    style={{ ...inputStyle, paddingRight: '2.4rem' }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    aria-label={pwVisible ? 'Hide password visibility' : 'Toggle password visibility'}
                    onClick={() => setPwVisible((v) => !v)}
                    style={{ position: 'absolute', right: 8, background: 'transparent', border: 'none', color: TEXT_MUTED, cursor: 'pointer' }}
                  >
                    {pwVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="reg-confirm-password" style={labelStyle}>
                  Confirm Password
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    id="reg-confirm-password"
                    type={confirmVisible ? 'text' : 'password'}
                    style={{ ...inputStyle, paddingRight: '2.4rem' }}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    aria-label={confirmVisible ? 'Hide confirm password visibility' : 'Toggle confirm password visibility'}
                    onClick={() => setConfirmVisible((v) => !v)}
                    style={{ position: 'absolute', right: 8, background: 'transparent', border: 'none', color: TEXT_MUTED, cursor: 'pointer' }}
                  >
                    {confirmVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <span style={labelStyle}>I am a</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <button
                  type="button"
                  onClick={() => setIsDepartmentMember(false)}
                  style={{
                    minHeight: 44,
                    borderRadius: 8,
                    border: isDepartmentMember ? `1px solid ${BORDER}` : 'none',
                    backgroundColor: !isDepartmentMember ? BRAND_NAVY : '#F1F5F9',
                    color: !isDepartmentMember ? '#FFFFFF' : '#475569',
                    fontWeight: !isDepartmentMember ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  General User
                </button>
                <button
                  type="button"
                  onClick={() => setIsDepartmentMember(true)}
                  style={{
                    minHeight: 44,
                    borderRadius: 8,
                    border: !isDepartmentMember ? `1px solid ${BORDER}` : 'none',
                    backgroundColor: isDepartmentMember ? BRAND_NAVY : '#F1F5F9',
                    color: isDepartmentMember ? '#FFFFFF' : '#475569',
                    fontWeight: isDepartmentMember ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  Department Member
                </button>
              </div>
            </div>

            {isDepartmentMember && (
              <div>
                <label htmlFor="reg-dept" style={labelStyle}>
                  Select Department
                </label>
                <select
                  id="reg-dept"
                  style={inputStyle}
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value as DepartmentId)}
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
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
                fontSize: '0.98rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: 'pointer',
                marginTop: 4,
              }}
            >
              <Sparkles size={17} color="#FFD700" aria-hidden="true" />
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
            </button>
          </form>
        </section>

        <p style={{ marginTop: '1.15rem', fontSize: '0.85rem', color: TEXT_MUTED }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: BRAND_ORANGE, fontWeight: 700 }}>
            Login →
          </Link>
        </p>
      </div>
    </main>
  );
};
