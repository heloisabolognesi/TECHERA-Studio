import { useEffect, useState } from 'react';
import {
  Upload,
  Code2,
  GitBranch,
  FolderKanban,
  Activity,
  ArrowRight,
  Cpu,
  CheckCircle2,
  Layers,
  FileArchive,
} from 'lucide-react';
import { TEAM_INFO } from '../constants/team';
import { fetchTeamProjects } from '../services/teamStorage';
import { formatFileSize, formatImportDate } from '../utils/formatters';
import { TechEraLogo } from '../components/brand/TechEraLogo';
import { HeroCircuitBackdrop } from '../components/ui/MakerPattern';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

const QUICK_ACTIONS = [
  {
    routeId: 'importar',
    title: 'Importar projeto',
    subtitle: 'Arquivo .llsp3 do SPIKE App 3',
    description:
      'Envie projetos criados no LEGO Education SPIKE App 3 para validação e análise estrutural.',
    buttonLabel: 'Acessar importação',
    statusLabel: 'Disponível agora',
    statusTone: 'lime',
    icon: Upload,
    variant: 'primary',
  },
  {
    routeId: 'codigo-python',
    title: 'Código Python',
    subtitle: 'Leitura e edição em MicroPython',
    description:
      'Inspecione a estrutura onde o código MicroPython convertido será revisado e ajustado pela equipe.',
    buttonLabel: 'Acessar código Python',
    statusLabel: 'Próxima etapa',
    statusTone: 'purple',
    icon: Code2,
    variant: 'deepPurple',
  },
  {
    routeId: 'publicar-github',
    title: 'Publicar no GitHub',
    subtitle: 'Repositórios da Equipe Tech Era',
    description:
      'Conheça o espaço dedicado ao envio organizado de arquivos Python para o repositório compartilhado.',
    buttonLabel: 'Acessar publicação',
    statusLabel: 'Etapa futura',
    statusTone: 'purple',
    icon: GitBranch,
    variant: 'primary',
  },
];

const PIPELINE_MODULES = [
  {
    step: '01',
    title: 'Importar .llsp3',
    detail: 'Projetos salvos no LEGO Education SPIKE App 3 para Windows',
  },
  {
    step: '02',
    title: 'Converter para MicroPython',
    detail: 'Tradução estruturada dos blocos para leitura e edição',
  },
  {
    step: '03',
    title: 'Publicar no GitHub',
    detail: 'Versionamento e colaboração nos repositórios da equipe',
  },
];

export function HomePage({ onNavigate, onOpenProject }) {
  const [recentProjects, setRecentProjects] = useState([]);

  useEffect(() => {
    let cancelled = false;
    fetchTeamProjects()
      .then((list) => {
        if (!cancelled) {
          setRecentProjects(list.slice(0, 3));
        }
      })
      .catch(() => {
        // Keep clean empty state if backend is not reachable on initial render
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-7">
      {/* Deep purple maker-lab hero section */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-purple-700/60 bg-brand-purple-900 p-6 text-white shadow-[0_12px_32px_rgba(44,30,74,0.14)] sm:p-8">
        <HeroCircuitBackdrop />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            {/* Visible Tech Era Team branding */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-brand-purple-600/80 bg-brand-purple-950/70 py-1 pr-3.5 pl-1.5">
                <TechEraLogo
                  size={34}
                  className="ring-2 ring-brand-purple-300/50"
                />
                <span className="text-xs font-semibold tracking-wide text-white">
                  {TEAM_INFO.teamName}
                </span>
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-brand-lime-500"
                />
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-purple-500/50 bg-brand-purple-800/70 px-3 py-1 text-xs font-medium text-brand-purple-100">
                <Cpu
                  className="h-3.5 w-3.5 text-brand-lime-400"
                  strokeWidth={1.9}
                />
                {TEAM_INFO.targetSoftware}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Construa. Programe. Compartilhe.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-brand-purple-100 sm:text-base">
              O espaço de trabalho da{' '}
              <span className="font-semibold text-white">
                {TEAM_INFO.teamName}
              </span>{' '}
              para transformar projetos do {TEAM_INFO.targetSoftware} em código,
              documentação e colaboração.
            </p>
          </div>

          {/* High-contrast light status panel */}
          <div className="shrink-0 rounded-2xl border border-brand-purple-200/80 bg-white/95 p-5 text-graphite-900 shadow-sm lg:w-80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-brand-purple-700 uppercase">
                <Layers className="h-4 w-4" strokeWidth={1.9} />
                Laboratório digital
              </div>
              <Badge variant="lime">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
                Importação ativa
              </Badge>
            </div>

            <p className="mt-2.5 text-sm font-bold text-graphite-900">
              Etapa 2: Importação e análise .llsp3
            </p>
            <p className="mt-1 text-xs leading-relaxed text-graphite-600">
              Já é possível enviar arquivos{' '}
              <code className="rounded bg-brand-purple-50 px-1.5 py-0.5 font-mono text-brand-purple-800">
                {TEAM_INFO.supportedFormat}
              </code>
              , validar sua estrutura com segurança e salvá-los na biblioteca da
              equipe.
            </p>
          </div>
        </div>

        {/* Easy-to-scan modular pipeline steps */}
        <div className="relative z-10 mt-7 grid gap-3 border-t border-brand-purple-700/70 pt-6 sm:grid-cols-3">
          {PIPELINE_MODULES.map((item) => (
            <div
              key={item.step}
              className="group rounded-2xl border border-brand-purple-700/70 bg-brand-purple-950/65 p-4 transition-colors hover:border-brand-purple-500/80"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-purple-600 font-mono text-xs font-bold text-white ring-1 ring-brand-purple-400/50">
                    {item.step}
                  </span>
                  <h2 className="text-sm font-semibold text-white">
                    {item.title}
                  </h2>
                </div>
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-brand-lime-500"
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-brand-purple-200/90">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Quick access cards */}
      <section aria-labelledby="acesso-rapido-titulo">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="acesso-rapido-titulo"
              className="text-base font-bold text-graphite-900 sm:text-lg"
            >
              Acesso rápido
            </h2>
            <p className="text-sm text-graphite-600">
              Navegue pelas etapas principais preparadas para os projetos de
              robótica da equipe.
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {QUICK_ACTIONS.map((card) => {
            const Icon = card.icon;
            const isDeepPurple = card.variant === 'deepPurple';

            return (
              <Card
                key={card.routeId}
                className="group relative flex flex-col justify-between overflow-hidden transition-all hover:-translate-y-0.5 hover:border-brand-purple-300 hover:shadow-[0_8px_22px_rgba(94,67,148,0.09)]"
              >
                <div
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 ${
                    isDeepPurple ? 'bg-brand-purple-800' : 'bg-brand-purple-600'
                  }`}
                />

                <div className="pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                        isDeepPurple
                          ? 'border-brand-purple-300 bg-brand-purple-100 text-brand-purple-800'
                          : 'border-brand-purple-200 bg-brand-purple-50 text-brand-purple-600'
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.9} />
                    </div>

                    <Badge
                      variant={
                        card.statusTone === 'lime' ? 'lime' : 'purpleSoft'
                      }
                    >
                      {card.statusTone === 'lime' && (
                        <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
                      )}
                      {card.statusLabel}
                    </Badge>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-graphite-900">
                    {card.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-brand-purple-700">
                    {card.subtitle}
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-graphite-600">
                    {card.description}
                  </p>
                </div>

                <div className="mt-5 border-t border-border-soft pt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(card.routeId)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-brand-purple-500 focus-visible:ring-offset-2 ${
                      isDeepPurple
                        ? 'bg-brand-purple-800 hover:bg-brand-purple-900 active:bg-brand-purple-950'
                        : 'bg-brand-purple-600 hover:bg-brand-purple-700 active:bg-brand-purple-800'
                    }`}
                  >
                    <span>{card.buttonLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={1.9}
                    />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Recent projects and recent activity (real stored data or honest empty states) */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={FolderKanban}
            title="Projetos recentes"
            subtitle="Arquivos .llsp3 importados pela Equipe Tech Era"
            action={
              <button
                type="button"
                onClick={() => onNavigate('projetos')}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-brand-purple-700 transition-colors hover:bg-brand-purple-50 hover:text-brand-purple-800"
              >
                Ver todos
              </button>
            }
          />

          {recentProjects.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              tone="purple"
              title="Nenhum projeto importado ainda"
              description="Envie um arquivo .llsp3 na área Importar projeto para começar a montar a biblioteca da equipe."
              hint="Formato esperado: .llsp3 (SPIKE App 3)"
            />
          ) : (
            <ul className="space-y-2.5">
              {recentProjects.map((proj) => (
                <li key={proj.id}>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenProject
                        ? onOpenProject(proj.id)
                        : onNavigate('projetos')
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-border-soft bg-surface-canvas px-4 py-3 text-left transition-colors hover:border-brand-purple-300 hover:bg-white"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FileArchive className="h-4.5 w-4.5 shrink-0 text-brand-purple-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-graphite-900">
                          {proj.metadata?.projectName || proj.originalFileName}
                        </p>
                        <p className="truncate font-mono text-xs text-graphite-600">
                          {proj.originalFileName} •{' '}
                          {formatFileSize(proj.fileSize)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        proj.analysisStatus === 'complete' ? 'lime' : 'purpleSoft'
                      }
                    >
                      {proj.analysisStatus === 'complete'
                        ? 'Analisado'
                        : 'Parcial'}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={Activity}
            title="Atividade recente"
            subtitle="Importações e análises registradas pela equipe"
            action={
              <button
                type="button"
                onClick={() => onNavigate('historico')}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-brand-purple-700 transition-colors hover:bg-brand-purple-50 hover:text-brand-purple-800"
              >
                Ver histórico
              </button>
            }
          />

          {recentProjects.length === 0 ? (
            <EmptyState
              icon={Activity}
              tone="lime"
              title="Nenhuma atividade registrada"
              description="Ainda não existem importações ou publicações registradas nesta conta compartilhada."
              hint="Os registros reais da equipe aparecerão aqui"
            />
          ) : (
            <ul className="space-y-2.5">
              {recentProjects.map((proj) => (
                <li
                  key={proj.id}
                  className="flex items-start gap-3 rounded-xl border border-border-soft bg-surface-canvas px-4 py-3"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-lime-500"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-graphite-900">
                      Projeto{' '}
                      <span className="font-semibold">
                        {proj.metadata?.projectName || proj.originalFileName}
                      </span>{' '}
                      importado
                    </p>
                    <p className="mt-0.5 text-xs text-graphite-600">
                      {proj.analysisStatusLabel} •{' '}
                      {formatImportDate(proj.importedAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
