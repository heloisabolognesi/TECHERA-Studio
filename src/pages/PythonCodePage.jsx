import { Code2, FileCode, Terminal } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export function PythonCodePage({ onNavigate }) {
  return (
    <div>
      <PageHeader
        icon={Code2}
        title="Código Python"
        badgeText="Estrutura da página • Em breve"
        badgeVariant="purple"
        description="Área futura para visualizar e editar o código MicroPython gerado a partir dos projetos do SPIKE App 3."
      />

      <StageNotice
        tone="purple"
        title="Visualizador e editor em construção"
        description="Nenhum conversor simulado está ativo nesta etapa. A estrutura abaixo mostra como o ambiente de código será organizado para a equipe."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Future project file list */}
        <Card>
          <CardHeader
            icon={FileCode}
            title="Arquivos do projeto"
            subtitle="Lista de arquivos .py gerados"
            action={<Badge variant="neutral">Vazio</Badge>}
          />

          <EmptyState
            icon={FileCode}
            tone="purple"
            title="Nenhum arquivo selecionado"
            description="Quando um projeto .llsp3 for convertido, seus arquivos Python aparecerão aqui para seleção."
          />
        </Card>

        {/* Future MicroPython editor area (deep blue-graphite / purple-graphite, no pure black) */}
        <Card className="lg:col-span-2">
          <CardHeader
            icon={Terminal}
            title="Área do editor MicroPython"
            subtitle="Espaço reservado para leitura e ajustes de código"
            action={<Badge variant="lime">Compatível com SPIKE</Badge>}
          />

          <div className="rounded-2xl border border-brand-purple-800/70 bg-graphite-950 p-6 text-brand-purple-50">
            <div className="mb-4 flex items-center justify-between border-b border-graphite-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-brand-lime-500" />
                <span className="font-mono text-xs text-brand-purple-100">
                  programa_equipe.py (estrutura futura)
                </span>
              </div>
              <span className="rounded-lg border border-brand-purple-700/70 bg-brand-purple-900/70 px-2.5 py-0.5 font-mono text-[11px] text-brand-purple-200">
                MicroPython
              </span>
            </div>

            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-purple-700 bg-brand-purple-900/80 text-brand-purple-200">
                <Code2 className="h-6 w-6" strokeWidth={1.8} />
              </div>
              <p className="text-sm font-semibold text-white">
                O editor de código será integrado nas próximas etapas
              </p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-brand-purple-200/85">
                Aqui os estudantes da Equipe Tech Era poderão inspecionar como
                os blocos do SPIKE App 3 foram traduzidos para MicroPython e
                fazer ajustes antes de publicar no GitHub.
              </p>

              <button
                type="button"
                onClick={() => onNavigate('aprender-python')}
                className="mt-5 rounded-xl border border-brand-purple-600/80 bg-brand-purple-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-purple-600"
              >
                Explorar a área Aprender Python
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
