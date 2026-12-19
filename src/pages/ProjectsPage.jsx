import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FolderKanban,
  Code2,
  ArrowLeft,
  ArrowRight,
  FileArchive,
  Trash2,
  Eye,
  Loader2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Blocks,
  Layers,
} from 'lucide-react';
import {
  fetchTeamProjectById,
  fetchTeamProjects,
  removeTeamProject,
} from '../services/teamStorage';
import { formatFileSize, formatImportDate } from '../utils/formatters';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ProjectImportSummary } from '../components/projects/ProjectImportSummary';
import { ProjectAnalysisView } from '../components/projects/ProjectAnalysisView';

export function ProjectsPage({
  onNavigate,
  selectedProjectId,
  onSelectProjectId,
  onOpenPython,
  onPublishProject,
}) {
  const [projects, setProjects] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState(null);

  const [detailedProject, setDetailedProject] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const detailRequestRef = useRef(0);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadProjects = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const list = await fetchTeamProjects();
      setProjects(list);
    } catch (err) {
      setListError(
        err?.message || 'Não foi possível carregar os projetos da equipe.'
      );
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const loadSelectedProjectDetail = useCallback(async (projectId) => {
    const requestId = detailRequestRef.current + 1;
    detailRequestRef.current = requestId;

    if (!projectId) {
      setDetailedProject(null);
      setDetailError(null);
      setLoadingDetail(false);
      return;
    }

    setLoadingDetail(true);
    setDetailError(null);
    try {
      const proj = await fetchTeamProjectById(projectId);
      if (detailRequestRef.current !== requestId) return;
      setDetailedProject(proj);
    } catch (err) {
      if (detailRequestRef.current !== requestId) return;
      setDetailedProject(null);
      setDetailError(
        err?.message ||
          'Não foi possível carregar a análise completa deste projeto.'
      );
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadSelectedProjectDetail(selectedProjectId);
  }, [selectedProjectId, loadSelectedProjectDetail]);

  const handleDelete = async (projectId) => {
    setDeletingId(projectId);
    setListError(null);
    try {
      await removeTeamProject(projectId);
      setConfirmDeleteId(null);
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      if (selectedProjectId === projectId) {
        setDetailedProject(null);
        onSelectProjectId?.(null);
      }
    } catch (err) {
      setListError(err?.message || 'Não foi possível remover o projeto.');
    } finally {
      setDeletingId(null);
    }
  };

  // Detailed view when a project ID is selected (e.g., #/projetos/<id>)
  if (selectedProjectId) {
    const projectTitle =
      detailedProject?.metadata?.projectName ||
      detailedProject?.originalFileName ||
      'Detalhes do projeto';

    return (
      <div className="space-y-6">
        <PageHeader
          icon={FolderKanban}
          title={projectTitle}
          badgeText={
            detailedProject
              ? detailedProject.analysisStatus === 'complete'
                ? 'Estrutura completa'
                : 'Análise parcial'
              : 'Análise do projeto'
          }
          badgeVariant={
            detailedProject?.analysisStatus === 'complete' ? 'lime' : 'purple'
          }
          description="Visualização detalhada da estrutura interna e da representação intermediária normalizada do projeto."
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectProjectId?.(null)}
            className="inline-flex items-center gap-2 rounded-xl border border-brand-purple-200 bg-white px-4 py-2 text-xs font-semibold text-brand-purple-800 transition-colors hover:bg-brand-purple-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar para a lista de projetos</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('importar')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-purple-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-purple-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Importar outro projeto</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPython?.(selectedProjectId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-purple-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-purple-800 transition-colors hover:bg-brand-purple-50"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Abrir código Python</span>
          </button>
          <button
            type="button"
            onClick={() => onPublishProject?.(selectedProjectId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-purple-200 bg-white px-3.5 py-2 text-xs font-semibold text-brand-purple-800 transition-colors hover:bg-brand-purple-50"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Publicar no GitHub</span>
          </button>
        </div>

        {loadingDetail ? (
          <Card>
            <div className="flex items-center justify-center gap-3 py-14 text-sm font-medium text-graphite-600">
              <Loader2 className="h-5 w-5 animate-spin text-brand-purple-600" />
              <span>Carregando análise completa do projeto...</span>
            </div>
          </Card>
        ) : detailError ? (
          <Card>
            <div
              role="alert"
              className="flex flex-col items-center justify-center py-8 text-center"
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-red-600">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h2 className="text-base font-bold text-graphite-900">
                Não foi possível abrir o projeto
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-graphite-600">
                {detailError}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectProjectId?.(null)}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-purple-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Ir para a lista de projetos</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadSelectedProjectDetail(selectedProjectId)}
                  className="rounded-xl border border-border-soft bg-white px-4 py-2 text-xs font-semibold text-graphite-700 hover:bg-surface-canvas"
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          </Card>
        ) : detailedProject ? (
          <div className="space-y-6">
            <StageNotice
              tone="lime"
              title="Arquivo original preservado e estrutura de blocos mapeada"
              description="Inspecione o resumo do pacote, alvos, pilhas de execução, blocos, extensões, variáveis e procedimentos personalizados abaixo. A geração MicroPython usa o IR persistido e mantém diagnósticos explícitos."
            />

            <Card>
              <CardHeader
                icon={FileArchive}
                title="Resumo da importação e arquivos do pacote"
                subtitle={detailedProject.originalFileName}
                action={
                  <Badge
                    variant={
                      detailedProject.analysisStatus === 'complete'
                        ? 'lime'
                        : 'purple'
                    }
                  >
                    {detailedProject.analysisStatus === 'complete'
                      ? 'Estrutura completa'
                      : 'Análise parcial'}
                  </Badge>
                }
              />

              <ProjectImportSummary project={detailedProject} />
            </Card>

            <Card>
              <CardHeader
                icon={Blocks}
                title="Interpretação estrutural e blocos"
                subtitle="Representação intermediária normalizada (IR) do projeto"
                action={
                  detailedProject.interpretation?.interpreted ? (
                    <Badge variant="purpleSoft">
                      IR v{detailedProject.interpretation.irVersion}
                    </Badge>
                  ) : null
                }
              />

              <ProjectAnalysisView
                key={detailedProject.id}
                interpretation={detailedProject.interpretation}
              />
            </Card>
          </div>
        ) : null}
      </div>
    );
  }

  // Projects list view (#/projetos)
  return (
    <div className="space-y-6">
      <PageHeader
        icon={FolderKanban}
        title="Projetos"
        badgeText={
          projects.length > 0
            ? `${projects.length} ${projects.length === 1 ? 'projeto salvo' : 'projetos salvos'}`
            : 'Biblioteca da equipe'
        }
        badgeVariant={projects.length > 0 ? 'lime' : 'purple'}
        description="Biblioteca compartilhada dos arquivos .llsp3 importados e interpretados pela Equipe Tech Era."
      />

      {listError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
            <span>{listError}</span>
          </div>
          <button
            type="button"
            onClick={loadProjects}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {loadingList ? (
        <Card>
          <div className="flex items-center justify-center gap-3 py-12 text-sm font-medium text-graphite-600">
            <Loader2 className="h-5 w-5 animate-spin text-brand-purple-600" />
            <span>Carregando projetos da equipe...</span>
          </div>
        </Card>
      ) : projects.length === 0 ? (
        <Card>
          <CardHeader
            icon={FolderKanban}
            title="Projetos importados"
            subtitle="Nenhum arquivo .llsp3 salvo até o momento"
          />

          <EmptyState
            icon={FolderKanban}
            tone="purple"
            title="Ainda não há projetos importados"
            description="Envie um arquivo .llsp3 exportado do LEGO Education SPIKE App 3 para iniciar a biblioteca compartilhada da Equipe Tech Era."
            hint="Os arquivos originais são preservados para futura conversão em MicroPython"
            action={
              <button
                type="button"
                onClick={() => onNavigate('importar')}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-purple-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-purple-700"
              >
                <span>Importar primeiro projeto</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.9} />
              </button>
            }
          />
        </Card>
      ) : (
        <Card>
          <CardHeader
            icon={FolderKanban}
            title={`Biblioteca da equipe (${projects.length})`}
            subtitle="Clique em qualquer projeto para abrir sua análise completa"
            action={
              <button
                type="button"
                onClick={() => onNavigate('importar')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-purple-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-purple-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Importar projeto</span>
              </button>
            }
          />

          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((project) => {
              const isComplete = project.analysisStatus === 'complete';
              const displayName =
                project.metadata?.projectName || project.originalFileName;
              const programCount =
                typeof project.analysisSummary?.programCount === 'number'
                  ? project.analysisSummary.programCount
                  : null;
              const blockCount =
                typeof project.analysisSummary?.blockCount === 'number'
                  ? project.analysisSummary.blockCount
                  : null;

              return (
                <div
                  key={project.id}
                  className="flex flex-col justify-between rounded-2xl border border-border-soft bg-surface-canvas p-4 transition-colors hover:border-brand-purple-300 hover:bg-white"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectProjectId?.(project.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <FileArchive className="h-4.5 w-4.5 shrink-0 text-brand-purple-600" />
                          <h3 className="truncate text-sm font-bold text-graphite-900">
                            {displayName}
                          </h3>
                        </div>
                        <p className="mt-1 truncate font-mono text-xs text-graphite-600">
                          {project.originalFileName}
                        </p>
                      </button>

                      <Badge variant={isComplete ? 'lime' : 'purple'}>
                        {isComplete ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            Analisado
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-3 w-3" />
                            Parcial
                          </>
                        )}
                      </Badge>
                    </div>

                    <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl border border-border-soft bg-white px-3 py-2">
                        <span className="text-[11px] text-graphite-500">
                          Data da importação
                        </span>
                        <p className="mt-0.5 font-semibold text-graphite-900">
                          {formatImportDate(project.importedAt)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border-soft bg-white px-3 py-2">
                        <span className="text-[11px] text-graphite-500">
                          Tamanho
                        </span>
                        <p className="mt-0.5 font-semibold text-graphite-900">
                          {formatFileSize(project.fileSize)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border-soft bg-white px-3 py-2">
                        <span className="flex items-center gap-1 text-[11px] text-graphite-500">
                          <Layers className="h-3 w-3 text-brand-purple-600" />
                          Programas
                        </span>
                        <p className="mt-0.5 font-semibold text-graphite-900">
                          {programCount !== null
                            ? programCount
                            : 'Não identificado'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border-soft bg-white px-3 py-2">
                        <span className="flex items-center gap-1 text-[11px] text-graphite-500">
                          <Blocks className="h-3 w-3 text-brand-purple-600" />
                          Blocos
                        </span>
                        <p className="mt-0.5 font-semibold text-graphite-900">
                          {blockCount !== null
                            ? blockCount
                            : 'Não identificado'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-soft pt-3">
                    <button
                      type="button"
                      onClick={() => onSelectProjectId?.(project.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-purple-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-purple-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Abrir análise</span>
                    </button>

                    {confirmDeleteId === project.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === project.id}
                          onClick={() => handleDelete(project.id)}
                          className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {deletingId === project.id
                            ? 'Removendo...'
                            : 'Confirmar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-border-soft bg-white px-2.5 py-1.5 text-xs font-medium text-graphite-700 hover:bg-surface-canvas"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(project.id)}
                        aria-label={`Remover ${displayName}`}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-graphite-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
