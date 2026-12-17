/**
 * Formatting and translation helpers in Brazilian Portuguese (pt-BR).
 */

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) {
    return 'Não identificado';
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  }

  const mb = kb / 1024;
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB`;
}

export function formatImportDate(isoString) {
  if (!isoString) return 'Não identificado';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Não identificado';

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

const ROLE_LABELS_PT = {
  workspace: 'Área de programação / blocos',
  metadata: 'Metadados do projeto',
  config: 'Configuração',
  nested_archive: 'Pacote interno compactado (.sb3/.zip)',
  nested_archive_skipped: 'Pacote aninhado ignorado por segurança',
  json_data: 'Dados estruturados (JSON)',
  json_invalid: 'JSON inválido ou ilegível',
  json_oversized: 'JSON acima do limite de leitura',
  asset: 'Recurso visual / áudio',
  python_source: 'Código Python',
  text: 'Texto / documentação',
  binary: 'Arquivo binário',
  other: 'Outro arquivo',
};

export function translateEntryRole(role) {
  return ROLE_LABELS_PT[role] || 'Arquivo interno';
}

const SUPPORT_STATUS_META = {
  recognized: {
    label: 'Reconhecido',
    badgeVariant: 'lime',
    description: 'Estrutura e conexões compreendidas.',
  },
  partially_understood: {
    label: 'Parcialmente compreendido',
    badgeVariant: 'purple',
    description:
      'Estrutura lida, mas comportamento de hardware ou detalhes da extensão não verificados.',
  },
  unsupported: {
    label: 'Não suportado',
    badgeVariant: 'neutral',
    description:
      'Opcode desconhecido ou estrutura não interpretada; preservado integralmente.',
  },
};

export function getSupportStatusMeta(status) {
  return (
    SUPPORT_STATUS_META[status] || {
      label: 'Desconhecido',
      badgeVariant: 'neutral',
      description: '',
    }
  );
}

const STACK_KIND_LABELS = {
  event_hat: 'Pilha iniciada por evento',
  procedure_definition: 'Definição de procedimento',
  standalone_stack: 'Pilha independente',
};

export function translateStackKind(kind) {
  return STACK_KIND_LABELS[kind] || 'Pilha de execução';
}
