import {
  Home,
  Upload,
  FolderKanban,
  Code2,
  GitBranch,
  History,
  ShieldCheck,
  BookOpen,
  Settings,
} from 'lucide-react';

/**
 * Primary sidebar navigation sections in exact required order.
 * Each section maps to a dedicated page component in App.jsx.
 */
export const NAVIGATION_ITEMS = [
  {
    id: 'inicio',
    label: 'Início',
    description: 'Visão geral da plataforma e acessos rápidos',
    icon: Home,
    group: 'principal',
    status: 'active',
  },
  {
    id: 'importar',
    label: 'Importar projeto',
    description: 'Envio de arquivos .llsp3 do SPIKE App 3',
    icon: Upload,
    group: 'fluxo',
    status: 'placeholder',
  },
  {
    id: 'projetos',
    label: 'Projetos',
    description: 'Biblioteca de projetos importados pela equipe',
    icon: FolderKanban,
    group: 'fluxo',
    status: 'placeholder',
  },
  {
    id: 'codigo-python',
    label: 'Código Python',
    description: 'Visualização e edição de código MicroPython',
    icon: Code2,
    group: 'fluxo',
    status: 'placeholder',
  },
  {
    id: 'publicar-github',
    label: 'Publicar no GitHub',
    description: 'Envio de arquivos Python para os repositórios da equipe',
    icon: GitBranch,
    group: 'fluxo',
    status: 'placeholder',
  },
  {
    id: 'historico',
    label: 'Histórico',
    description: 'Registro de publicações realizadas pela equipe',
    icon: History,
    group: 'acompanhamento',
    status: 'placeholder',
  },
  {
    id: 'painel-admin',
    label: 'Painel administrativo',
    description: 'Gestão de estudantes, repositórios e integração',
    icon: ShieldCheck,
    group: 'sistema',
    status: 'active',
  },
  {
    id: 'aprender-python',
    label: 'Aprender Python',
    description: 'Trilha educacional de Python e robótica',
    icon: BookOpen,
    group: 'acompanhamento',
    status: 'placeholder',
  },
  {
    id: 'configuracoes',
    label: 'Configurações',
    description: 'Preferências compartilhadas da Equipe Tech Era',
    icon: Settings,
    group: 'sistema',
    status: 'placeholder',
  },
];

export const DEFAULT_ROUTE_ID = 'inicio';

export function getNavigationItem(routeId) {
  return (
    NAVIGATION_ITEMS.find((item) => item.id === routeId) || NAVIGATION_ITEMS[0]
  );
}
