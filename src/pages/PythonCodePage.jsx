import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  FileCode,
  Loader2,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import {
  fetchTeamProjectMicroPython,
  fetchTeamProjects,
} from '../services/teamStorage';

const STATUS_LABELS = {
  complete: 'Tradução concluída.',
  partial: 'Tradução parcial.',
  blocked: 'Não foi possível gerar o código.',
};

function statusVariant(status) {
  return status === 'complete' ? 'lime' : status === 'partial' ? 'purple' : 'neutral';
}

export function PythonCodePage({ onNavigate, selectedProjectId, onSelectProjectId, onPublishProject }) {
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectError, setProjectError] = useState(null);
  const [generation, setGeneration] = useState(null);
  const [loadingGeneration, setLoadingGeneration] = useState(false);
  const [generationError, setGenerationError] = useState(null);

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    setProjectError(null);
    try {
      setProjects(await fetchTeamProjects());
    } catch (error) {
      setProjectError(error?.message || 'Não foi possível carregar os projetos.');
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const loadGeneration = useCallback(async (projectId) => {
    if (!projectId) {
      setGeneration(null);
      return;
    }
    setLoadingGeneration(true);
    setGenerationError(null);
    try {
      setGeneration(await fetchTeamProjectMicroPython(projectId));
    } catch (error) {
      setGeneration(null);
      setGenerationError(error?.message || 'Não foi possível gerar o código.');
    } finally {
      setLoadingGeneration(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadGeneration(selectedProjectId);
  }, [selectedProjectId, loadGeneration]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const projectName = selectedProject?.metadata?.projectName || selectedProject?.originalFileName;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Code2}
        title="Código Python"
        badgeText={selectedProjectId ? 'Gerador MicroPython' : 'Selecione um projeto'}
        badgeVariant="purple"
        description="Visualize a tradução determinística do IR v1.0. O código não é executado nem enviado a um Hub físico."
      />

      <StageNotice
        tone="purple"
        title="Geração segura baseada no registro semântico"
        description="Somente blocos com mapeamento verified são traduzidos. Blocos parciais, desconhecidos ou não suportados permanecem visíveis nos diagnósticos."
      />

      <div className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <Card padding="sm">
          <CardHeader
            icon={FileCode}
            title="Projetos importados"
            subtitle="Escolha um IR persistido"
            action={<button type="button" onClick={loadProjects} className="rounded-lg p-1.5 text-graphite-500 hover:bg-surface-canvas" aria-label="Atualizar projetos"><RefreshCw className="h-4 w-4" /></button>}
          />
          {loadingProjects ? (
            <div className="flex items-center gap-2 py-8 text-sm text-graphite-600"><Loader2 className="h-4 w-4 animate-spin" />Carregando...</div>
          ) : projectError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">{projectError}</div>
          ) : projects.length === 0 ? (
            <EmptyState icon={FileCode} tone="purple" title="Nenhum projeto importado" description="Importe um arquivo .llsp3 para gerar seu código." action={<button type="button" onClick={() => onNavigate('importar')} className="rounded-xl bg-brand-purple-600 px-3 py-2 text-xs font-semibold text-white">Importar projeto</button>} />
          ) : (
            <div className="space-y-2">
              {projects.map((project) => {
                const name = project.metadata?.projectName || project.originalFileName;
                const selected = project.id === selectedProjectId;
                return <button key={project.id} type="button" onClick={() => onSelectProjectId?.(project.id)} className={`w-full rounded-xl border px-3 py-3 text-left transition-colors ${selected ? 'border-brand-purple-400 bg-brand-purple-50' : 'border-border-soft bg-white hover:border-brand-purple-200'}`}><p className="truncate text-sm font-semibold text-graphite-900">{name}</p><p className="mt-1 truncate font-mono text-[11px] text-graphite-500">{project.originalFileName}</p></button>;
              })}
            </div>
          )}
        </Card>

        <Card padding="sm">
          <CardHeader icon={Code2} title={projectName || 'Código MicroPython'} subtitle={selectedProjectId ? 'Resultado da geração a partir do IR v1.0' : 'Nenhum projeto selecionado'} action={generation && <Badge variant={statusVariant(generation.status)}>{STATUS_LABELS[generation.status]}</Badge>} />
          {!selectedProjectId ? (
            <EmptyState icon={Code2} tone="purple" title="Selecione um projeto" description="O código gerado e seus diagnósticos aparecerão aqui." />
          ) : loadingGeneration ? (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-graphite-600"><Loader2 className="h-5 w-5 animate-spin text-brand-purple-600" />Gerando código a partir do IR persistido...</div>
          ) : generationError ? (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertCircle className="h-5 w-5 shrink-0" />{generationError}</div>
          ) : generation ? (
            <div className="space-y-5">
              {generation.status !== 'complete' && <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>{generation.status === 'partial' ? 'Existem blocos não suportados.' : STATUS_LABELS.blocked} O resultado abaixo não deve ser tratado como programa totalmente executável.</span></div>}
              {generation.status === 'complete' && <div className="flex items-center gap-2 rounded-xl border border-brand-lime-200 bg-brand-lime-50 p-3 text-xs text-brand-lime-900"><CheckCircle2 className="h-4 w-4" />Tradução concluída sem diagnósticos.</div>}
              <pre className="max-h-[34rem] overflow-auto rounded-2xl border border-brand-purple-800/70 bg-graphite-950 p-5 font-mono text-xs leading-6 text-brand-purple-50"><code>{generation.code}</code></pre>
              <button type="button" onClick={() => onPublishProject?.(selectedProjectId)} disabled={generation.status === 'blocked'} className="rounded-xl bg-brand-purple-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-purple-700 disabled:opacity-50">Revisar e publicar no GitHub</button>
              <div className="grid gap-4 sm:grid-cols-3"><div className="rounded-xl bg-surface-canvas p-3"><p className="text-[11px] text-graphite-500">Blocos traduzidos</p><p className="mt-1 text-lg font-bold text-graphite-900">{generation.summary?.translatedBlockCount ?? generation.translatedBlocks?.length ?? 0}</p></div><div className="rounded-xl bg-surface-canvas p-3"><p className="text-[11px] text-graphite-500">Diagnósticos</p><p className="mt-1 text-lg font-bold text-graphite-900">{generation.summary?.diagnosticCount ?? generation.diagnostics?.length ?? 0}</p></div><div className="rounded-xl bg-surface-canvas p-3"><p className="text-[11px] text-graphite-500">Importações</p><p className="mt-1 text-lg font-bold text-graphite-900">{generation.imports?.length ?? 0}</p></div></div>
              <div className="grid gap-4 md:grid-cols-2"><div className="rounded-xl border border-border-soft bg-white p-4"><h3 className="mb-2 text-sm font-bold text-graphite-900">Blocos traduzidos</h3>{generation.translatedBlocks?.length ? <ul className="space-y-1 font-mono text-[11px] text-graphite-600">{generation.translatedBlocks.map((block) => <li key={block.blockId}>{block.blockId} · {block.opcode}</li>)}</ul> : <p className="text-xs text-graphite-600">Nenhum bloco foi traduzido.</p>}</div><div className="rounded-xl border border-border-soft bg-white p-4"><h3 className="mb-2 text-sm font-bold text-graphite-900">Importações deduplicadas</h3>{generation.imports?.length ? <ul className="space-y-1 font-mono text-[11px] text-graphite-600">{generation.imports.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="text-xs text-graphite-600">Nenhuma importação necessária.</p>}</div></div>
              <div><h3 className="mb-2 text-sm font-bold text-graphite-900">Diagnósticos</h3>{generation.diagnostics?.length ? <div className="space-y-2">{generation.diagnostics.map((diagnostic, index) => <div key={`${diagnostic.code}-${diagnostic.blockId || index}`} className="rounded-xl border border-border-soft bg-surface-canvas p-3 text-xs"><p className="font-semibold text-graphite-900">{diagnostic.message}</p><p className="mt-1 font-mono text-[11px] text-graphite-500">{diagnostic.code}{diagnostic.blockId ? ` · bloco ${diagnostic.blockId}` : ''}{diagnostic.opcode ? ` · ${diagnostic.opcode}` : ''}</p>{diagnostic.missingInformation?.length > 0 && <p className="mt-1 text-graphite-600">Ausente: {diagnostic.missingInformation.join(' ')}</p>}</div>)}</div> : <p className="text-xs text-graphite-600">Nenhum diagnóstico.</p>}</div>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
