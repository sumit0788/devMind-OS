import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { RepositoryProvider } from './context/RepositoryContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardOverviewPage } from './pages/DashboardOverviewPage';
import { HistoryPage } from './pages/HistoryPage';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { ChangeSimulatorPage } from './pages/ChangeSimulatorPage';
import { AiChatPage } from './pages/AiChatPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AppLayout } from './components/layout/AppLayout';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <RepositoryProvider>
            <Routes>
              {/* Public Marketing Landing */}
              <Route path="/" element={<LandingPage />} />

              {/* Authentication Pages */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* DevMind OS Desktop Workspace Routes */}
              <Route path="/app" element={<AppLayout />}>
                <Route index element={<Navigate to="/app/overview" replace />} />
                <Route path="overview" element={<DashboardOverviewPage />} />
                <Route path="simulator" element={<ChangeSimulatorPage />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="architecture" element={<ArchitecturePage />} />
                <Route path="ai-chat" element={<AiChatPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/app/overview" replace />} />
              </Route>

              {/* 404 Catch-All */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </RepositoryProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
