import { useEffect, useState } from 'react';
import { DEFAULT_ROUTE_ID, NAVIGATION_ITEMS, getNavigationItem } from './config/navigation';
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

function decodeRouteId(rawId) {
  try { return decodeURIComponent(rawId); } catch { return rawId; }
}

function parseLocationFromHash() {
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!rawHash) return { routeId: DEFAULT_ROUTE_ID, projectId: null };
  for (const routeId of ['projetos', 'codigo-python', 'publicar-github']) {
    if (rawHash.startsWith(`${routeId}/`)) {
      return { routeId, projectId: decodeRouteId(rawHash.slice(routeId.length + 1).trim()) || null };
    }
  }
  if (VALID_ROUTE_IDS.has(rawHash)) return { routeId: rawHash, projectId: null };
  return { routeId: DEFAULT_ROUTE_ID, projectId: null };
}

export function App() {
  const initialLocation = parseLocationFromHash();
  const [activeRoute, setActiveRoute] = useState(initialLocation.routeId);
  const [selectedProjectId, setSelectedProjectId] = useState(initialLocation.projectId);
  const [currentUser, setCurrentUser] = useState(undefined);

  useEffect(() => { getCurrentUser().then(({ user }) => setCurrentUser(user || null)).catch(() => setCurrentUser(null)); }, []);
  useEffect(() => {
    const handleHashChange = () => { const parsed = parseLocationFromHash(); setActiveRoute(parsed.routeId); setSelectedProjectId(parsed.projectId); };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleNavigate = (routeId) => {
    const nextRoute = VALID_ROUTE_IDS.has(routeId) ? routeId : DEFAULT_ROUTE_ID;
    setActiveRoute(nextRoute); setSelectedProjectId(null);
    const targetHash = `#/${nextRoute}`;
    if (window.location.hash !== targetHash) window.location.hash = targetHash;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const navigateProject = (routeId, projectId) => {
    if (!projectId) return handleNavigate(routeId);
    setActiveRoute(routeId); setSelectedProjectId(projectId);
    const targetHash = `#/${routeId}/${encodeURIComponent(projectId)}`;
    if (window.location.hash !== targetHash) window.location.hash = targetHash;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const handleOpenProject = (projectId) => navigateProject('projetos', projectId);
  const handleOpenPython = (projectId) => navigateProject('codigo-python', projectId);
  const handlePublishProject = (projectId) => navigateProject('publicar-github', projectId);
  const handleSelectProjectId = (projectId) => projectId ? handleOpenProject(projectId) : handleNavigate('projetos');
  const currentNavItem = getNavigationItem(activeRoute);

  const renderPage = () => {
    switch (activeRoute) {
      case 'inicio': return <HomePage onNavigate={handleNavigate} onOpenProject={handleOpenProject} />;
      case 'importar': return <ImportProjectPage onNavigate={handleNavigate} onOpenProject={handleOpenProject} />;
      case 'projetos': return <ProjectsPage onNavigate={handleNavigate} selectedProjectId={selectedProjectId} onSelectProjectId={handleSelectProjectId} onOpenPython={handleOpenPython} onPublishProject={handlePublishProject} />;
      case 'codigo-python': return <PythonCodePage onNavigate={handleNavigate} selectedProjectId={selectedProjectId} onSelectProjectId={handleOpenPython} onPublishProject={handlePublishProject} />;
      case 'publicar-github': return <PublishGithubPage onNavigate={handleNavigate} selectedProjectId={selectedProjectId} />;
      case 'historico': return <HistoryPage onNavigate={handleNavigate} />;
      case 'painel-admin': return currentUser?.role === 'administrator' ? <AdminDashboardPage /> : <LoginPage onAuthenticated={setCurrentUser} />;
      case 'aprender-python': return <LearnPythonPage />;
      case 'configuracoes': return <SettingsPage />;
      default: return <HomePage onNavigate={handleNavigate} onOpenProject={handleOpenProject} />;
    }
  };
  if (currentUser === undefined) return <div className="flex min-h-screen items-center justify-center text-sm text-graphite-600">Carregando sessão...</div>;
  if (['publicar-github', 'historico'].includes(activeRoute) && !currentUser) return <LoginPage onAuthenticated={setCurrentUser} />;
  return <AppShell activeRoute={activeRoute} currentNavItem={currentNavItem} onSelectRoute={handleNavigate}>{renderPage()}</AppShell>;
}
export default App;
