import { useEffect, useState } from 'react';
import {
  DEFAULT_ROUTE_ID,
  NAVIGATION_ITEMS,
  getNavigationItem,
} from './config/navigation';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { ImportProjectPage } from './pages/ImportProjectPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { PythonCodePage } from './pages/PythonCodePage';
import { PublishGithubPage } from './pages/PublishGithubPage';
import { HistoryPage } from './pages/HistoryPage';
import { LearnPythonPage } from './pages/LearnPythonPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { getCurrentUser } from './services/adminApi';

const VALID_ROUTE_IDS = new Set(NAVIGATION_ITEMS.map((item) => item.id));

function parseLocationFromHash() {
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!rawHash) {
    return { routeId: DEFAULT_ROUTE_ID, projectId: null };
  }

  if (rawHash.startsWith('projetos/')) {
    const rawId = rawHash.slice('projetos/'.length).trim();
    let decodedId = rawId;
    try {
      decodedId = decodeURIComponent(rawId);
    } catch {
      decodedId = rawId;
    }
    return {
      routeId: 'projetos',
      projectId: decodedId || null,
    };
  }

  if (rawHash.startsWith('codigo-python/')) {
    const rawId = rawHash.slice('codigo-python/'.length).trim();
    let decodedId = rawId;
    try {
      decodedId = decodeURIComponent(rawId);
    } catch {
      decodedId = rawId;
    }
    return {
      routeId: 'codigo-python',
      projectId: decodedId || null,
    };
  }

  if (VALID_ROUTE_IDS.has(rawHash)) {
    return { routeId: rawHash, projectId: null };
  }

  return { routeId: DEFAULT_ROUTE_ID, projectId: null };
}

export function App() {
  const initialLocation = parseLocationFromHash();
  const [activeRoute, setActiveRoute] = useState(initialLocation.routeId);
  const [selectedProjectId, setSelectedProjectId] = useState(
    initialLocation.projectId
  );
  const [currentUser, setCurrentUser] = useState(undefined);

  useEffect(() => {
    getCurrentUser()
      .then(({ user }) => setCurrentUser(user || null))
      .catch(() => setCurrentUser(null));
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseLocationFromHash();
      setActiveRoute(parsed.routeId);
      setSelectedProjectId(parsed.projectId);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleNavigate = (routeId) => {
    const nextRoute = VALID_ROUTE_IDS.has(routeId)
      ? routeId
      : DEFAULT_ROUTE_ID;

    setActiveRoute(nextRoute);
    setSelectedProjectId(null);

    const targetHash = `#/${nextRoute}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProject = (projectId) => {
    if (!projectId) {
      handleNavigate('projetos');
      return;
    }

    setActiveRoute('projetos');
    setSelectedProjectId(projectId);

    const targetHash = `#/projetos/${encodeURIComponent(projectId)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPython = (projectId) => {
    if (!projectId) {
      handleNavigate('codigo-python');
      return;
    }

    setActiveRoute('codigo-python');
    setSelectedProjectId(projectId);
    const targetHash = `#/codigo-python/${encodeURIComponent(projectId)}`;
    if (window.location.hash !== targetHash) window.location.hash = targetHash;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectProjectId = (projectId) => {
    if (!projectId) {
      handleNavigate('projetos');
    } else {
      handleOpenProject(projectId);
    }
  };

  const currentNavItem = getNavigationItem(activeRoute);

  const renderPage = () => {
    switch (activeRoute) {
      case 'inicio':
        return (
          <HomePage
            onNavigate={handleNavigate}
            onOpenProject={handleOpenProject}
          />
        );
      case 'importar':
        return (
          <ImportProjectPage
            onNavigate={handleNavigate}
            onOpenProject={handleOpenProject}
          />
        );
      case 'projetos':
        return (
          <ProjectsPage
            onNavigate={handleNavigate}
            selectedProjectId={selectedProjectId}
            onSelectProjectId={handleSelectProjectId}
            onOpenPython={handleOpenPython}
          />
        );
      case 'codigo-python':
        return (
          <PythonCodePage
            onNavigate={handleNavigate}
            selectedProjectId={selectedProjectId}
            onSelectProjectId={handleOpenPython}
          />
        );
      case 'publicar-github':
        return <PublishGithubPage onNavigate={handleNavigate} />;
      case 'historico':
        return <HistoryPage onNavigate={handleNavigate} />;
      case 'painel-admin':
        return currentUser?.role === 'administrator' ? (
          <AdminDashboardPage />
        ) : (
          <LoginPage onAuthenticated={setCurrentUser} />
        );
      case 'aprender-python':
        return <LearnPythonPage />;
      case 'configuracoes':
        return <SettingsPage />;
      default:
        return (
          <HomePage
            onNavigate={handleNavigate}
            onOpenProject={handleOpenProject}
          />
        );
    }
  };

  if (currentUser === undefined) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-graphite-600">Carregando sessão...</div>;
  }

  const requiresLogin = ['publicar-github', 'historico'].includes(activeRoute);
  if (requiresLogin && !currentUser) {
    return <LoginPage onAuthenticated={setCurrentUser} />;
  }

  return (
    <AppShell
      activeRoute={activeRoute}
      currentNavItem={currentNavItem}
      onSelectRoute={handleNavigate}
    >
      {renderPage()}
    </AppShell>
  );
}

export default App;
