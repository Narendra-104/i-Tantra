import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { DeliveryBadge, PriorityBadge } from '../components/StatusBadge';

describe('i-Tantra Hybrid Web UI & Accessibility', () => {
  it('renders landing page with semantic heading and auth links', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Unified Offline Mesh \+ Internet Emergency Communication/i);
    expect(screen.getByRole('link', { name: /Sign In/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create Account/i })).toBeInTheDocument();
  });

  it('renders accessible login form with labeled inputs', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByLabelText(/Username, Email, or Mobile Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
  });

  it('renders registration form with USER and DEPARTMENT roles', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AppProvider>
    );
    const roleSelect = screen.getByLabelText(/Role/i);
    expect(roleSelect).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /USER/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /DEPARTMENT/i })).toBeInTheDocument();
  });

  it('distinguishes server acceptance from device delivery and read badges', () => {
    render(
      <div>
        <DeliveryBadge status="ACCEPTED" />
        <DeliveryBadge status="DELIVERED" />
        <DeliveryBadge status="READ" />
        <PriorityBadge priority="SOS" />
      </div>
    );
    expect(screen.getByText('Server Accepted')).toBeInTheDocument();
    expect(screen.getByText('Delivered to Device')).toBeInTheDocument();
    expect(screen.getByText('Read by Recipient')).toBeInTheDocument();
    expect(screen.getByText('SOS')).toBeInTheDocument();
  });
});
