import { Toaster } from 'react-hot-toast';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Spinner from './components/common/Spinner';
import { useAuth } from './context/AuthContext';
import { ChatProvider } from './context/ChatContext';
import ChatLayout from './layouts/ChatLayout';
import ChatPage from './pages/ChatPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import RegisterPage from './pages/RegisterPage';
import SettingsPage from './pages/SettingsPage';
import WelcomePage from './pages/WelcomePage';

function ProtectedRoute() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return (
    <ChatProvider key={user.id}>
      <Outlet />
    </ChatProvider>
  );
}

function GuestRoute() {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <Navigate to={location.state?.from || '/'} replace /> : <Outlet />;
}

export default function App() {
  const { loading, bootError, reload } = useAuth();

  return (
    <>
      <Toaster position="top-center" toastOptions={{ className: '!bg-surface !text-ink !border !border-line !text-sm' }} />
      {loading ? (
        <div className="grid h-full place-items-center">
          <Spinner label="Loading Connectify" />
        </div>
      ) : bootError ? (
        <div className="grid h-full place-items-center p-6 text-center">
          <div>
            <h1 className="text-lg font-bold">Can’t connect to Connectify</h1>
            <p className="mt-1 mb-4 text-sm text-muted">{bootError}</p>
            <button className="btn-primary" onClick={reload}>
              Try again
            </button>
          </div>
        </div>
      ) : (
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<ChatLayout />}>
              <Route index element={<WelcomePage />} />
              <Route path="chat/:conversationId" element={<ChatPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      )}
    </>
  );
}
