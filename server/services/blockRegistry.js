/**
 * Block Registry for LEGO Education SPIKE App 3 / Scratch-based project blocks.
 *
 * Strictly separates:
 * - structural recognition (inputs, fields, mutations, execution links)
 * - hardware/runtime behavior verification (NOT assumed without verified extension docs/source)
 * - Python translation readiness (always false in Stage 3)
 */

const STANDARD_OPCODE_METADATA = {
  // Control
  control_wait: {
    category: 'Controle',
    status: 'recognized',
    description: 'Pausa a execução pelo tempo informado.',
  },
  control_repeat: {
    category: 'Controle',
    status: 'recognized',
    description: 'Repete uma subpilha de blocos um número definido de vezes.',
  },
  control_forever: {
    category: 'Controle',
    status: 'recognized',
    description: 'Repete continuamente uma subpilha de blocos.',
  },
  control_if: {
    category: 'Controle',
    status: 'recognized',
    description: 'Executa uma subpilha se a condição for verdadeira.',
  },
  control_if_else: {
    category: 'Controle',
    status: 'recognized',
    description: 'Executa um ramo se verdadeiro e outro se falso.',
  },
  control_wait_until: {
    category: 'Controle',
    status: 'recognized',
    description: 'Aguarda até que uma condição booleana seja verdadeira.',
  },
  control_repeat_until: {
    category: 'Controle',
    status: 'recognized',
    description: 'Repete uma subpilha até que a condição seja verdadeira.',
  },
  control_stop: {
    category: 'Controle',
    status: 'recognized',
    description: 'Interrompe scripts ou pilhas de execução.',
  },

  // Operators
  operator_add: { category: 'Operadores', status: 'recognized' },
  operator_subtract: { category: 'Operadores', status: 'recognized' },
  operator_multiply: { category: 'Operadores', status: 'recognized' },
  operator_divide: { category: 'Operadores', status: 'recognized' },
  operator_random: { category: 'Operadores', status: 'recognized' },
  operator_gt: { category: 'Operadores', status: 'recognized' },
  operator_lt: { category: 'Operadores', status: 'recognized' },
  operator_equals: { category: 'Operadores', status: 'recognized' },
  operator_and: { category: 'Operadores', status: 'recognized' },
  operator_or: { category: 'Operadores', status: 'recognized' },
  operator_not: { category: 'Operadores', status: 'recognized' },
  operator_join: { category: 'Operadores', status: 'recognized' },
  operator_letter_of: { category: 'Operadores', status: 'recognized' },
  operator_length: { category: 'Operadores', status: 'recognized' },
  operator_contains: { category: 'Operadores', status: 'recognized' },
  operator_mod: { category: 'Operadores', status: 'recognized' },
  operator_round: { category: 'Operadores', status: 'recognized' },
  operator_mathop: { category: 'Operadores', status: 'recognized' },

  // Variables & Lists
  data_variable: { category: 'Variáveis', status: 'recognized' },
  data_setvariableto: { category: 'Variáveis', status: 'recognized' },
  data_changevariableby: { category: 'Variáveis', status: 'recognized' },
  data_showvariable: { category: 'Variáveis', status: 'recognized' },
  data_hidevariable: { category: 'Variáveis', status: 'recognized' },
  data_listcontents: { category: 'Variáveis', status: 'recognized' },
  data_addtolist: { category: 'Variáveis', status: 'recognized' },
  data_deleteoflist: { category: 'Variáveis', status: 'recognized' },
  data_deletealloflist: { category: 'Variáveis', status: 'recognized' },
  data_insertatlist: { category: 'Variáveis', status: 'recognized' },
  data_replaceitemoflist: { category: 'Variáveis', status: 'recognized' },
  data_itemoflist: { category: 'Variáveis', status: 'recognized' },
  data_itemnumoflist: { category: 'Variáveis', status: 'recognized' },
  data_lengthoflist: { category: 'Variáveis', status: 'recognized' },
  data_listcontainsitem: { category: 'Variáveis', status: 'recognized' },

  // Procedures & Arguments
  procedures_definition: { category: 'Procedimentos', status: 'recognized' },
  procedures_prototype: { category: 'Procedimentos', status: 'recognized' },
  procedures_call: { category: 'Procedimentos', status: 'recognized' },
  argument_reporter_string_number: {
    category: 'Procedimentos',
    status: 'recognized',
  },
  argument_reporter_boolean: {
    category: 'Procedimentos',
    status: 'recognized',
  },

  // Standard Scratch Events
  event_whenflagclicked: { category: 'Eventos', status: 'recognized' },
  event_whenbroadcastreceived: { category: 'Eventos', status: 'recognized' },
  event_broadcast: { category: 'Eventos', status: 'recognized' },
  event_broadcastandwait: { category: 'Eventos', status: 'recognized' },
  event_whenkeypressed: { category: 'Eventos', status: 'recognized' },

  // Generic primitive shadow value / menu opcodes
  math_number: { category: 'Valores / Entradas', status: 'recognized' },
  math_positive_number: { category: 'Valores / Entradas', status: 'recognized' },
  math_whole_number: { category: 'Valores / Entradas', status: 'recognized' },
  math_integer: { category: 'Valores / Entradas', status: 'recognized' },
  math_angle: { category: 'Valores / Entradas', status: 'recognized' },
  text: { category: 'Valores / Entradas', status: 'recognized' },
  colour_picker: { category: 'Valores / Entradas', status: 'recognized' },
};

const STANDARD_PREFIX_CATEGORIES = {
  control: 'Controle',
  operator: 'Operadores',
  data: 'Variáveis',
  procedures: 'Procedimentos',
  argument: 'Procedimentos',
  event: 'Eventos',
  sensing: 'Sensores',
  motion: 'Movimento',
  looks: 'Aparência',
  sound: 'Som',
  math: 'Valores / Entradas',
};

/**
 * Extracts the namespace prefix of an opcode (e.g. "flippermove_startSteer" -> "flippermove").
 */
export function getOpcodeNamespace(opcode) {
  if (typeof opcode !== 'string' || !opcode.includes('_')) {
    return null;
  }
  return opcode.split('_')[0];
}

/**
 * Classifies a block opcode dynamically without assuming hardware behavior.
 */
export function classifyBlockOpcode(opcode, declaredExtensions = []) {
  if (typeof opcode !== 'string' || opcode.trim() === '') {
    return {
      opcode: 'desconhecido',
      namespace: null,
      category: 'Não identificado',
      supportStatus: 'unsupported',
      structureUnderstood: false,
      behaviorVerified: false,
      readyForPythonTranslation: false,
      reason: 'Bloco sem opcode definido no project.json.',
    };
  }

  const known = STANDARD_OPCODE_METADATA[opcode];
  if (known) {
    return {
      opcode,
      namespace: getOpcodeNamespace(opcode),
      category: known.category,
      supportStatus: known.status,
      structureUnderstood: true,
      behaviorVerified: true,
      readyForPythonTranslation: false, // Python generator belongs to Stage 4
      reason:
        known.description ||
        'Bloco padrão estruturalmente reconhecido; tradução para Python será feita na próxima etapa.',
    };
  }

  const namespace = getOpcodeNamespace(opcode);
  const declaredSet = new Set(declaredExtensions);

  // Generic Scratch/SPIKE menu shadow blocks (e.g. `<ext>_menu_<name>`)
  if (namespace && opcode.includes('_menu_')) {
    return {
      opcode,
      namespace,
      category: 'Menus de extensão',
      supportStatus: 'partially_understood',
      structureUnderstood: true,
      behaviorVerified: false,
      readyForPythonTranslation: false,
      reason:
        'Bloco sombra de menu de extensão. A estrutura do campo foi lida, mas as opções completas dependem da definição da extensão.',
    };
  }

  // Standard core prefix not in explicit list (e.g. another control_ / event_ opcode)
  if (namespace && STANDARD_PREFIX_CATEGORIES[namespace]) {
    return {
      opcode,
      namespace,
      category: STANDARD_PREFIX_CATEGORIES[namespace],
      supportStatus: 'partially_understood',
      structureUnderstood: true,
      behaviorVerified: false,
      readyForPythonTranslation: false,
      reason:
        'Namespace padrão identificado, porém este opcode específico ainda não possui mapeamento completo verificado.',
    };
  }

  // Declared project extension (e.g. flippermove, flippersensors, etc.) or extension-like namespace
  if (namespace && declaredSet.has(namespace)) {
    return {
      opcode,
      namespace,
      category: inferExtensionCategory(namespace),
      supportStatus: 'partially_understood',
      structureUnderstood: true,
      behaviorVerified: false,
      readyForPythonTranslation: false,
      reason: `Pertence à extensão declarada "${namespace}". Entradas e campos foram extraídos, mas o código-fonte/API de hardware da extensão não está disponível para verificação comportamental.`,
    };
  }

  return {
    opcode,
    namespace,
    category: namespace ? `Extensão (${namespace})` : 'Não suportado',
    supportStatus: 'unsupported',
    structureUnderstood: false,
    behaviorVerified: false,
    readyForPythonTranslation: false,
    reason:
      'Opcode não reconhecido nem declarado nas extensões conhecidas; preservado integralmente sem descarte.',
  };
}

function inferExtensionCategory(namespace) {
  const lower = namespace.toLowerCase();
  if (lower.includes('move')) return 'Extensão: Movimento';
  if (lower.includes('motor')) return 'Extensão: Motores';
  if (lower.includes('sensor')) return 'Extensão: Sensores';
  if (lower.includes('event')) return 'Extensão: Eventos';
  if (lower.includes('light') || lower.includes('display')) {
    return 'Extensão: Luz / Matriz';
  }
  if (lower.includes('sound')) return 'Extensão: Som';
  return `Extensão: ${namespace}`;
}

/**
 * Builds the aggregated block registry from normalized blocks across all targets.
 */
export function buildBlockRegistry(normalizedBlocks, declaredExtensions = []) {
  const byOpcode = new Map();

  for (const block of normalizedBlocks) {
    const classification = classifyBlockOpcode(block.opcode, declaredExtensions);
    const existing = byOpcode.get(block.opcode) || {
      opcode: block.opcode,
      namespace: classification.namespace,
      category: classification.category,
      occurrences: 0,
      shadowOccurrences: 0,
      regularOccurrences: 0,
      extractedFields: new Set(),
      extractedInputs: new Set(),
      hasMutation: false,
      structureUnderstood: classification.structureUnderstood,
      behaviorVerified: classification.behaviorVerified,
      readyForPythonTranslation: classification.readyForPythonTranslation,
      supportStatus: classification.supportStatus,
      notes: classification.reason,
    };

    existing.occurrences += 1;
    if (block.shadow) existing.shadowOccurrences += 1;
    else existing.regularOccurrences += 1;

    for (const fieldName of Object.keys(block.fields || {})) {
      existing.extractedFields.add(fieldName);
    }
    for (const inputName of Object.keys(block.inputs || {})) {
      existing.extractedInputs.add(inputName);
    }
    if (block.mutation) {
      existing.hasMutation = true;
    }

    byOpcode.set(block.opcode, existing);
  }

  const entries = Array.from(byOpcode.values())
    .map((entry) => ({
      ...entry,
      extractedFields: Array.from(entry.extractedFields).sort(),
      extractedInputs: Array.from(entry.extractedInputs).sort(),
    }))
    .sort((a, b) => b.occurrences - a.occurrences || a.opcode.localeCompare(b.opcode));

  const categoryMap = new Map();
  const statusCounts = {
    recognized: 0,
    partially_understood: 0,
    unsupported: 0,
  };

  for (const entry of entries) {
    statusCounts[entry.supportStatus] =
      (statusCounts[entry.supportStatus] || 0) + entry.occurrences;

    const cat = categoryMap.get(entry.category) || {
      category: entry.category,
      uniqueOpcodes: 0,
      totalBlocks: 0,
    };
    cat.uniqueOpcodes += 1;
    cat.totalBlocks += entry.occurrences;
    categoryMap.set(entry.category, cat);
  }

  return {
    totalUniqueOpcodes: entries.length,
    statusCounts,
    categories: Array.from(categoryMap.values()).sort(
      (a, b) => b.totalBlocks - a.totalBlocks
    ),
    entries,
  };
}
