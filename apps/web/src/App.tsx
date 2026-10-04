import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate, useParams } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ToastProvider, AmbientBackground, Loader, DebugBadge } from './components/ui';
import { ActionModalProvider } from './components/modals/ActionModalProvider';
import { AppShell } from './components/layout/AppShell';
import { PublicLayout } from './components/layout/PublicLayout';
import { AuthProvider } from './lib/auth';
import { VoiceProvider } from './lib/voiceContext';
import { VoiceMiniPlayer } from './components/voice/VoiceMiniPlayer';
import { VoiceChannelModal } from './components/voice/VoiceChannelModal';
import { ProtectedRoute } from './lib/ProtectedRoute';
import { QuickHideProvider } from './components/layout/QuickHideProvider';

// Route-based code splitting & Lazy Loading
const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const RoomsPage = lazy(() => import('./pages/RoomsPage').then((m) => ({ default: m.RoomsPage })));
const ChatRoomPage = lazy(() => import('./pages/ChatRoomPage').then((m) => ({ default: m.ChatRoomPage })));
const ConfessionsPage = lazy(() => import('./pages/ConfessionsPage').then((m) => ({ default: m.ConfessionsPage })));
const CollabPage = lazy(() => import('./pages/CollabPage').then((m) => ({ default: m.CollabPage })));
const MePage = lazy(() => import('./pages/MePage').then((m) => ({ default: m.MePage })));
const RequestsPage = lazy(() => import('./pages/RequestsPage').then((m) => ({ default: m.RequestsPage })));
const DmPage = lazy(() => import('./pages/DmPage').then((m) => ({ default: m.DmPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const GrievancePage = lazy(() => import('./pages/GrievancePage').then((m) => ({ default: m.GrievancePage })));
const SecurityPolicyPage = lazy(() => import('./pages/SecurityPolicyPage').then((m) => ({ default: m.SecurityPolicyPage })));
const RulesPage = lazy(() => import('./pages/RulesPage').then((m) => ({ default: m.RulesPage })));
const PrivacyCenterPage = lazy(() => import('./pages/PrivacyCenterPage').then((m) => ({ default: m.PrivacyCenterPage })));
const TransparencyPage = lazy(() => import('./pages/TransparencyPage').then((m) => ({ default: m.TransparencyPage })));
const VerifyBuildPage = lazy(() => import('./pages/VerifyBuildPage').then((m) => ({ default: m.VerifyBuildPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const AdminLaunchBoard = lazy(() => import('./pages/admin/AdminLaunchBoard').then((m) => ({ default: m.AdminLaunchBoard })));
const AdminDiagnosticsView = lazy(() => import('./pages/admin/AdminDiagnosticsView').then((m) => ({ default: m.AdminDiagnosticsView })));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage').then((m) => ({ default: m.UserProfilePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const DesignShowcasePage = lazy(() => import('./pages/DesignShowcasePage').then((m) => ({ default: m.DesignShowcasePage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

function NavigateToRoom() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/rooms/${slug || 'general'}`} replace />;
}

function RouteFallback() {
  return <Loader variant="page" label="Accessing archive records..." />;
}

export function App() {
  const location = useLocation();

  return (
    <AuthProvider>
      <VoiceProvider>
        <QuickHideProvider>
          <ToastProvider>
            <ActionModalProvider>
              <div className="w-full h-full bg-[#07070A] text-[#ECECF1] selection:bg-[#E5202F]/30 selection:text-white">
              {/* Ambient underground red haze & static grain */}
              <AmbientBackground />

              {/* Persistent Voice In-Call Mini Player & Full Screen Overlay */}
              <VoiceMiniPlayer />
              <VoiceChannelModal />

            {/* Dev-only capability and performance debug badge */}
            <DebugBadge />

            <Suspense fallback={<RouteFallback />}>
              <AnimatePresence mode="wait">
                <Routes location={location} key={location.pathname}>
                  {/* -------------------------------------------------------------
                      1. Public Routes (PublicLayout: No app shell, natural scrolling)
                     ------------------------------------------------------------- */}
                  <Route
                    path="/"
                    element={
                      <PublicLayout>
                        <LandingPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/login"
                    element={
                      <PublicLayout>
                        <LoginPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/privacy"
                    element={
                      <PublicLayout>
                        <PrivacyPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/terms"
                    element={
                      <PublicLayout>
                        <TermsPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/grievance"
                    element={
                      <PublicLayout>
                        <GrievancePage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/security"
                    element={
                      <PublicLayout>
                        <SecurityPolicyPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/rules"
                    element={
                      <PublicLayout>
                        <RulesPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/privacy-center"
                    element={
                      <PublicLayout>
                        <PrivacyCenterPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/transparency"
                    element={
                      <PublicLayout>
                        <TransparencyPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/verify"
                    element={
                      <PublicLayout>
                        <VerifyBuildPage />
                      </PublicLayout>
                    }
                  />

                  <Route
                    path="/design"
                    element={
                      <PublicLayout>
                        <DesignShowcasePage />
                      </PublicLayout>
                    }
                  />

                  {/* -------------------------------------------------------------
                      2. Authenticated App Routes (AppShell: Grid layout, 100dvh)
                     ------------------------------------------------------------- */}
                  <Route
                    path="/home"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <HomePage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/rooms"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <RoomsPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/rooms/:slug"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <ChatRoomPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/r/:slug"
                    element={<NavigateToRoom />}
                  />

                  <Route
                    path="/confessions"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <ConfessionsPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/collab"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <CollabPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/messages"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <DmPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/messages/:threadId"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <DmPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/dm"
                    element={<Navigate to="/messages" replace />}
                  />

                  <Route
                    path="/u/:handle"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <UserProfilePage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/me"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <MePage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <SettingsPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/requests"
                    element={
                      <ProtectedRoute>
                        <AppShell>
                          <RequestsPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={['admin', 'mod']}>
                        <AppShell>
                          <AdminPage />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/admin/launch"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <AppShell>
                          <AdminLaunchBoard />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/admin/diagnostics"
                    element={
                      <ProtectedRoute allowedRoles={['admin', 'mod']}>
                        <AppShell>
                          <AdminDiagnosticsView />
                        </AppShell>
                      </ProtectedRoute>
                    }
                  />

                  {/* 404 Fallback */}
                  <Route
                    path="*"
                    element={
                      <PublicLayout>
                        <NotFoundPage />
                      </PublicLayout>
                    }
                  />
                </Routes>
              </AnimatePresence>
            </Suspense>
          </div>
        </ActionModalProvider>
      </ToastProvider>
    </QuickHideProvider>
  </VoiceProvider>
</AuthProvider>
);
}
