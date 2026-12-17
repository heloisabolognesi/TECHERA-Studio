import { History, ArrowRight } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';

export function HistoryPage({ onNavigate }) {
  return (
    <div>
      <PageHeader
        icon={History}
        title="Histórico"
        badgeText="Registro da equipe • Em preparação"
        badgeVariant="neutral"
        description="Área futura para consultar o histórico de publicações de código Python feitas pela Equipe Tech Era."
      />

      <StageNotice
        tone="purple"
        title="Acompanhamento de publicações"
        description="Nenhum registro fictício é exibido nesta etapa. Assim que a publicação no GitHub estiver conectada, o histórico real da equipe será mantido aqui."
      />

      <Card>
        <CardHeader
          icon={History}
          title="Publicações registradas"
          subtitle="Linha do tempo compartilhada da equipe"
        />

        <EmptyState
          icon={History}
          tone="purple"
          title="Nenhuma publicação no histórico"
          description="Quando os programas em MicroPython forem publicados nos repositórios da equipe, cada envio ficará registrado aqui com data, projeto e arquivos envolvidos."
          hint="Histórico compartilhado • Equipe Tech Era"
          action={
            <button
              type="button"
              onClick={() => onNavigate('publicar-github')}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-purple-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-purple-700"
            >
              <span>Ver área Publicar no GitHub</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.9} />
            </button>
          }
        />
      </Card>
    </div>
  );
}
