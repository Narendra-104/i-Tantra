import { describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { AppRoutes } from '../App';
import { Layout } from '../components/Layout';
import { LandingPage } from '../pages/LandingPage';
import { LanguagePage } from '../pages/LanguagePage';
import { LocationPage } from '../pages/LocationPage';
import { LoginPage } from '../pages/LoginPage';
import { MessagesPage } from '../pages/MessagesPage';
import { RegisterPage } from '../pages/RegisterPage';
import { SettingsPage } from '../pages/SettingsPage';
import { SosPage } from '../pages/SosPage';
import { DashboardPage } from '../pages/DashboardPage';
import { DialPage } from '../pages/DialPage';
import { PRIVATE_ROUTE_SEO, PUBLIC_ROUTE_SEO, resolveRouteSeo } from '../seo/routeMeta';
import { setApiBaseUrl } from '../services/apiClient';
import { p2pService } from '../services/p2pTransport';
import { wsService } from '../services/wsClient';
import { findAndVerifyLocalAccount, hashPasswordPbkdf2, saveLocalAccount } from '../database/indexedDb';
import { DeliveryBadge, PriorityBadge } from '../components/StatusBadge';

describe('i-Tantra Hybrid Web UI & Offline Fallback', () => {
  it('renders pre-login Language Selection screen matching Android LanguageScreen (11 languages)', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <LanguagePage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByText('Select Language')).toBeInTheDocument();
    expect(screen.getByText('नमस्ते')).toBeInTheDocument();
    expect(screen.getByText('Hello')).toBeInTheDocument();
    expect(screen.getByText('नमस्कार')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(11);
    expect(screen.getByRole('button', { name: /Next/i })).toBeInTheDocument();
  });

  it('renders landing overview page with semantic heading and auth links', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Unified Offline Mesh \+ Internet Emergency Communication/i);
    expect(screen.getByRole('link', { name: /Sign In/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create Account/i })).toBeInTheDocument();
  });

  it('renders iTantra Login UI matching Android LoginScreen fields and branding', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByText('Welcome Back')).toBeInTheDocument();
    expect(screen.getByText('Stay Safe.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Mobile Number or User ID/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Login$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create Account/i })).toBeInTheDocument();
  });

  it('renders SignUp UI with Full Name, Aadhar, Blood Group, Gender, Confirm Password, and Role toggle', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Aadhar Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Blood Group/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Gender/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Create Password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Confirm Password$/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /General User/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Department Member/i })).toBeInTheDocument();
  });

  it('falls back cleanly to Local Offline IndexedDB registration when static host returns 404', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Not Found', { status: 404, headers: { 'content-type': 'text/html' } })
    );

    render(
      <AppProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AppProvider>
    );

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Narendra Test' } });
    fireEvent.change(screen.getByLabelText(/Mobile number/i), { target: { value: '9876543210' } });
    fireEvent.change(screen.getByLabelText(/^Create Password$/i), { target: { value: 'Secret123' } });
    fireEvent.change(screen.getByLabelText(/^Confirm Password$/i), { target: { value: 'Secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    fetchSpy.mockRestore();
  });

  it('renders clean Android header (without network pills) and 5-tab Bottom Navigation', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <Layout>
            <div>Body Content</div>
          </Layout>
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.queryByText('Local Offline Mode')).not.toBeInTheDocument();
    expect(screen.queryByText('Local IndexedDB')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Audio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dial' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'SOS' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Track Me' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chats' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Switch to light mode/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(screen.getByRole('button', { name: /Switch to dark mode/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Profile' }));
    expect(screen.getByRole('menuitem', { name: 'My Profile' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'SOS History' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Department Inbox' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Link & Network Settings' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Manage Languages' })).toBeInTheDocument();
  });

  it('renders Link & Network Settings matching Android SettingsScreen plus Direct Network Connection', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByText('LINK & NETWORK SETTINGS')).toBeInTheDocument();
    expect(screen.getByText('DIRECT NETWORK CONNECTION')).toBeInTheDocument();
    expect(screen.getByText('OFFLINE LINK TRANSPORT')).toBeInTheDocument();
    expect(screen.getByText('SILERO VAD SPEECH SENSITIVITY')).toBeInTheDocument();
    expect(screen.getByText('Read-Back Before Sending')).toBeInTheDocument();
    expect(screen.getByText('LANGUAGE MODEL PACKS (11 LANGUAGES)')).toBeInTheDocument();
    expect(screen.getByText('Add Manual IP (Fallback if Broadcast blocked)')).toBeInTheDocument();
    expect(screen.getByLabelText('IP Address')).toBeInTheDocument();
  });

  it('rejects non-HTTP(S) URLs when configuring Direct Network Connection', () => {
    expect(() => setApiBaseUrl('javascript:alert(1)')).toThrow(/http/i);
    expect(() => setApiBaseUrl('https://api.example.com')).not.toThrow();
    setApiBaseUrl('');
  });

  it('renders Direct Bluetooth BLE pair control and Direct Wi-Fi P2P pairing controls in Settings', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByRole('button', { name: /PAIR BT/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Wi-Fi Pairing Offer/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Use Default/i })).toBeInTheDocument();
  });

  it('gives clear guidance instead of raw NotFoundError when Bluetooth chooser has no BLE device selected', async () => {
    const cancelErr = Object.assign(new Error('User cancelled the requestDevice() chooser.'), { name: 'NotFoundError' });
    const origBt = (navigator as unknown as { bluetooth?: unknown }).bluetooth;
    Object.defineProperty(navigator, 'bluetooth', {
      configurable: true,
      value: {
        getAvailability: async () => true,
        requestDevice: async () => {
          throw cancelErr;
        },
      },
    });
    await expect(p2pService.connectBluetooth()).rejects.toThrow(/Bluetooth COM Port|Wi-Fi Direct P2P/i);
    Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: origBt });
  });

  it('renders functional Audio/Radio, Dial, SOS, Track Me, and Chats screens', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <DashboardPage />
          <DialPage />
          <SosPage />
          <LocationPage />
          <MessagesPage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByRole('button', { name: /TAP TO TALK/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /START CALL/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /SEND SOS NOW/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /START TRACKING/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /BEACON/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Chat message input')).toBeInTheDocument();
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

  it('supports keyboard Escape dismissal and accessible Profile Edit inputs in Layout', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <Layout>
            <div>Main Content</div>
          </Layout>
        </MemoryRouter>
      </AppProvider>
    );

    const profileBtn = screen.getByRole('button', { name: 'Profile' });
    expect(profileBtn).toHaveAttribute('aria-haspopup', 'menu');
    fireEvent.click(profileBtn);
    expect(screen.getByRole('menu', { name: 'Account Menu' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'Account Menu' })).not.toBeInTheDocument();

    fireEvent.click(profileBtn);
    fireEvent.click(screen.getByRole('menuitem', { name: 'My Profile' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit Profile' }));
    expect(screen.getByLabelText('Full Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Mobile Number')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Blood Group')).toBeInTheDocument();
    expect(screen.getByLabelText('Gender')).toBeInTheDocument();
    expect(screen.getByLabelText('Address')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('provides crawlable navigation links with descriptive text on the initial entry screen', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <LanguagePage />
        </MemoryRouter>
      </AppProvider>
    );
    expect(screen.getByRole('link', { name: /Platform Overview/i })).toHaveAttribute('href', '/overview');
    expect(screen.getByRole('link', { name: /Responder Sign In/i })).toHaveAttribute('href', '/login');
  });

  it('enforces unique titles/descriptions on public routes and noindex on private routes', async () => {
    const publicEntries = Object.values(PUBLIC_ROUTE_SEO);
    expect(new Set(publicEntries.map((r) => r.title)).size).toBe(publicEntries.length);
    expect(new Set(publicEntries.map((r) => r.description)).size).toBe(publicEntries.length);
    expect(publicEntries.every((r) => r.indexable)).toBe(true);
    expect(Object.values(PRIVATE_ROUTE_SEO).every((r) => !r.indexable)).toBe(true);

    for (const meta of publicEntries) {
      render(
        <AppProvider>
          <MemoryRouter initialEntries={[meta.path]}>
            <AppRoutes />
          </MemoryRouter>
        </AppProvider>
      );
      await waitFor(() => {
        expect(document.title).toBe(meta.title);
      });
      const desc = document.head.querySelector('meta[name="description"]');
      const robots = document.head.querySelector('meta[name="robots"]');
      const ogTitle = document.head.querySelector('meta[property="og:title"]');
      expect(desc?.getAttribute('content')).toBe(meta.description);
      expect(robots?.getAttribute('content')).toBe('index, follow');
      expect(ogTitle?.getAttribute('content')).toBe(meta.title);
    }

    expect(resolveRouteSeo('/dashboard').indexable).toBe(false);
    expect(resolveRouteSeo('/settings').indexable).toBe(false);
  });

  it('passes automated axe-core accessibility audits across public and responder screens', async () => {
    const views = [
      <AppProvider key="lang"><MemoryRouter><LanguagePage /></MemoryRouter></AppProvider>,
      <MemoryRouter key="land"><LandingPage /></MemoryRouter>,
      <AppProvider key="login"><MemoryRouter><LoginPage /></MemoryRouter></AppProvider>,
      <AppProvider key="reg"><MemoryRouter><RegisterPage /></MemoryRouter></AppProvider>,
      <AppProvider key="dash"><MemoryRouter><Layout><DashboardPage /></Layout></MemoryRouter></AppProvider>,
      <AppProvider key="sos"><MemoryRouter><Layout><SosPage /></Layout></MemoryRouter></AppProvider>,
      <AppProvider key="set"><MemoryRouter><Layout><SettingsPage /></Layout></MemoryRouter></AppProvider>,
    ];

    for (const ui of views) {
      const { container, unmount } = render(ui);
      const results = await axe.run(container, {
        rules: {
          'color-contrast': { enabled: false },
          region: { enabled: true },
        },
      });
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
      unmount();
    }
  });

  it('verifies offline PBKDF2 account hashing and WebSocket disconnected safety', async () => {
    const { saltB64, hashB64 } = await hashPasswordPbkdf2('ResponderPass123!');
    await saveLocalAccount({
      id: 'offline-test-1',
      username: 'offline_responder',
      full_name: 'Offline Responder',
      aadhar: '',
      email: 'offline@example.com',
      mobile_number: '9998887776',
      address: 'Sector 4',
      birth_date: '01/01/1995',
      blood_group: 'O+',
      gender: 'Other',
      role: 'DEPARTMENT',
      department_id: 'MEDICAL',
      password_salt_b64: saltB64,
      password_hash_b64: hashB64,
      created_at: new Date().toISOString(),
    });
    const verified = await findAndVerifyLocalAccount('offline_responder', 'ResponderPass123!');
    expect(verified?.department_id).toBe('MEDICAL');
    const rejected = await findAndVerifyLocalAccount('offline_responder', 'WrongPassword');
    expect(rejected).toBeNull();

    wsService.disconnect();
    expect(wsService.send({ event: 'ping' })).toBe(false);
  });
});
