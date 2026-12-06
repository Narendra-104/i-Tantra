import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './pages/LandingPage';
import { LanguagePage } from './pages/LanguagePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { useRouteSeo } from './seo/useRouteSeo';

const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const ConversationsPage = lazy(() =>
  import('./pages/ConversationsPage').then((m) => ({ default: m.ConversationsPage }))
);
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const DepartmentDashboardPage = lazy(() =>
  import('./pages/DepartmentDashboardPage').then((m) => ({ default: m.DepartmentDashboardPage }))
);
const DialPage = lazy(() => import('./pages/DialPage').then((m) => ({ default: m.DialPage })));
const LocationPage = lazy(() => import('./pages/LocationPage').then((m) => ({ default: m.LocationPage })));
const ManageLanguagesPage = lazy(() =>
  import('./pages/ManageLanguagesPage').then((m) => ({ default: m.ManageLanguagesPage }))
);
const MessagesPage = lazy(() => import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const SosPage = lazy(() => import('./pages/SosPage').then((m) => ({ default: m.SosPage })));
const TtsPage = lazy(() => import('./pages/TtsPage').then((m) => ({ default: m.TtsPage })));

const RouteFallback: React.FC = () => (
  <div style={{ padding: '2.5rem', textAlign: 'center' }} role="status">
    Loading view...
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authChecked } = useApp();
  if (!authChecked) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }} role="status">
        Checking session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Layout>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </Layout>
  );
};

const RootRedirect: React.FC = () => {
  const { user, authChecked, languageConfirmed } = useApp();
  if (!authChecked) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }} role="status">
        Loading iTantra...
      </div>
    );
  }
  if (user) return <Navigate to="/dashboard" replace />;
  return <Navigate to={languageConfirmed ? '/login' : '/language'} replace />;
};

export const AppRoutes: React.FC = () => {
  useRouteSeo();
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/overview" element={<LandingPage />} />
      <Route path="/language" element={<LanguagePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/audio"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dial"
        element={
          <ProtectedRoute>
            <DialPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/department"
        element={
          <ProtectedRoute>
            <DepartmentDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages"
        element={
          <ProtectedRoute>
            <MessagesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/conversations"
        element={
          <ProtectedRoute>
            <ConversationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sos"
        element={
          <ProtectedRoute>
            <SosPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/location"
        element={
          <ProtectedRoute>
            <LocationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tts"
        element={
          <ProtectedRoute>
            <TtsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/manage-languages"
        element={
          <ProtectedRoute>
            <ManageLanguagesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </AppProvider>
);

export default App;
