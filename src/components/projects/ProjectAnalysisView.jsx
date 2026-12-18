import { useMemo, useState } from 'react';
import {
  Blocks,
  Cpu,
  ChevronDown,
  ChevronRight,
  Search,
  Filter,
  GitFork,
  Layers,
  Puzzle,
  Variable,
  Radio,
  AlertTriangle,
  CheckCircle2,
  ListTree,
  Box,
} from 'lucide-react';
import {
  getSupportStatusMeta,
  translateStackKind,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function ExecutionNodeTree({ node, depth = 0 }) {
  const safeNode = asObject(node);
  const [expanded, setExpanded] = useState(depth < 1);
  const statusMeta = getSupportStatusMeta(safeNode.supportStatus);

  const inputEntries = Object.entries(asObject(safeNode.inputs));
  const fieldEntries = Object.entries(asObject(safeNode.fields));
  const hasChildren = inputEntries.some(
    ([, val]) => asArray(val?.connectedChain).length > 0
  );

  return (
    <div
      className={`${depth > 0 ? 'mt-2 border-l-2 border-brand-purple-200 pl-3' : ''}`}
    >
      <div className="rounded-xl border border-border-soft bg-white p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="rounded p-0.5 text-graphite-600 hover:bg-brand-purple-50 hover:text-brand-purple-700"
                aria-label={expanded ? 'Recolher entradas' : 'Expandir entradas'}
              >
                {expanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand-purple-400" />
            )}

            <code className="truncate font-mono font-semibold text-graphite-900">
              {safeNode.opcode || 'Opcode não identificado'}
            </code>
            <span className="font-mono text-[10px] text-graphite-500">
              #{safeNode.blockId || 'sem ID'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {safeNode.shadow && <Badge variant="neutral">Sombra</Badge>}
            <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
          </div>
        </div>

        {safeNode.mutation?.proccode && (
          <p className="mt-1.5 text-[11px] text-brand-purple-800">
            Procedimento:{' '}
            <code className="font-mono font-semibold">
              {safeNode.mutation.proccode}
            </code>
          </p>
        )}

        {fieldEntries.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {fieldEntries.map(([fname, fval]) => (
              <span
                key={fname}
                className="rounded-md border border-border-soft bg-surface-canvas px-2 py-0.5 font-mono text-[11px] text-graphite-700"
              >
                {fname}: {String(fval?.value ?? 'nulo')}
              </span>
            ))}
          </div>
        )}

        {inputEntries.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {inputEntries.map(([iname, ival]) => (
              <div
                key={iname}
                className="rounded-lg bg-surface-canvas px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-brand-purple-800">
                    {iname}
                  </span>
                  {ival?.inlineValue && (
                    <span className="font-mono text-graphite-700">
                      = {String(ival.inlineValue.value ?? '')}
                    </span>
                  )}
                  {ival?.shadowBlock && !asArray(ival?.connectedChain).length && (
                    <span className="font-mono text-graphite-500">
                      (sombra: {ival.shadowBlock.opcode || 'opcode não identificado'})
                    </span>
                  )}
                </div>

                {expanded && asArray(ival?.connectedChain).length > 0 && (
                    <div className="mt-1.5 space-y-1.5">
                      {asArray(ival.connectedChain).map((childNode, childIndex) => (
                        <ExecutionNodeTree
                          key={`${iname}-${childNode?.blockId || childIndex}`}
                          node={childNode}
                          depth={depth + 1}
                        />
                      ))}
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BlockRow({ block }) {
  const safeBlock = asObject(block);
  const [expanded, setExpanded] = useState(false);
  const statusMeta = getSupportStatusMeta(safeBlock.supportStatus);

  const fieldEntries = Object.entries(asObject(safeBlock.fields));
  const inputEntries = Object.entries(asObject(safeBlock.inputs));

  return (
    <div className="rounded-xl border border-border-soft bg-white transition-colors hover:border-brand-purple-300">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-brand-purple-600" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-graphite-500" />
          )}
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-bold text-graphite-900">
              {safeBlock.opcode || 'Opcode não identificado'}
            </p>
            <p className="mt-0.5 text-[11px] text-graphite-600">
              {safeBlock.category || 'Categoria não identificada'} • Alvo:{' '}
              {safeBlock.targetName || 'Não identificado'} • ID:{' '}
              <span className="font-mono">{safeBlock.id || 'sem ID'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {safeBlock.topLevel && <Badge variant="purpleSoft">Topo</Badge>}
          {safeBlock.shadow && <Badge variant="neutral">Sombra</Badge>}
          <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
        </div>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-border-soft bg-surface-canvas px-4 py-3.5 text-xs">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-lg border border-border-soft bg-white p-2.5">
              <span className="text-[11px] font-medium text-graphite-500">
                Bloco pai (parent)
              </span>
              <p className="mt-0.5 font-mono font-semibold text-graphite-900">
                {safeBlock.parent || 'Nenhum (raiz)'}
              </p>
            </div>
            <div className="rounded-lg border border-border-soft bg-white p-2.5">
              <span className="text-[11px] font-medium text-graphite-500">
                Próximo bloco (next)
              </span>
              <p className="mt-0.5 font-mono font-semibold text-graphite-900">
                {safeBlock.next || 'Nenhum (fim da sequência)'}
              </p>
            </div>
            <div className="rounded-lg border border-border-soft bg-white p-2.5">
              <span className="text-[11px] font-medium text-graphite-500">
                Estado estrutural
              </span>
              <p className="mt-0.5 font-semibold text-graphite-900">
                {statusMeta.label}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border-soft bg-white p-3">
              <p className="mb-1.5 font-semibold text-graphite-800">
                Campos (fields)
              </p>
              {fieldEntries.length === 0 ? (
                <p className="text-graphite-500">Nenhum campo declarado.</p>
              ) : (
                <ul className="space-y-1 font-mono text-[11px]">
                  {fieldEntries.map(([k, v]) => (
                    <li key={k} className="text-graphite-800">
                      <span className="font-semibold text-brand-purple-700">
                        {k}:
                      </span>{' '}
                      {String(v?.value ?? 'nulo')}
                      {v?.id ? ` (id: ${v.id})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-border-soft bg-white p-3">
              <p className="mb-1.5 font-semibold text-graphite-800">
                Entradas (inputs)
              </p>
              {inputEntries.length === 0 ? (
                <p className="text-graphite-500">Nenhuma entrada conectada.</p>
              ) : (
                <ul className="space-y-1 font-mono text-[11px]">
                  {inputEntries.map(([k, v]) => (
                    <li key={k} className="text-graphite-800">
                      <span className="font-semibold text-brand-purple-700">
                        {k}:
                      </span>{' '}
                      {v.blockId
                        ? `bloco ${v.blockId}`
                        : v.inlineValue
                          ? `valor "${v.inlineValue.value}"`
                          : 'vazio'}
                      {v.shadowBlockId ? ` (sombra: ${v.shadowBlockId})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {safeBlock.mutation && (
            <div className="rounded-lg border border-brand-purple-200 bg-brand-purple-50/60 p-3">
              <p className="mb-1 font-semibold text-brand-purple-900">
                Mutação do bloco
              </p>
              <pre className="overflow-x-auto font-mono text-[11px] text-graphite-800">
                {JSON.stringify(safeBlock.mutation, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const ANALYSIS_TABS = [
  { id: 'visao-geral', label: 'Visão geral e alvos' },
  { id: 'pilhas', label: 'Programas e pilhas' },
  { id: 'blocos', label: 'Inventário de blocos' },
  { id: 'extensoes-proc', label: 'Extensões e procedimentos' },
  { id: 'variaveis-pendencias', label: 'Variáveis e pendências' },
];

export function ProjectAnalysisView({ interpretation }) {
  const [activeTab, setActiveTab] = useState('visao-geral');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [targetFilter, setTargetFilter] = useState('all');
  const [extensionFilter, setExtensionFilter] = useState('all');
  const [hideShadowBlocks, setHideShadowBlocks] = useState(false);
  const [expandedStackId, setExpandedStackId] = useState(null);

  const blocks = asArray(interpretation?.blocks);
  const targets = asArray(interpretation?.targets).filter(Boolean);
  const stacks = asArray(interpretation?.stacks).filter(Boolean);
  const registry = asObject(interpretation?.blockRegistry);
  const safeRegistry = {
    entries: [],
    categories: [],
    statusCounts: {},
    ...registry,
  };
  const extensions = asArray(interpretation?.extensions).filter(Boolean);
  const procedures = asArray(interpretation?.procedures).filter(Boolean);
  const variables = asArray(interpretation?.variables).filter(Boolean);
  const lists = asArray(interpretation?.lists).filter(Boolean);
  const broadcasts = asArray(interpretation?.broadcasts).filter(Boolean);
  const unresolvedBlocks = asArray(interpretation?.unresolvedBlocks).filter(Boolean);
  const missingReferences = asArray(interpretation?.missingReferences).filter(Boolean);

  const availableCategories = useMemo(
    () => asArray(safeRegistry.categories).map((c) => c?.category).filter(Boolean),
    [safeRegistry.categories]
  );

  const extensionNamesSet = useMemo(
    () => new Set(extensions.map((ext) => ext.name)),
    [extensions]
  );

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blocks.filter((block) => {
      if (!block) return false;
      if (hideShadowBlocks && block.shadow) return false;
      if (statusFilter !== 'all' && block.supportStatus !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && block.category !== categoryFilter) {
        return false;
      }
      if (targetFilter !== 'all' && block.targetId !== targetFilter) {
        return false;
      }
      if (extensionFilter === '__core__') {
        if (block.namespace && extensionNamesSet.has(block.namespace)) {
          return false;
        }
      } else if (
        extensionFilter !== 'all' &&
        (block.namespace || '') !== extensionFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${block.opcode || ''} ${block.id || ''} ${block.category || ''} ${block.mutation?.proccode || ''} ${JSON.stringify(block.fields || {})} ${JSON.stringify(block.inputs || {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    blocks,
    hideShadowBlocks,
    statusFilter,
    categoryFilter,
    targetFilter,
    extensionFilter,
    extensionNamesSet,
    searchQuery,
  ]);

  if (!interpretation || !interpretation.interpreted) {
    return (
      <EmptyState
        icon={Blocks}
        tone="purple"
        title="Interpretação de blocos indisponível"
        description="Este projeto não possui uma estrutura project.json reconhecida para reconstrução de blocos e pilhas."
      />
    );
  }

  const meta = interpretation.projectMetadata || {};
  const counts = interpretation.counts || {};

  return (
    <div className="space-y-5">
      {/* Navigation sub-tabs */}
      <div
        role="tablist"
        aria-label="Seções da análise estrutural"
        className="flex flex-wrap gap-2 border-b border-border-soft pb-3"
      >
        {ANALYSIS_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-brand-purple-600 text-white'
                  : 'border border-border-soft bg-surface-canvas text-graphite-700 hover:bg-brand-purple-50 hover:text-brand-purple-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Visão geral e Alvos detectados + Categorias */}
      {activeTab === 'visao-geral' && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <span className="text-xs text-graphite-600">Alvos (Targets)</span>
              <p className="mt-1 text-lg font-bold text-graphite-900">
                {counts.targets ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <span className="text-xs text-graphite-600">
                Pilhas de execução
              </span>
              <p className="mt-1 text-lg font-bold text-graphite-900">
                {counts.programsOrStacks ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <span className="text-xs text-graphite-600">Total de blocos</span>
              <p className="mt-1 text-lg font-bold text-graphite-900">
                {counts.totalBlocks ?? 0}{' '}
                <span className="text-xs font-normal text-graphite-600">
                  ({counts.regularBlocks ?? 0} principais,{' '}
                  {counts.shadowBlocks ?? 0} sombra)
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-3.5">
              <span className="text-xs text-graphite-600">
                Tipo de hardware / Hub
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-brand-purple-800">
                {meta.hardwareType || meta.lastConnectedHubType || 'Não identificado'}
              </p>
            </div>
          </div>

          {/* Hardware compatibility warning when non-verified extensions exist */}
          {extensions.some((ext) => !ext.hardwareBehaviorVerified) && (
            <div className="flex items-start gap-3 rounded-xl border border-brand-purple-200 bg-brand-purple-50/80 p-4 text-xs leading-relaxed text-brand-purple-900">
              <Cpu className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-purple-700" />
              <div>
                <p className="font-semibold">
                  Compatibilidade de hardware ainda não verificada
                </p>
                <p className="mt-0.5">
                  Os blocos de extensão detectados tiveram suas entradas, campos
                  e conexões lidos com sucesso, porém o código-fonte oficial das
                  extensões não está disponível para validar comandos de portas,
                  unidades ou API de hardware. Nenhuma tradução para MicroPython
                  foi gerada nesta etapa.
                </p>
              </div>
            </div>
          )}

          {/* Targets */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-graphite-900">
              <Box className="h-4 w-4 text-brand-purple-600" />
              <span>Alvos detectados ({targets.length})</span>
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {targets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-border-soft bg-surface-canvas p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-graphite-900">
                      {t.name}
                    </p>
                    <Badge variant={t.isStage ? 'purpleSoft' : 'lime'}>
                      {t.isStage ? 'Palco (Stage)' : 'Alvo de programa'}
                    </Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-graphite-700">
                    <div>
                      <span className="text-graphite-500">Blocos:</span>{' '}
                      <strong className="text-graphite-900">{t.blockCount}</strong>
                    </div>
                    <div>
                      <span className="text-graphite-500">Pilhas:</span>{' '}
                      <strong className="text-graphite-900">{t.stackCount}</strong>
                    </div>
                    <div>
                      <span className="text-graphite-500">Variáveis:</span>{' '}
                      <strong className="text-graphite-900">
                        {t.variableCount}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Block categories */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-graphite-900">
              <Layers className="h-4 w-4 text-brand-purple-600" />
              <span>Categorias de blocos</span>
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {asArray(safeRegistry.categories).map((cat, catIndex) => (
                <div
                  key={cat?.category || catIndex}
                  className="flex items-center justify-between rounded-xl border border-border-soft bg-white px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-graphite-900">
                      {cat?.category || 'Categoria não identificada'}
                    </p>
                    <p className="text-[11px] text-graphite-500">
                      {cat?.uniqueOpcodes ?? 0}{' '}
                      {cat?.uniqueOpcodes === 1
                        ? 'opcode distinto'
                        : 'opcodes distintos'}
                    </p>
                  </div>
                  <Badge variant="purpleSoft">{cat?.totalBlocks ?? 0}</Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Programas e pilhas de execução */}
      {activeTab === 'pilhas' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-graphite-900">
              <ListTree className="h-4 w-4 text-brand-purple-600" />
              <span>
                Programas e pilhas de execução ({stacks.length})
              </span>
            </h3>
            <span className="text-xs text-graphite-600">
              Ordem reconstruída pelos vínculos next e inputs
            </span>
          </div>

          {stacks.length === 0 ? (
            <EmptyState
              icon={ListTree}
              title="Nenhuma pilha de execução encontrada"
              description="Não foram detectados blocos de nível superior (topLevel) nos alvos do projeto."
            />
          ) : (
            <div className="space-y-3">
              {stacks.map((stack, idx) => {
                const isOpen = expandedStackId === stack.id;
                return (
                  <div
                    key={stack.id}
                    className="rounded-xl border border-border-soft bg-surface-canvas"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedStackId(isOpen ? null : stack.id)
                      }
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-brand-purple-600" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-graphite-500" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-graphite-900">
                            Pilha {idx + 1}:{' '}
                            <code className="font-mono text-brand-purple-800">
                              {stack.entryOpcode}
                            </code>
                          </p>
                          <p className="mt-0.5 text-xs text-graphite-600">
                            {translateStackKind(stack.kind)} • Alvo:{' '}
                            {stack.targetName} • {stack.blockCount}{' '}
                            {stack.blockCount === 1 ? 'bloco' : 'blocos'}
                          </p>
                        </div>
                      </div>

                      <Badge variant="purpleSoft">{stack.entryCategory}</Badge>
                    </button>

                    {isOpen && (
                      <div className="space-y-2 border-t border-border-soft p-4">
                        {asArray(stack.steps).length === 0 ? (
                          <p className="text-xs text-graphite-600">
                            Esta pilha não possui etapas detalhadas no IR salvo.
                          </p>
                        ) : (
                          asArray(stack.steps).map((step, stepIndex) => (
                            <ExecutionNodeTree
                              key={step?.blockId || stepIndex}
                              node={step}
                            />
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Inventário de blocos com busca e filtros */}
      {activeTab === 'blocos' && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-xl border border-border-soft bg-surface-canvas p-4 md:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label
                htmlFor="block-search-input"
                className="mb-1 block text-[11px] font-semibold text-graphite-700"
              >
                Buscar bloco (opcode, ID ou campo)
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-graphite-500" />
                <input
                  id="block-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ex.: flippermove, control_repeat..."
                  className="w-full rounded-lg border border-border-soft bg-white py-2 pr-3 pl-9 text-xs text-graphite-900 placeholder:text-graphite-500 focus:border-brand-purple-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="status-filter"
                className="mb-1 block text-[11px] font-semibold text-graphite-700"
              >
                Status de suporte
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-border-soft bg-white px-2.5 py-2 text-xs text-graphite-900 focus:border-brand-purple-500 focus:outline-none"
              >
                <option value="all">Todos os status</option>
                <option value="recognized">Reconhecido</option>
                <option value="partially_understood">
                  Parcialmente compreendido
                </option>
                <option value="unsupported">Não suportado</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="category-filter"
                className="mb-1 block text-[11px] font-semibold text-graphite-700"
              >
                Categoria
              </label>
              <select
                id="category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-lg border border-border-soft bg-white px-2.5 py-2 text-xs text-graphite-900 focus:border-brand-purple-500 focus:outline-none"
              >
                <option value="all">Todas as categorias</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="extension-filter"
                className="mb-1 block text-[11px] font-semibold text-graphite-700"
              >
                Extensão
              </label>
              <select
                id="extension-filter"
                value={extensionFilter}
                onChange={(e) => setExtensionFilter(e.target.value)}
                className="w-full rounded-lg border border-border-soft bg-white px-2.5 py-2 text-xs text-graphite-900 focus:border-brand-purple-500 focus:outline-none"
              >
                <option value="all">Todas as extensões</option>
                <option value="__core__">Núcleo padrão (SPIKE/Scratch)</option>
                {extensions.map((ext) => (
                  <option key={ext.name} value={ext.name}>
                    {ext.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 lg:col-span-5">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-graphite-700">
                  <input
                    type="checkbox"
                    checked={hideShadowBlocks}
                    onChange={(e) => setHideShadowBlocks(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-brand-purple-600"
                  />
                  <span>Ocultar blocos sombra</span>
                </label>

                {targets.length > 1 && (
                  <select
                    aria-label="Filtrar por alvo"
                    value={targetFilter}
                    onChange={(e) => setTargetFilter(e.target.value)}
                    className="rounded-lg border border-border-soft bg-white px-2.5 py-1 text-xs text-graphite-900"
                  >
                    <option value="all">Todos os alvos</option>
                    {targets.map((t) => (
                      <option key={t.id} value={t.id}>
                        Alvo: {t.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-graphite-600">
                <Filter className="h-3.5 w-3.5 text-brand-purple-600" />
                <span>
                  Exibindo <strong>{filteredBlocks.length}</strong> de{' '}
                  <strong>{blocks.length}</strong> blocos
                </span>
              </div>
            </div>
          </div>

          {filteredBlocks.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Nenhum bloco encontrado com estes filtros"
              description="Tente limpar a busca ou alterar o filtro de status, categoria ou extensão."
            />
          ) : (
            <div className="max-h-[34rem] space-y-2.5 overflow-y-auto pr-1">
              {filteredBlocks.map((block, idx) => (
                <BlockRow
                  key={`${block.targetId || 'target'}-${block.id || idx}-${idx}`}
                  block={block}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Extensões e Procedimentos personalizados */}
      {activeTab === 'extensoes-proc' && (
        <div className="space-y-6">
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-graphite-900">
              <Puzzle className="h-4 w-4 text-brand-purple-600" />
              <span>Dependências de extensões ({extensions.length})</span>
            </h3>

            {extensions.length === 0 ? (
              <p className="rounded-xl border border-border-soft bg-surface-canvas p-4 text-xs text-graphite-600">
                Nenhuma extensão externa declarada ou observada neste projeto.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {extensions.map((ext) => (
                  <div
                    key={ext.name}
                    className="rounded-xl border border-border-soft bg-surface-canvas p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="font-mono text-sm font-bold text-brand-purple-800">
                        {ext.name}
                      </code>
                      <Badge
                        variant={ext.hardwareBehaviorVerified ? 'lime' : 'purple'}
                      >
                        {ext.hardwareBehaviorVerified
                          ? 'Comportamento verificado'
                          : 'Hardware não verificado'}
                      </Badge>
                    </div>

                    <p className="mt-2 text-graphite-700">
                      Ocorrências em blocos: <strong>{ext.blockCount ?? 0}</strong>{' '}
                      • Opcodes distintos:{' '}
                      <strong>{(ext.opcodes || []).length}</strong>
                    </p>

                    {(ext.opcodes || []).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {(ext.opcodes || []).map((op) => (
                          <code
                            key={op}
                            className="rounded border border-border-soft bg-white px-1.5 py-0.5 font-mono text-[10px] text-graphite-800"
                          >
                            {op}
                          </code>
                        ))}
                      </div>
                    )}

                    {((ext.inputNames || []).length > 0 ||
                      (ext.fieldNames || []).length > 0) && (
                      <div className="mt-2.5 space-y-1 text-[11px] text-graphite-600">
                        {(ext.inputNames || []).length > 0 && (
                          <p>
                            <strong>Entradas observadas:</strong>{' '}
                            <span className="font-mono">
                              {(ext.inputNames || []).join(', ')}
                            </span>
                          </p>
                        )}
                        {(ext.fieldNames || []).length > 0 && (
                          <p>
                            <strong>Campos observados:</strong>{' '}
                            <span className="font-mono">
                              {(ext.fieldNames || []).join(', ')}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    {!ext.sourceAvailable && (
                      <p className="mt-2.5 rounded-lg border border-brand-purple-200 bg-white px-2.5 py-1.5 text-[11px] text-brand-purple-900">
                        Definição/código-fonte da extensão indisponível;
                        comportamento de portas e unidades permanece pendente de
                        verificação.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-graphite-900">
              <GitFork className="h-4 w-4 text-brand-purple-600" />
              <span>Procedimentos personalizados ({procedures.length})</span>
            </h3>

            {procedures.length === 0 ? (
              <p className="rounded-xl border border-border-soft bg-surface-canvas p-4 text-xs text-graphite-600">
                Nenhum procedimento personalizado (Meus Blocos) definido neste
                projeto.
              </p>
            ) : (
              <div className="space-y-3">
                {procedures.map((proc) => (
                  <div
                    key={proc.definitionBlockId}
                    className="rounded-xl border border-border-soft bg-surface-canvas p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-graphite-900">
                          {proc.displayName}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-graphite-600">
                          Protótipo: {proc.proccode || 'Não identificado'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge variant="purpleSoft">
                          {proc.bodyBlockCount ?? 0} blocos no corpo
                        </Badge>
                        <Badge variant="lime">
                          {(proc.calls || []).length}{' '}
                          {(proc.calls || []).length === 1
                            ? 'chamada'
                            : 'chamadas'}
                        </Badge>
                      </div>
                    </div>

                    {(proc.arguments || []).length > 0 && (
                      <div className="mt-3">
                        <p className="mb-1.5 font-semibold text-graphite-800">
                          Argumentos definidos ({(proc.arguments || []).length}):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {(proc.arguments || []).map((arg, argIdx) => (
                            <span
                              key={arg.id || argIdx}
                              className="rounded-lg border border-border-soft bg-white px-2.5 py-1 font-mono text-[11px] text-graphite-800"
                            >
                              {arg.name} (padrão:{' '}
                              {arg.defaultValue !== null &&
                              arg.defaultValue !== undefined
                                ? String(arg.defaultValue)
                                : 'vazio'}
                              )
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Variáveis, Eventos e Blocos não suportados/parciais */}
      {activeTab === 'variaveis-pendencias' && (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Variables & Lists */}
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-graphite-900">
                <Variable className="h-4 w-4 text-brand-purple-600" />
                <span>
                  Variáveis ({variables.length}) e Listas ({lists.length})
                </span>
              </h3>

              {variables.length === 0 && lists.length === 0 ? (
                <p className="text-xs text-graphite-600">
                  Nenhuma variável ou lista declarada neste projeto.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {variables.map((v) => (
                    <li
                      key={`${v.targetId}-${v.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border-soft bg-white px-3 py-2"
                    >
                      <div>
                        <span className="font-semibold text-graphite-900">
                          {v.name}
                        </span>
                        <span className="ml-2 text-[11px] text-graphite-500">
                          ({v.targetName})
                        </span>
                      </div>
                      <code className="font-mono text-brand-purple-700">
                        valor inicial: {JSON.stringify(v.initialValue)}
                      </code>
                    </li>
                  ))}
                  {lists.map((l) => (
                    <li
                      key={`${l.targetId}-${l.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border-soft bg-white px-3 py-2"
                    >
                      <span className="font-semibold text-graphite-900">
                        Lista: {l.name}
                      </span>
                      <span className="font-mono text-graphite-600">
                        {(l.initialItems || []).length} itens
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Broadcast events */}
            <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-graphite-900">
                <Radio className="h-4 w-4 text-brand-purple-600" />
                <span>Eventos de transmissão / Broadcast ({broadcasts.length})</span>
              </h3>

              {broadcasts.length === 0 ? (
                <p className="text-xs text-graphite-600">
                  Nenhum evento de broadcast declarado neste projeto.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {broadcasts.map((b) => (
                    <li
                      key={`${b.targetId}-${b.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border-soft bg-white px-3 py-2"
                    >
                      <span className="font-semibold text-graphite-900">
                        {b.name}
                      </span>
                      <span className="text-[11px] text-graphite-600">
                        {(b.senders || []).length} envio(s) •{' '}
                        {(b.receivers || []).length} receptor(es)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Unsupported or partially understood blocks */}
          <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-graphite-900">
                <AlertTriangle className="h-4 w-4 text-brand-purple-600" />
                <span>
                  Blocos não suportados ou parcialmente compreendidos (
                  {unresolvedBlocks.length})
                </span>
              </h3>
              <Badge variant="purpleSoft">Preservados sem descarte</Badge>
            </div>

            {unresolvedBlocks.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-brand-lime-800">
                <CheckCircle2 className="h-4 w-4 text-brand-lime-600" />
                <span>
                  Todos os blocos deste projeto possuem estrutura reconhecida.
                </span>
              </div>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {unresolvedBlocks.map((b) => {
                  const statusMeta = getSupportStatusMeta(b.supportStatus);
                  return (
                    <div
                      key={`${b.targetId}-${b.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-soft bg-white px-3 py-2 text-xs"
                    >
                      <div>
                        <code className="font-mono font-semibold text-graphite-900">
                          {b.opcode}
                        </code>
                        <span className="ml-2 text-[11px] text-graphite-500">
                          ({b.category} • #{b.id})
                        </span>
                      </div>
                      <Badge variant={statusMeta.badgeVariant}>
                        {statusMeta.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}

            {missingReferences.length > 0 && (
              <div className="mt-4 rounded-lg border border-brand-purple-200 bg-brand-purple-50 p-3 text-xs text-brand-purple-900">
                <p className="font-semibold">
                  Referências ausentes detectadas ({missingReferences.length}):
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {missingReferences.map((ref, idx) => (
                    <li key={idx}>{ref.message}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
