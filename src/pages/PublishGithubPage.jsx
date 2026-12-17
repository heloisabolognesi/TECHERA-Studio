import { GitBranch, FolderGit2, ShieldCheck, ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export function PublishGithubPage({ onNavigate }) {
  return (
    <div>
      <PageHeader
        icon={GitBranch}
        title="Publicar no GitHub"
        badgeText="Estrutura da página • Em breve"
        badgeVariant="purple"
        description="Área futura para enviar arquivos Python da equipe diretamente para os repositórios compartilhados no GitHub."
      />

      <StageNotice
        tone="purple"
        title="Integração com o GitHub prevista para etapa futura"
        description="Nenhuma conexão com a API do GitHub está ativa neste momento. Esta tela define a estrutura para envio organizado e seguro dos programas da Equipe Tech Era."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            icon={FolderGit2}
            title="Repositório compartilhado da equipe"
            subtitle="Destino dos arquivos Python publicados"
            action={<Badge variant="neutral">Não conectado</Badge>}
          />

          <EmptyState
            icon={FolderGit2}
            tone="purple"
            title="Nenhum repositório configurado"
            description="Quando a integração oficial com o GitHub for implementada, a equipe definirá o repositório e a ramificação padrão em Configurações."
            action={
              <button
                type="button"
                onClick={() => onNavigate('configuracoes')}
                className="inline-flex items-center gap-2 rounded-xl border border-brand-purple-200 bg-brand-purple-50 px-3.5 py-2 text-xs font-semibold text-brand-purple-800 transition-colors hover:bg-brand-purple-100"
              >
                <span>Ver área de Configurações</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.9} />
              </button>
            }
          />
        </Card>

        <Card>
          <CardHeader
            icon={ShieldCheck}
            title="Preparação para publicação"
            subtitle="Etapas previstas antes de enviar ao GitHub"
            action={<Badge variant="lime">Fluxo planejado</Badge>}
          />

          <ul className="space-y-3 text-sm text-graphite-700">
            <li className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <p className="font-semibold text-graphite-900">
                1. Selecionar arquivos Python prontos
              </p>
              <p className="mt-1 text-xs text-graphite-600">
                Escolha quais arquivos gerados e revisados serão incluídos no
                envio da equipe.
              </p>
            </li>
            <li className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <p className="font-semibold text-graphite-900">
                2. Descrever a alteração realizada
              </p>
              <p className="mt-1 text-xs text-graphite-600">
                Um resumo claro ajuda toda a equipe a entender o que mudou no
                código do robô.
              </p>
            </li>
            <li className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <p className="font-semibold text-graphite-900">
                3. Registrar no Histórico da equipe
              </p>
              <p className="mt-1 text-xs text-graphite-600">
                Cada publicação bem-sucedida ficará documentada na aba
                Histórico.
              </p>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
