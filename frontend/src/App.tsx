import { Header } from './components/common';
import { ExplorePage } from './pages/ExplorePage';
import { JobDetailPage } from './pages/JobDetailPage';
import { JobEditPage, JobNewPage } from './pages/JobEditorPage';
import { ManagePage } from './pages/ManagePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { useRoute, type Route } from './router';

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'explore': return <ExplorePage />;
    case 'detail': return <JobDetailPage key={route.id} id={route.id} />;
    case 'manage': return <ManagePage />;
    case 'new': return <JobNewPage />;
    case 'edit': return <JobEditPage key={route.id} id={route.id} />;
    default: return <NotFoundPage />;
  }
}

export default function App() {
  const route = useRoute();
  return (
    <>
      <Header route={route} />
      <main className="container">
        <Page route={route} />
      </main>
    </>
  );
}
