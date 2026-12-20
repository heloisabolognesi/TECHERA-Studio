import { Menu, FileCode2, Moon, Sun } from 'lucide-react';
import { TEAM_INFO } from '../../constants/team';
import { TechEraLogo } from '../brand/TechEraLogo';
import { useTheme } from '../theme/ThemeProvider';
import { Badge } from '../ui/Badge';

export function Header({ currentNavItem, onOpenMobileMenu }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border-soft bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu de navegação"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border-soft bg-surface-canvas text-graphite-700 transition-colors hover:bg-brand-purple-50 hover:text-brand-purple-700 lg:hidden"
        >
          <Menu className="h-5 w-5" strokeWidth={1.9} />
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-graphite-900 sm:text-base">
            {currentNavItem.label}
          </p>
          <p className="hidden truncate text-xs text-graphite-600 sm:block">
            {currentNavItem.description}
          </p>
        </div>
      </div>

      {/* Right side: target software indicator & shared Tech Era Team badge */}
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          title={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border-soft bg-surface-canvas text-graphite-700 transition-colors hover:bg-brand-purple-50 hover:text-brand-purple-700"
        >
          {isDark ? <Sun className="h-4.5 w-4.5" strokeWidth={1.9} /> : <Moon className="h-4.5 w-4.5" strokeWidth={1.9} />}
        </button>

        <div className="hidden items-center gap-1.5 rounded-xl border border-border-soft bg-surface-canvas px-3 py-1.5 text-xs font-medium text-graphite-700 md:flex">
          <FileCode2 className="h-3.5 w-3.5 text-brand-purple-600" strokeWidth={1.9} />
          <span>{TEAM_INFO.targetSoftware}</span>
          <span className="font-mono text-brand-purple-700">
            ({TEAM_INFO.supportedFormat})
          </span>
        </div>

        <div
          className="flex items-center gap-2.5 rounded-xl border border-brand-purple-200 bg-brand-purple-50/80 px-3 py-1.5"
          title="Ambiente compartilhado por toda a Equipe Tech Era"
        >
          <TechEraLogo size={24} className="ring-1 ring-brand-purple-300" />
          <div className="leading-tight">
            <p className="text-xs font-semibold text-graphite-900">
              {TEAM_INFO.teamName}
            </p>
            <p className="hidden text-[10px] font-medium text-brand-purple-700 sm:block">
              Laboratório compartilhado
            </p>
          </div>
          <Badge variant="lime" className="ml-0.5 hidden xl:inline-flex">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-brand-lime-600"
            />
            Etapa 1
          </Badge>
        </div>
      </div>
    </header>
  );
}
