/**
 * Registro semântico da Parte 4.1.
 *
 * Este módulo não gera MicroPython e não altera o interpretador estrutural.
 * Ele descreve a relação entre semântica de blocos e a API oficial do
 * ambiente MicroPython do LEGO Education SPIKE Prime.
 */

export const SEMANTIC_SUPPORT_STATUS = Object.freeze({
  VERIFIED: 'verified',
  PARTIALLY_VERIFIED: 'partially_verified',
  UNVERIFIED: 'unverified',
  UNSUPPORTED: 'unsupported',
});

const OFFICIAL_PYTHON_REFERENCE =
  'https://spike.legoeducation.com/prime/help/lls-help-python';
const OFFICIAL_PROTOCOL_REFERENCE = 'https://lego.github.io/spike-prime-docs/';

function mapping({
  opcode,
  category,
  requiredInputs = [],
  requiredFields = [],
  optionalInputs = [],
  expectedValueTypes = {},
  api = null,
  requiredImports = [],
  parameterMapping = {},
  unitConversions = [],
  expectedReturnValue = null,
  asynchronous = false,
  executionContext = 'main_coroutine',
  supportStatus,
  documentationSources = [OFFICIAL_PYTHON_REFERENCE],
  limitations = [],
}) {
  return Object.freeze({
    opcode,
    category,
    requiredInputs: Object.freeze([...requiredInputs]),
    requiredFields: Object.freeze([...requiredFields]),
    optionalInputs: Object.freeze([...optionalInputs]),
    expectedValueTypes: Object.freeze({ ...expectedValueTypes }),
    api,
    requiredImports: Object.freeze([...requiredImports]),
    parameterMapping: Object.freeze({ ...parameterMapping }),
    unitConversions: Object.freeze([...unitConversions]),
    expectedReturnValue,
    asynchronous,
    executionContext,
    supportStatus,
    documentationSources: Object.freeze([...documentationSources]),
    limitations: Object.freeze([...limitations]),
  });
}

/**
 * Mapeamentos semânticos confirmados para blocos padrão presentes no IR.
 *
 * Blocos de hardware nativos do SPIKE App 3 só devem ser adicionados quando
 * o opcode exportado e seus campos forem confirmados em um projeto real ou
 * em documentação/fonte oficial. Nenhum opcode Flipper entra neste registro.
 */
const SEMANTIC_MAPPINGS = [
  mapping({
    opcode: 'control_wait',
    category: 'Controle',
    requiredInputs: ['DURATION'],
    expectedValueTypes: { DURATION: 'number' },
    api: 'runloop.sleep_ms',
    requiredImports: ['runloop'],
    parameterMapping: { DURATION: 'duration_ms' },
    unitConversions: ['Scratch duration in seconds × 1000 = runloop milliseconds'],
    asynchronous: true,
    executionContext: 'main_coroutine',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
    limitations: ['The exact exported input encoding must be read from the project IR.'],
  }),
  mapping({
    opcode: 'control_wait_until',
    category: 'Controle',
    requiredInputs: ['CONDITION'],
    expectedValueTypes: { CONDITION: 'boolean_expression' },
    api: 'runloop.until',
    requiredImports: ['runloop'],
    parameterMapping: { CONDITION: 'predicate_callable' },
    expectedReturnValue: 'None',
    asynchronous: true,
    executionContext: 'main_coroutine',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: [
      'The block condition must be converted into a callable without blocking the run loop.',
      'Timeout behavior is not represented by the standard block input.',
    ],
  }),
  mapping({
    opcode: 'control_repeat',
    category: 'Controle',
    requiredInputs: ['TIMES', 'SUBSTACK'],
    expectedValueTypes: { TIMES: 'integer', SUBSTACK: 'statement_stack' },
    api: 'Python for/range',
    requiredImports: [],
    parameterMapping: { TIMES: 'range_count', SUBSTACK: 'loop_body' },
    executionContext: 'main_coroutine_or_procedure',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
    limitations: ['The mapping describes control semantics only; no source code is emitted in Part 4.1.'],
  }),
  mapping({
    opcode: 'control_forever',
    category: 'Controle',
    requiredInputs: ['SUBSTACK'],
    expectedValueTypes: { SUBSTACK: 'statement_stack' },
    api: 'Python while True',
    parameterMapping: { SUBSTACK: 'loop_body' },
    executionContext: 'main_coroutine_or_procedure',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
    limitations: ['A generated loop must yield when it contains long-running polling logic.'],
  }),
  mapping({
    opcode: 'control_if',
    category: 'Controle',
    requiredInputs: ['CONDITION', 'SUBSTACK'],
    optionalInputs: ['SUBSTACK2'],
    expectedValueTypes: {
      CONDITION: 'boolean_expression',
      SUBSTACK: 'statement_stack',
    },
    api: 'Python if',
    parameterMapping: { CONDITION: 'condition', SUBSTACK: 'then_body' },
    executionContext: 'main_coroutine_or_procedure',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
    limitations: ['Nested asynchronous statements determine whether the enclosing context must be async.'],
  }),
  mapping({
    opcode: 'control_if_else',
    category: 'Controle',
    requiredInputs: ['CONDITION', 'SUBSTACK', 'SUBSTACK2'],
    expectedValueTypes: {
      CONDITION: 'boolean_expression',
      SUBSTACK: 'statement_stack',
      SUBSTACK2: 'statement_stack',
    },
    api: 'Python if/else',
    parameterMapping: {
      CONDITION: 'condition',
      SUBSTACK: 'then_body',
      SUBSTACK2: 'else_body',
    },
    executionContext: 'main_coroutine_or_procedure',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
    limitations: ['Nested asynchronous statements determine whether the enclosing context must be async.'],
  }),
  mapping({
    opcode: 'operator_add',
    category: 'Operadores',
    requiredInputs: ['NUM1', 'NUM2'],
    expectedValueTypes: { NUM1: 'number', NUM2: 'number' },
    api: 'Python +',
    parameterMapping: { NUM1: 'left', NUM2: 'right' },
    expectedReturnValue: 'number',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: ['The Hub environment emphasizes integer data; decimal behavior needs explicit policy.'],
  }),
  mapping({
    opcode: 'operator_gt',
    category: 'Operadores',
    requiredInputs: ['OPERAND1', 'OPERAND2'],
    expectedValueTypes: { OPERAND1: 'comparable', OPERAND2: 'comparable' },
    api: 'Python >',
    parameterMapping: { OPERAND1: 'left', OPERAND2: 'right' },
    expectedReturnValue: 'boolean',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
  }),
  mapping({
    opcode: 'operator_lt',
    category: 'Operadores',
    requiredInputs: ['OPERAND1', 'OPERAND2'],
    expectedValueTypes: { OPERAND1: 'comparable', OPERAND2: 'comparable' },
    api: 'Python <',
    parameterMapping: { OPERAND1: 'left', OPERAND2: 'right' },
    expectedReturnValue: 'boolean',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
  }),
  mapping({
    opcode: 'operator_equals',
    category: 'Operadores',
    requiredInputs: ['OPERAND1', 'OPERAND2'],
    expectedValueTypes: { OPERAND1: 'any', OPERAND2: 'any' },
    api: 'Python ==',
    parameterMapping: { OPERAND1: 'left', OPERAND2: 'right' },
    expectedReturnValue: 'boolean',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: ['Scratch coercion rules for mixed text and numeric values need an explicit generator policy.'],
  }),
  mapping({
    opcode: 'operator_and',
    category: 'Operadores',
    requiredInputs: ['OPERAND1', 'OPERAND2'],
    expectedValueTypes: { OPERAND1: 'boolean', OPERAND2: 'boolean' },
    api: 'Python and',
    parameterMapping: { OPERAND1: 'left', OPERAND2: 'right' },
    expectedReturnValue: 'boolean',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
  }),
  mapping({
    opcode: 'operator_or',
    category: 'Operadores',
    requiredInputs: ['OPERAND1', 'OPERAND2'],
    expectedValueTypes: { OPERAND1: 'boolean', OPERAND2: 'boolean' },
    api: 'Python or',
    parameterMapping: { OPERAND1: 'left', OPERAND2: 'right' },
    expectedReturnValue: 'boolean',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
  }),
  mapping({
    opcode: 'operator_not',
    category: 'Operadores',
    requiredInputs: ['OPERAND'],
    expectedValueTypes: { OPERAND: 'boolean' },
    api: 'Python not',
    parameterMapping: { OPERAND: 'operand' },
    expectedReturnValue: 'boolean',
    executionContext: 'expression',
    supportStatus: SEMANTIC_SUPPORT_STATUS.VERIFIED,
  }),
  mapping({
    opcode: 'data_setvariableto',
    category: 'Variáveis',
    requiredInputs: ['VALUE'],
    requiredFields: ['VARIABLE'],
    expectedValueTypes: { VALUE: 'any' },
    api: 'Python variable assignment',
    parameterMapping: { VARIABLE: 'variable_name', VALUE: 'value_expression' },
    executionContext: 'target_or_stage_scope',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: ['Stage/global and target/local scope must be preserved from the IR.'],
  }),
  mapping({
    opcode: 'procedures_call',
    category: 'Procedimentos',
    requiredInputs: [],
    optionalInputs: ['procedure_arguments'],
    expectedValueTypes: { procedure_arguments: 'expressions' },
    api: 'Python function call',
    parameterMapping: { mutation: 'function_signature', inputs: 'arguments' },
    executionContext: 'main_coroutine_or_procedure',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: [
      'The IR mutation is authoritative for argument order, but async propagation must be resolved before generation.',
      'Warp semantics do not have a direct MicroPython equivalent confirmed here.',
    ],
  }),
  mapping({
    opcode: 'procedures_definition',
    category: 'Procedimentos',
    requiredInputs: ['custom_block'],
    expectedValueTypes: { custom_block: 'procedure_prototype' },
    api: 'Python def',
    parameterMapping: { mutation: 'function_signature', body: 'procedure_body' },
    executionContext: 'module_scope',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: ['A procedure containing awaitable hardware operations must become async.'],
  }),
  mapping({
    opcode: 'event_whenflagclicked',
    category: 'Eventos',
    api: 'runloop.run(main())',
    requiredImports: ['runloop'],
    executionContext: 'program_entrypoint',
    supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
    limitations: ['The exact native SPIKE event opcode and startup lifecycle need confirmation from a real native export.'],
  }),
];

const MAPPING_BY_OPCODE = new Map(
  SEMANTIC_MAPPINGS.map((entry) => [entry.opcode, entry])
);

export function getSemanticMapping(opcode) {
  return MAPPING_BY_OPCODE.get(opcode) || null;
}

export function listSemanticMappings({ category, supportStatus } = {}) {
  return SEMANTIC_MAPPINGS.filter(
    (entry) =>
      (!category || entry.category === category) &&
      (!supportStatus || entry.supportStatus === supportStatus)
  );
}

export function getSemanticMappingStatuses() {
  return Object.values(SEMANTIC_SUPPORT_STATUS).reduce((counts, status) => {
    counts[status] = SEMANTIC_MAPPINGS.filter(
      (entry) => entry.supportStatus === status
    ).length;
    return counts;
  }, {});
}

export function getSemanticMappingSources() {
  return Object.freeze({
    pythonApi: OFFICIAL_PYTHON_REFERENCE,
    hubProtocol: OFFICIAL_PROTOCOL_REFERENCE,
  });
}

export const SEMANTIC_MAPPING_REGISTRY = Object.freeze(
  SEMANTIC_MAPPINGS.map((entry) => ({ ...entry }))
);
