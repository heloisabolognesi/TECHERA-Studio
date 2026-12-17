import { useRef, useState } from 'react';
import {
  Upload,
  FileArchive,
  CheckCircle2,
  Monitor,
  X,
  AlertCircle,
  Loader2,
  FolderOpen,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { TEAM_INFO } from '../constants/team';
import {
  importSpikeProject,
  validateSpikeFileSelection,
} from '../services/spikeProjectParser';
import { formatFileSize } from '../utils/formatters';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { ProjectImportSummary } from '../components/projects/ProjectImportSummary';

const IMPORT_GUIDELINES = [
  {
    step: '1',
    title: 'Crie o programa no computador Windows',
    description:
      'Continue montando e testando os blocos normalmente no aplicativo oficial LEGO Education SPIKE App 3.',
  },
  {
    step: '2',
    title: 'Salve o projeto no formato .llsp3',
    description:
      'Ao salvar no SPIKE App 3, o arquivo gerado utiliza a extensão .llsp3, reunindo metadados e dados do projeto.',
  },
  {
    step: '3',
    title: 'Envie e confira a análise estrutural',
    description:
      'O arquivo original é validado com segurança e armazenado para a futura etapa de conversão para MicroPython.',
  },
];

export function ImportProjectPage({ onOpenProject, onNavigate }) {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | ready | uploading | success | error
  const [errorMessage, setErrorMessage] = useState(null);
  const [importedProject, setImportedProject] = useState(null);
  const [importMessage, setImportMessage] = useState('');

  const handleSelectFile = (file) => {
    setImportedProject(null);
    setImportMessage('');

    if (!file) return;

    const validation = validateSpikeFileSelection(file);
    if (!validation.valid) {
      setSelectedFile(null);
      setStatus('error');
      setErrorMessage(validation.error);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    setSelectedFile(file);
    setStatus('ready');
    setErrorMessage(null);
  };

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0];
    handleSelectFile(file);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (status !== 'uploading') {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (status === 'uploading') return;

    const file = event.dataTransfer?.files?.[0];
    handleSelectFile(file);
  };

  const handleClearSelection = () => {
    setSelectedFile(null);
    setStatus('idle');
    setErrorMessage(null);
    setImportedProject(null);
    setImportMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStartImport = async () => {
    if (!selectedFile || status === 'uploading') return;

    setStatus('uploading');
    setErrorMessage(null);

    try {
      const result = await importSpikeProject(selectedFile);
      setImportedProject(result.project);
      setImportMessage(
        result.message || 'Projeto importado e analisado com sucesso!'
      );
      setStatus('success');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err?.message ||
          'Não foi possível analisar o arquivo enviado. Tente novamente.'
      );
    }
  };

  const statusBadge = () => {
    switch (status) {
      case 'ready':
        return <Badge variant="purple">Pronto para importar</Badge>;
      case 'uploading':
        return <Badge variant="purpleSoft">Analisando arquivo...</Badge>;
      case 'success':
        return <Badge variant="lime">Importação concluída</Badge>;
      case 'error':
        return <Badge variant="neutral">Atenção necessária</Badge>;
      default:
        return <Badge variant="lime">Formato: .llsp3</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Upload}
        title="Importar projeto"
        badgeText="Importação e análise ativa"
        badgeVariant="lime"
        description={`Envie projetos criados no ${TEAM_INFO.targetSoftware} no formato ${TEAM_INFO.supportedFormat} para validação de segurança e inspeção estrutural.`}
      />

      {/* Error feedback banner */}
      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div className="flex-1">
            <p className="font-semibold">Não foi possível concluir a importação</p>
            <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Fechar aviso de erro"
            className="rounded-lg p-1 text-red-700 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Success feedback banner */}
      {status === 'success' && importedProject && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand-lime-200 bg-brand-lime-50 px-5 py-4 text-brand-lime-900"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-lime-700" />
            <div>
              <p className="text-sm font-bold">{importMessage}</p>
              <p className="mt-0.5 text-xs text-brand-lime-800">
                O arquivo original foi preservado com segurança na biblioteca da{' '}
                {TEAM_INFO.teamName}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                onOpenProject
                  ? onOpenProject(importedProject.id)
                  : onNavigate('projetos')
              }
              className="inline-flex items-center gap-2 rounded-xl bg-brand-purple-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-purple-700"
            >
              <span>Acessar em Projetos</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleClearSelection}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-lime-300 bg-white px-3.5 py-2 text-xs font-semibold text-graphite-900 transition-colors hover:bg-brand-lime-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Importar outro projeto</span>
            </button>
          </div>
        </div>
      )}

      {status === 'success' && importedProject ? (
        <Card>
          <CardHeader
            icon={FileArchive}
            title="Resumo da importação"
            subtitle="Informações extraídas do arquivo enviado"
          />
          <ProjectImportSummary project={importedProject} />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Upload and drag-and-drop card */}
          <Card className="lg:col-span-2">
            <CardHeader
              icon={FileArchive}
              title="Envio de arquivo do SPIKE App 3"
              subtitle="Arraste o arquivo .llsp3 ou selecione diretamente do seu computador"
              action={statusBadge()}
            />

            <input
              ref={fileInputRef}
              type="file"
              accept=".llsp3"
              onChange={handleFileInputChange}
              className="sr-only"
              id="spike-file-input"
            />

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                isDragging
                  ? 'border-brand-purple-600 bg-brand-purple-50'
                  : 'border-brand-purple-200 bg-surface-canvas hover:border-brand-purple-400'
              }`}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-purple-200 bg-white text-brand-purple-700 shadow-xs">
                <Upload className="h-7 w-7" strokeWidth={1.8} />
              </div>

              <p className="text-base font-semibold text-graphite-900">
                Arraste e solte o arquivo{' '}
                <span className="font-mono text-brand-purple-700">.llsp3</span>{' '}
                aqui
              </p>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-graphite-600">
                Suporta projetos do{' '}
                <span className="font-medium text-graphite-900">
                  {TEAM_INFO.targetSoftware}
                </span>{' '}
                com tamanho máximo de 10 MB.
              </p>

              <div className="mt-5">
                <button
                  type="button"
                  disabled={status === 'uploading'}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-brand-purple-300 bg-white px-4 py-2.5 text-sm font-semibold text-brand-purple-800 transition-colors hover:bg-brand-purple-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FolderOpen className="h-4 w-4" strokeWidth={1.9} />
                  <span>Selecionar arquivo no computador</span>
                </button>
              </div>
            </div>

            {/* Selected file details and controls */}
            {selectedFile && (
              <div className="mt-5 rounded-2xl border border-brand-purple-200 bg-brand-purple-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-purple-600 text-white">
                      <FileArchive className="h-5 w-5" strokeWidth={1.9} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm font-semibold text-graphite-900">
                        {selectedFile.name}
                      </p>
                      <p className="mt-0.5 text-xs text-graphite-600">
                        Tamanho: {formatFileSize(selectedFile.size)} •{' '}
                        {status === 'uploading'
                          ? 'Enviando e analisando estrutura...'
                          : 'Pronto para validação e análise'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={status === 'uploading'}
                      onClick={handleClearSelection}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border-soft bg-white px-3.5 py-2 text-xs font-semibold text-graphite-700 transition-colors hover:bg-surface-canvas disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Remover arquivo</span>
                    </button>

                    <button
                      type="button"
                      disabled={status === 'uploading'}
                      onClick={handleStartImport}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-purple-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {status === 'uploading' ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Analisando...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4" />
                          <span>Iniciar importação</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Educational preparation steps */}
          <Card>
            <CardHeader
              icon={Monitor}
              title="Como preparar o arquivo"
              subtitle="Orientações para a equipe"
            />

            <ol className="space-y-3.5">
              {IMPORT_GUIDELINES.map((item) => (
                <li
                  key={item.step}
                  className="rounded-xl border border-border-soft bg-surface-canvas p-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-purple-600 font-mono text-xs font-bold text-white">
                      {item.step}
                    </span>
                    <h3 className="text-sm font-semibold text-graphite-900">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-graphite-600">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-brand-lime-200 bg-brand-lime-50/75 p-3 text-xs text-brand-lime-900">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-lime-700"
                strokeWidth={2}
              />
              <p>
                A programação em blocos continua sendo feita diretamente no
                SPIKE App 3 oficial.
              </p>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
