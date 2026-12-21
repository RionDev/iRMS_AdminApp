import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '@common/pages/LoginPage';
import { SignupPage } from '@common/pages/SignupPage';

import { useAuthStore } from '@common/stores/authStore';
import { adminRoutes } from './routes';

function RequireAuth({ children }: { children: React.ReactElement }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    window.location.href = '/admin/login?redirect=' + encodeURIComponent(window.location.pathname);
    return null;
  }
  return children;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage signupUrl="/admin/signup" defaultRedirect="/admin/users" />} />
      <Route path="/signup" element={<SignupPage loginUrl="/admin/login" />} />
      <Route path="/users" element={<RequireAuth>{adminRoutes.userList}</RequireAuth>} />
      <Route path="/approval" element={<RequireAuth>{adminRoutes.approval}</RequireAuth>} />
      {/* 차단 계정은 계정 목록에 합침 (상태 칸 · 상태 검색) */}
      <Route path="/blocked" element={<Navigate to="/users" replace />} />
      <Route path="/apps" element={<RequireAuth>{adminRoutes.appList}</RequireAuth>} />
      {/* 앱 차단은 앱 목록에 합침 (상태 칩) */}
      <Route path="/apps-blocked" element={<Navigate to="/apps" replace />} />
      <Route path="/apis" element={<RequireAuth>{adminRoutes.apis}</RequireAuth>} />
      <Route path="/notices/updates" element={<RequireAuth>{adminRoutes.updateNotices}</RequireAuth>} />
      <Route path="/notices/notices" element={<RequireAuth>{adminRoutes.notices}</RequireAuth>} />
      <Route path="*" element={<Navigate to="/users" replace />} />
    </Routes>
  );
}
