import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileCode, GitBranch, Loader2, Send, TriangleAlert } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { fetchPublishRepositories, checkRepositoryFile, publishFile } from '../services/adminApi';
import { fetchTeamProjectMicroPython, fetchTeamProjects } from '../services/teamStorage';

export function PublishGithubPage({ selectedProjectId, onNavigate }) {
  const [repositories, setRepositories] = useState([]);
  const [project, setProject] = useState(null);
  const [generation, setGeneration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingGeneration, setLoadingGeneration] = useState(Boolean(selectedProjectId));
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [checkingFile, setCheckingFile] = useState(false);
  const [form, setForm] = useState({ repositoryId: '', branch: '', fileName: 'programa.py', commitMessage: '', content: '' });

  useEffect(() => {
    let active = true;
    Promise.all([fetchPublishRepositories(), selectedProjectId ? fetchTeamProjects() : Promise.resolve([])])
      .then(([repoPayload, projects]) => {
        if (!active) return;
        const items = repoPayload.repositories || [];
        const selected = projects.find((item) => item.id === selectedProjectId) || null;
        setRepositories(items); setProject(selected);
        if (items[0]) setForm((current) => ({ ...current, repositoryId: items[0].id, branch: items[0].branches[0] || '' }));
      })
      .catch((err) => active && setError(err.message || 'Não foi possível carregar os destinos autorizados.'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [selectedProjectId]);

  useEffect(() => {
    let active = true;
    if (!selectedProjectId) { setGeneration(null); setLoadingGeneration(false); return undefined; }
    setLoadingGeneration(true); setError('');
    fetchTeamProjectMicroPython(selectedProjectId)
      .then((payload) => { if (active) { setGeneration(payload); setForm((current) => ({ ...current, content: payload.code || '', commitMessage: current.commitMessage || `Publicar código de ${project?.metadata?.projectName || 'projeto'}` })); } })
      .catch((err) => active && setError(err.message || 'Não foi possível carregar o código MicroPython do projeto.'))
      .finally(() => active && setLoadingGeneration(false));
    return () => { active = false; };
  }, [selectedProjectId, project]);

  const selectedRepository = useMemo(() => repositories.find((item) => item.id === form.repositoryId), [repositories, form.repositoryId]);
  const blocked = generation?.status === 'blocked';
  const diagnostics = generation?.diagnostics || [];
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event) {
    event.preventDefault(); setError(''); setResult(null);
    if (blocked) { setError('A publicação está bloqueada porque a geração MicroPython foi bloqueada por um IR inválido.'); return; }
    setCheckingFile(true);
    try {
      const { file } = await checkRepositoryFile(form.repositoryId, form.branch, form.fileName);
      let overwriteConfirmed = false;
      if (file.exists) {
        overwriteConfirmed = window.confirm(`O arquivo "${form.fileName}" já existe na branch "${form.branch}".\n\nA publicação substituirá o arquivo existente. Deseja confirmar a substituição?`);
        if (!overwriteConfirmed) { setError('Publicação cancelada: a substituição do arquivo existente não foi confirmada.'); return; }
      }
      setCheckingFile(false);
      const { publication } = await publishFile({ ...form, projectId: selectedProjectId || undefined, projectName: project?.metadata?.projectName || project?.originalFileName || undefined, overwriteConfirmed });
      setResult(publication);
    } catch (err) { setError(err.message || 'Não foi possível publicar o arquivo.'); } finally { setCheckingFile(false); }
  }

  return <div className="space-y-6">
    <PageHeader icon={GitBranch} title="Publicar no GitHub" badgeText="Integração real" badgeVariant="purple" description="Revise o código gerado e envie-o a um repositório autorizado. O sucesso só é registrado após a confirmação da API do GitHub." />
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />{error}</div>}
    {result && <div className="flex items-start gap-3 rounded-xl border border-brand-lime-200 bg-brand-lime-50 px-4 py-3 text-sm text-brand-lime-900"><CheckCircle2 className="mt-0.5 h-5 w-5" /><div><p className="font-semibold">Publicação confirmada pelo GitHub.</p><p className="mt-1">{result.projectName ? `Projeto: ${result.projectName} · ` : ''}Commit: {result.githubCommitSha || 'SHA não informado'}</p>{result.githubFileUrl && <a className="font-semibold underline" href={result.githubFileUrl} target="_blank" rel="noreferrer">Abrir arquivo publicado</a>}</div></div>}
    <Card><CardHeader icon={Send} title="Novo envio" subtitle={project ? `Projeto de origem: ${project.metadata?.projectName || project.originalFileName}` : 'Selecione um projeto para carregar o código automaticamente.'} />
      {loading ? <div className="flex items-center gap-2 py-10 text-sm text-graphite-600"><Loader2 className="h-5 w-5 animate-spin" />Carregando destinos autorizados...</div> : repositories.length === 0 ? <p className="rounded-xl bg-surface-canvas p-4 text-sm text-graphite-600">Nenhum repositório foi autorizado pelo administrador.</p> : <form onSubmit={submit} className="space-y-4">
        {selectedProjectId && loadingGeneration && <div className="flex items-center gap-2 rounded-xl bg-surface-canvas p-3 text-sm text-graphite-600"><Loader2 className="h-4 w-4 animate-spin" />Carregando código MicroPython do projeto...</div>}
        {generation && generation.status !== 'complete' && <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>{blocked ? 'A geração foi bloqueada e este código não pode ser publicado.' : 'A geração é parcial. Revise os diagnósticos antes de publicar; blocos não suportados não foram inventados.'}</span></div>}
        {diagnostics.length > 0 && <div className="rounded-xl border border-amber-200 bg-white p-4"><p className="mb-2 text-sm font-bold text-graphite-900">Diagnósticos da geração ({diagnostics.length})</p><ul className="space-y-1 text-xs text-graphite-700">{diagnostics.map((item, index) => <li key={`${item.code}-${item.blockId || index}`}><strong>{item.code}:</strong> {item.message}</li>)}</ul></div>}
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Repositório<select required value={form.repositoryId} onChange={(e) => { const repo = repositories.find((item) => item.id === e.target.value); setForm((current) => ({ ...current, repositoryId: e.target.value, branch: repo?.branches[0] || '' })); }} className="mt-1.5 w-full rounded-xl border border-border-soft px-3 py-2.5"><option value="">Selecione</option>{repositories.map((repo) => <option key={repo.id} value={repo.id}>{repo.owner}/{repo.name}</option>)}</select></label><label className="text-sm font-medium">Branch<select required value={form.branch} onChange={(e) => setField('branch', e.target.value)} className="mt-1.5 w-full rounded-xl border border-border-soft px-3 py-2.5">{(selectedRepository?.branches || []).map((branch) => <option key={branch}>{branch}</option>)}</select></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Nome do arquivo<input required value={form.fileName} onChange={(e) => setField('fileName', e.target.value)} className="mt-1.5 w-full rounded-xl border border-border-soft px-3 py-2.5" /></label><label className="text-sm font-medium">Mensagem do commit<input required value={form.commitMessage} onChange={(e) => setField('commitMessage', e.target.value)} placeholder="Descreva a alteração" className="mt-1.5 w-full rounded-xl border border-border-soft px-3 py-2.5" /></label></div>
        <label className="block text-sm font-medium"><span className="flex items-center gap-2">Código MicroPython <FileCode className="h-4 w-4 text-brand-purple-600" /></span><textarea required rows="16" value={form.content} onChange={(e) => setField('content', e.target.value)} placeholder={selectedProjectId ? 'Código carregado do projeto...' : 'Selecione um projeto para carregar o código automaticamente.'} className="mt-1.5 w-full rounded-xl border border-border-soft bg-graphite-950 p-4 font-mono text-sm text-white outline-none" /></label>
        <button type="submit" disabled={checkingFile || loadingGeneration || blocked || !form.content} className="inline-flex items-center gap-2 rounded-xl bg-brand-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-purple-700 disabled:opacity-60"><Send className="h-4 w-4" />{checkingFile ? 'Verificando arquivo no GitHub...' : 'Verificar e publicar arquivo'}</button><p className="text-xs text-graphite-500"><Badge variant="neutral">{repositories.length} destino(s) autorizado(s)</Badge> Nenhum token é enviado ao navegador.</p>
      </form>}
    </Card>
  </div>;
}
