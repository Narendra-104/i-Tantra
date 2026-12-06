import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';
import { AdminPage } from './pages/AdminPage';
import { ConversationsPage } from './pages/ConversationsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DepartmentDashboardPage } from './pages/DepartmentDashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LanguagePage } from './pages/LanguagePage';
import { LocationPage } from './pages/LocationPage';
import { LoginPage } from './pages/LoginPage';
import { ManageLanguagesPage } from './pages/ManageLanguagesPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { RegisterPage } from './pages/RegisterPage';
import { SettingsPage } from './pages/SettingsPage';
import { SosPage } from './pages/SosPage';
import { DialPage } from './pages/DialPage';
import { TtsPage } from './pages/TtsPage';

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
  return <Layout>{children}</Layout>;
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

export const AppRoutes: React.FC = () => (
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

export const App: React.FC = () => (
  <AppProvider>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </AppProvider>
);

export default App;
