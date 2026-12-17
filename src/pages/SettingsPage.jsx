import { Settings, Users, Cpu, GitBranch, CheckCircle2 } from 'lucide-react';
import { TEAM_INFO } from '../constants/team';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

export function SettingsPage() {
  return (
    <div>
      <PageHeader
        icon={Settings}
        title="Configurações"
        badgeText="Conta compartilhada da equipe"
        badgeVariant="purple"
        description="Preferências gerais e compartilhadas do Tech Era Studio para toda a Equipe Tech Era."
      />

      <StageNotice
        tone="lime"
        title="Uso compartilhado sem perfis individuais"
        description="O Tech Era Studio utiliza uma única conta compartilhada pela equipe. Não existem cadastros individuais de estudantes nem configurações pessoais."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader
            icon={Users}
            title="Identificação da equipe"
            subtitle="Dados do ambiente compartilhado"
            action={
              <Badge variant="lime">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} />
                Ativo
              </Badge>
            }
          />

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
              <dt className="text-xs font-medium text-graphite-600">
                Nome da equipe
              </dt>
              <dd className="mt-1 text-sm font-semibold text-graphite-900">
                {TEAM_INFO.teamName}
              </dd>
            </div>

            <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
              <dt className="text-xs font-medium text-graphite-600">
                Modelo de acesso
              </dt>
              <dd className="mt-1 text-sm font-semibold text-graphite-900">
                {TEAM_INFO.workspaceLabel}
              </dd>
            </div>
          </dl>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              icon={Cpu}
              title="Compatibilidade com SPIKE App 3"
              subtitle="Padrão de arquivos e linguagem de destino"
              action={<Badge variant="neutral">Padrão definido</Badge>}
            />

            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-border-soft bg-surface-canvas px-4 py-3">
                <dt className="text-graphite-600">Software de origem</dt>
                <dd className="font-semibold text-graphite-900">
                  {TEAM_INFO.targetSoftware}
                </dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border-soft bg-surface-canvas px-4 py-3">
                <dt className="text-graphite-600">Formato esperado</dt>
                <dd className="font-mono font-semibold text-brand-purple-700">
                  {TEAM_INFO.supportedFormat}
                </dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border-soft bg-surface-canvas px-4 py-3">
                <dt className="text-graphite-600">Linguagem gerada</dt>
                <dd className="font-mono font-semibold text-brand-purple-800">
                  {TEAM_INFO.targetLanguage}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader
              icon={GitBranch}
              title="Configurações futuras do GitHub"
              subtitle="Parâmetros compartilhados da equipe"
              action={<Badge variant="purple">Etapa futura</Badge>}
            />

            <div className="rounded-xl border border-dashed border-brand-purple-200 bg-surface-canvas p-5 text-sm leading-relaxed text-graphite-600">
              <p className="font-semibold text-graphite-900">
                Repositório e credenciais da equipe
              </p>
              <p className="mt-1.5">
                Em etapas posteriores, este painel permitirá configurar a
                organização, o repositório padrão da equipe no GitHub e as
                preferências de autenticação compartilhada do time.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
