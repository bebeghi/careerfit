import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { ErrorBox, Header, Loading, Toaster } from './components/common';
import { setOnInvalidUser, setUsers, useDemoUser } from './lib/demoUser';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorePage, SavedPage } from './pages/ExplorePage';
import { JobDetailPage } from './pages/JobDetailPage';
import { JobEditPage, JobNewPage } from './pages/JobEditorPage';
import { ManagePage } from './pages/ManagePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { useRoute, type Route } from './router';

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'explore': return <ExplorePage />;
    case 'detail': return <JobDetailPage key={route.id} id={route.id} />;
    case 'saved': return <SavedPage key={`${route.status}-${route.sort}`} initialStatus={route.status} initialSort={route.sort} />;
    case 'dashboard': return <DashboardPage />;
    case 'manage': return <ManagePage />;
    case 'new': return <JobNewPage />;
    case 'edit': return <JobEditPage key={route.id} id={route.id} />;
    default: return <NotFoundPage />;
  }
}

export default function App() {
  const route = useRoute();
  const { userId } = useDemoUser();
  const [bootError, setBootError] = useState('');
  const [ready, setReady] = useState(false);

  // 데모 사용자 목록을 먼저 받아 저장된 선택값을 검증한 뒤 화면을 그린다
  const loadUsers = useCallback(async () => {
    setBootError('');
    try {
      setUsers(await api.listUsers());
      setReady(true);
    } catch (e) {
      setBootError(e instanceof Error ? e.message : '사용자 목록을 불러오지 못했습니다.');
    }
  }, []);

  useEffect(() => {
    loadUsers();
    setOnInvalidUser(loadUsers);
  }, [loadUsers]);

  return (
    <>
      <Header route={route} />
      <main className="container">
        {bootError ? <ErrorBox message={bootError} onRetry={loadUsers} />
          : !ready || !userId ? <Loading /> : <Page route={route} />}
      </main>
      <Toaster />
    </>
  );
}
