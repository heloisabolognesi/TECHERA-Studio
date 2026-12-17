import { BookOpen, Cpu, Code2, Compass, GitBranch } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StageNotice } from '../components/ui/StageNotice';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

const PLANNED_MODULES = [
  {
    icon: Code2,
    moduleNumber: '01',
    title: 'Fundamentos de Python',
    badge: 'Módulo planejado',
    description:
      'Conceitos essenciais apresentados de forma clara para estudantes: variáveis, condições, laços de repetição e funções.',
  },
  {
    icon: Cpu,
    moduleNumber: '02',
    title: 'Do bloco ao MicroPython',
    badge: 'Módulo planejado',
    description:
      'Comparação prática entre blocos do LEGO Education SPIKE App 3 e os comandos equivalentes em MicroPython.',
  },
  {
    icon: Compass,
    moduleNumber: '03',
    title: 'Motores, sensores e navegação',
    badge: 'Módulo planejado',
    description:
      'Controle de portas, velocidade, sensor de cor, sensor ultrassônico e uso do giroscópio do Hub SPIKE.',
  },
  {
    icon: GitBranch,
    moduleNumber: '04',
    title: 'Organização de código e GitHub',
    badge: 'Módulo planejado',
    description:
      'Boas práticas para dar nomes claros aos arquivos, comentar soluções do robô e colaborar com toda a equipe.',
  },
];

export function LearnPythonPage() {
  return (
    <div>
      <PageHeader
        icon={BookOpen}
        title="Aprender Python"
        badgeText="Área educacional • Em breve"
        badgeVariant="purple"
        description="Espaço educacional para os integrantes da Equipe Tech Era aprenderem Python e programação aplicada à robótica."
      />

      <StageNotice
        tone="lime"
        title="Trilha educacional em preparação"
        description="Esta seção reúne a estrutura dos conteúdos que serão adicionados nas próximas etapas para ajudar a equipe a fazer a transição dos blocos para o MicroPython."
      />

      <div className="grid gap-5 md:grid-cols-2">
        {PLANNED_MODULES.map((module) => {
          const Icon = module.icon;

          return (
            <Card
              key={module.title}
              className="relative flex flex-col justify-between overflow-hidden transition-colors hover:border-brand-purple-300"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1 bg-brand-purple-600/80"
              />

              <div className="pt-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-purple-200 bg-brand-purple-50 text-brand-purple-700">
                      <Icon className="h-5 w-5" strokeWidth={1.9} />
                    </div>
                    <span className="font-mono text-xs font-semibold text-brand-purple-700">
                      Trilha {module.moduleNumber}
                    </span>
                  </div>

                  <Badge variant="purpleSoft">{module.badge}</Badge>
                </div>

                <h2 className="mt-4 text-base font-bold text-graphite-900">
                  {module.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-graphite-600">
                  {module.description}
                </p>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
