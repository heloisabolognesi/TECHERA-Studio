import { X, Users, Cpu } from 'lucide-react';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { TEAM_INFO } from '../../constants/team';
import { TechEraLogo } from '../brand/TechEraLogo';

function NavButton({ item, isActive, onSelect }) {
  const Icon = item.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-current={isActive ? 'page' : undefined}
      title={item.description}
      className={`group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
        isActive
          ? 'bg-brand-purple-600/35 text-white ring-1 ring-inset ring-brand-purple-400/45 shadow-xs'
          : 'text-brand-purple-100/80 hover:bg-brand-purple-800/55 hover:text-white'
      }`}
    >
      {/* Left purple side indicator on active item */}
      <span
        aria-hidden="true"
        className={`absolute left-1 top-2 bottom-2 w-1 rounded-full transition-opacity ${
          isActive ? 'bg-brand-purple-300 opacity-100' : 'opacity-0'
        }`}
      />

      <Icon
        className={`h-4.5 w-4.5 shrink-0 transition-colors ${
          isActive
            ? 'text-white'
            : 'text-brand-purple-300/80 group-hover:text-white'
        }`}
        strokeWidth={1.9}
      />

      <span className="flex-1 truncate">{item.label}</span>

      {/* Small lime-green accent indicator for active workspace module */}
      {isActive && (
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-brand-lime-500 ring-2 ring-brand-lime-500/25"
        />
      )}
    </button>
  );
}

function SidebarContent({ activeRoute, onSelectRoute, onCloseMobile }) {
  const workspaceItems = NAVIGATION_ITEMS.filter(
    (item) => item.group !== 'sistema'
  );
  const adminItems = NAVIGATION_ITEMS.filter(
    (item) => item.group === 'sistema'
  );

  const handleSelect = (routeId) => {
    onSelectRoute(routeId);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <div className="flex h-full flex-col border-r border-brand-purple-800/70 bg-brand-purple-950 text-brand-purple-50">
      {/* Prominent brand header with official logo */}
      <div className="flex items-center justify-between border-b border-brand-purple-800/70 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <TechEraLogo
            size={44}
            className="ring-2 ring-brand-purple-300/35 shadow-sm"
          />
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-white">
              {TEAM_INFO.appName}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-lime-500"
              />
              <p className="truncate text-xs font-medium text-brand-purple-200">
                {TEAM_INFO.teamName}
              </p>
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar menu de navegação"
            className="rounded-lg p-1.5 text-brand-purple-200 transition-colors hover:bg-brand-purple-800 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" strokeWidth={1.9} />
          </button>
        )}
      </div>

      {/* Navigation: Main workspace vs Administrative settings */}
      <nav
        aria-label="Navegação principal"
        className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-4"
      >
        <div className="space-y-1">
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-brand-purple-300/75 uppercase">
            Espaço da equipe
          </p>

          {workspaceItems.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              isActive={activeRoute === item.id}
              onSelect={handleSelect}
            />
          ))}
        </div>

        <div className="mt-6 border-t border-brand-purple-800/70 pt-4">
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-brand-purple-300/75 uppercase">
            Administração
          </p>

          <div className="space-y-1">
            {adminItems.map((item) => (
              <NavButton
                key={item.id}
                item={item}
                isActive={activeRoute === item.id}
                onSelect={handleSelect}
              />
            ))}
          </div>
        </div>
      </nav>

      {/* Shared team footer */}
      <div className="border-t border-brand-purple-800/70 p-3.5">
        <div className="rounded-xl border border-brand-purple-800 bg-brand-purple-900/75 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-purple-700/70 text-brand-purple-100">
              <Users className="h-4 w-4" strokeWidth={1.9} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {TEAM_INFO.teamName}
              </p>
              <p className="truncate text-[11px] text-brand-purple-200/80">
                {TEAM_INFO.workspaceLabel}
              </p>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2 border-t border-brand-purple-800/80 pt-2 text-[11px] text-brand-purple-200/85">
            <Cpu className="h-3.5 w-3.5 shrink-0 text-brand-lime-400" strokeWidth={1.9} />
            <span className="truncate">
              Compatível com{' '}
              <span className="font-mono text-white">
                {TEAM_INFO.supportedFormat}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  activeRoute,
  onSelectRoute,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      {/* Persistent desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-72 lg:flex-col">
        <SidebarContent
          activeRoute={activeRoute}
          onSelectRoute={onSelectRoute}
        />
      </aside>

      {/* Responsive drawer for tablets and smaller screens */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-graphite-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Menu lateral"
            className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-xl"
          >
            <SidebarContent
              activeRoute={activeRoute}
              onSelectRoute={onSelectRoute}
              onCloseMobile={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
