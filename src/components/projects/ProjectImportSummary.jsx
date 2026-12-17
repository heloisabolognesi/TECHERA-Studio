import {
  CheckCircle2,
  AlertTriangle,
  FileArchive,
  Layers,
  Blocks,
  Calendar,
  HardDrive,
  FileText,
} from 'lucide-react';
import {
  formatFileSize,
  formatImportDate,
  translateEntryRole,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';

export function ProjectImportSummary({ project }) {
  if (!project) return null;

  const isComplete = project.analysisStatus === 'complete';
  const projectName = project.metadata?.projectName || 'Não identificado';
  const programCount =
    typeof project.analysisSummary?.programCount === 'number'
      ? project.analysisSummary.programCount
      : null;
  const blockCount =
    typeof project.analysisSummary?.blockCount === 'number'
      ? project.analysisSummary.blockCount
      : null;
  const internalEntries = project.analysisSummary?.internalEntries || [];
  const notes = project.analysisSummary?.notes || [];

  return (
    <div className="space-y-5">
      {/* Summary metadata grid */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-graphite-600">
            <FileText className="h-3.5 w-3.5 text-brand-purple-600" />
            <span>Nome do projeto</span>
          </div>
          <p className="mt-1.5 text-sm font-bold text-graphite-900">
            {projectName}
          </p>
        </div>

        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-graphite-600">
            <FileArchive className="h-3.5 w-3.5 text-brand-purple-600" />
            <span>Arquivo original</span>
          </div>
          <p
            className="mt-1.5 truncate font-mono text-xs font-semibold text-graphite-900"
            title={project.originalFileName}
          >
            {project.originalFileName}
          </p>
        </div>

        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-graphite-600">
            <HardDrive className="h-3.5 w-3.5 text-brand-purple-600" />
            <span>Tamanho do arquivo</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-graphite-900">
            {formatFileSize(project.fileSize)}
          </p>
        </div>

        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-graphite-600">
            <Calendar className="h-3.5 w-3.5 text-brand-purple-600" />
            <span>Data da importação</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-graphite-900">
            {formatImportDate(project.importedAt)}
          </p>
        </div>

        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-graphite-600">
            <Layers className="h-3.5 w-3.5 text-brand-purple-600" />
            <span>Programas detectados</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-graphite-900">
            {programCount !== null ? programCount : 'Não identificado'}
          </p>
        </div>

        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-graphite-600">
            <Blocks className="h-3.5 w-3.5 text-brand-purple-600" />
            <span>Blocos detectados</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-graphite-900">
            {blockCount !== null ? blockCount : 'Não identificado'}
          </p>
        </div>
      </div>

      {/* Analysis status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-soft bg-white px-4 py-3">
        <div className="flex items-center gap-2.5 text-sm">
          {isComplete ? (
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-brand-lime-600" />
          ) : (
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-brand-purple-600" />
          )}
          <span className="font-medium text-graphite-700">
            Status da análise:
          </span>
          <span className="font-semibold text-graphite-900">
            {project.analysisStatusLabel}
          </span>
        </div>

        <Badge variant={isComplete ? 'lime' : 'purple'}>
          {isComplete ? 'Estrutura completa' : 'Estrutura parcial'}
        </Badge>
      </div>

      {/* Notes / partial analysis explanations */}
      {notes.length > 0 && (
        <div className="rounded-xl border border-brand-purple-200 bg-brand-purple-50/75 p-4 text-xs leading-relaxed text-brand-purple-900">
          <p className="font-semibold">Observações da análise:</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {notes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Discovered internal structure */}
      {internalEntries.length > 0 && (
        <div className="rounded-xl border border-border-soft bg-surface-canvas p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-graphite-700 uppercase">
              Estrutura interna inspecionada ({internalEntries.length}{' '}
              {internalEntries.length === 1 ? 'arquivo' : 'arquivos'})
            </h3>
            <span className="text-[11px] text-graphite-600">
              Arquivo original preservado para interpretação futura
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto rounded-lg border border-border-soft bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-soft bg-surface-canvas text-graphite-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Caminho interno</th>
                  <th className="px-3 py-2 font-semibold">Classificação</th>
                  <th className="px-3 py-2 text-right font-semibold">Tamanho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {internalEntries.map((entry) => (
                  <tr key={entry.path} className="hover:bg-surface-canvas/60">
                    <td className="px-3 py-2 font-mono text-graphite-900">
                      {entry.path}
                    </td>
                    <td className="px-3 py-2 text-graphite-700">
                      {translateEntryRole(entry.role)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-graphite-600">
                      {formatFileSize(entry.size)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
