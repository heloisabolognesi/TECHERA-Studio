import {
  getSemanticMapping,
  SEMANTIC_SUPPORT_STATUS,
} from './semanticMappingRegistry.js';

const VERIFIED = SEMANTIC_SUPPORT_STATUS.VERIFIED;

function isObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeText(value, fallback = '') {
  return value === null || value === undefined ? fallback : String(value);
}

function quotePython(value) {
  return JSON.stringify(safeText(value));
}

function normalizeIdentifier(value, fallback = 'variavel') {
  const raw = safeText(value, fallback)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/^([^a-zA-Z_])/, '_$1')
    .replace(/_+/g, '_')
    .replace(/^_+$/, '_');
  return raw || fallback;
}

function createDiagnostic({
  severity = 'error',
  code,
  message,
  blockId = null,
  opcode = null,
  supportStatus = null,
  missingInformation = [],
}) {
  return {
    severity,
    code,
    message,
    blockId,
    opcode,
    supportStatus,
    missingInformation: [...missingInformation],
  };
}

function getField(block, name) {
  return block?.fields?.[name]?.value ?? null;
}

function getInput(node, name) {
  return node?.inputs?.[name] || null;
}

function firstConnectedNode(input) {
  return asArray(input?.connectedChain)[0] || null;
}

function getInlineValue(input) {
  if (!input?.inlineValue) return null;
  return input.inlineValue.value;
}

function inputHasValue(input) {
  return Boolean(
    input &&
      (firstConnectedNode(input) ||
        (input.inlineValue && input.inlineValue.value !== null && input.inlineValue.value !== undefined) ||
        input.shadowBlock)
  );
}

function numberLiteral(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : null;
}

class CodeWriter {
  constructor() {
    this.lines = [];
    this.level = 0;
  }

  write(line = '') {
    this.lines.push(`${'    '.repeat(this.level)}${line}`.trimEnd());
  }

  indent() {
    this.level += 1;
  }

  dedent() {
    this.level = Math.max(0, this.level - 1);
  }

  toString() {
    return `${this.lines.join('\n').trimEnd()}\n`;
  }
}

class GeneratorContext {
  constructor(ir) {
    this.ir = ir;
    this.writer = new CodeWriter();
    this.diagnostics = [];
    this.translatedBlocks = [];
    this.imports = new Set();
    this.generatedStatementCount = 0;
    this.seenBlockIds = new Set();
    this.usedNames = new Set();
  }

  addImport(value) {
    if (value) this.imports.add(value);
  }

  addDiagnostic(details) {
    this.diagnostics.push(createDiagnostic(details));
  }

  markTranslated(node) {
    if (node?.blockId) {
      this.translatedBlocks.push({
        blockId: node.blockId,
        opcode: node.opcode || null,
      });
      this.seenBlockIds.add(node.blockId);
    }
    this.generatedStatementCount += 1;
  }

  identifier(value, fallback = 'variavel') {
    const base = normalizeIdentifier(value, fallback);
    if (!this.usedNames.has(base)) {
      this.usedNames.add(base);
      return base;
    }
    let index = 2;
    while (this.usedNames.has(`${base}_${index}`)) index += 1;
    const resolved = `${base}_${index}`;
    this.usedNames.add(resolved);
    return resolved;
  }
}

function mappingFor(ctx, node) {
  const mapping = getSemanticMapping(node?.opcode);
  if (!mapping) {
    ctx.addDiagnostic({
      code: 'OPCODE_SEMANTIC_MAPPING_MISSING',
      message: `O bloco "${safeText(node?.opcode, 'sem opcode')}" não possui mapeamento semântico disponível.`,
      blockId: node?.blockId,
      opcode: node?.opcode,
      supportStatus: SEMANTIC_SUPPORT_STATUS.UNSUPPORTED,
      missingInformation: ['Mapeamento semântico oficial do opcode.'],
    });
    return null;
  }

  for (const requiredImport of mapping.requiredImports) {
    ctx.addImport(requiredImport);
  }

  if (mapping.supportStatus !== VERIFIED) {
    ctx.addDiagnostic({
      code: 'BLOCK_SEMANTIC_STATUS_NOT_VERIFIED',
      message: `O bloco "${safeText(node?.opcode, 'sem opcode')}" não foi traduzido porque seu status é "${mapping.supportStatus}".`,
      blockId: node?.blockId,
      opcode: node?.opcode,
      supportStatus: mapping.supportStatus,
      missingInformation: mapping.limitations,
    });
    return null;
  }

  for (const inputName of mapping.requiredInputs) {
    if (!inputHasValue(getInput(node, inputName))) {
      ctx.addDiagnostic({
        code: 'MISSING_REQUIRED_BLOCK_INPUT',
        message: `O bloco "${safeText(node?.opcode, 'sem opcode')}" não possui a entrada obrigatória "${inputName}".`,
        blockId: node?.blockId,
        opcode: node?.opcode,
        supportStatus: VERIFIED,
        missingInformation: [`Entrada ${inputName} no IR normalizado.`],
      });
    }
  }

  for (const fieldName of mapping.requiredFields) {
    if (getField(node, fieldName) === null || getField(node, fieldName) === undefined) {
      ctx.addDiagnostic({
        code: 'MISSING_REQUIRED_BLOCK_FIELD',
        message: `O bloco "${safeText(node?.opcode, 'sem opcode')}" não possui o campo obrigatório "${fieldName}".`,
        blockId: node?.blockId,
        opcode: node?.opcode,
        supportStatus: VERIFIED,
        missingInformation: [`Campo ${fieldName} no IR normalizado.`],
      });
    }
  }

  return mapping;
}

function renderFieldOrInput(ctx, node, fieldNames = [], inputNames = [], options = {}) {
  for (const inputName of inputNames) {
    const input = getInput(node, inputName);
    const connected = firstConnectedNode(input);
    if (connected) return renderExpression(ctx, connected, options);
    const inline = getInlineValue(input);
    if (inline !== null && inline !== undefined) {
      return options.numeric ? numberLiteral(inline) || '0' : quotePython(inline);
    }
  }

  for (const fieldName of fieldNames) {
    const value = getField(node, fieldName);
    if (value !== null && value !== undefined) {
      return options.numeric ? numberLiteral(value) || '0' : quotePython(value);
    }
  }

  return options.fallback ?? 'None';
}

function renderExpression(ctx, node, options = {}) {
  if (!node || typeof node !== 'object') return options.fallback ?? 'None';

  if (node.opcode === 'math_number') {
    const value = getField(node, 'NUM');
    return numberLiteral(value) || numberLiteral(getInlineValue(node.inputs?.VALUE)) || '0';
  }
  if (node.opcode === 'text') {
    const value = getField(node, 'TEXT');
    return quotePython(value ?? getInlineValue(node.inputs?.TEXT) ?? '');
  }
  if (node.opcode === 'data_variable') {
    return normalizeIdentifier(getField(node, 'VARIABLE') || getField(node, 'VALUE'), 'variavel');
  }

  const mapping = getSemanticMapping(node.opcode);
  if (!mapping || mapping.supportStatus !== VERIFIED) {
    mappingFor(ctx, node);
    return 'None';
  }

  switch (node.opcode) {
    case 'operator_gt':
      return `(${renderExpressionInput(ctx, node, 'OPERAND1')} > ${renderExpressionInput(ctx, node, 'OPERAND2')})`;
    case 'operator_lt':
      return `(${renderExpressionInput(ctx, node, 'OPERAND1')} < ${renderExpressionInput(ctx, node, 'OPERAND2')})`;
    case 'operator_and':
      return `(${renderExpressionInput(ctx, node, 'OPERAND1')} and ${renderExpressionInput(ctx, node, 'OPERAND2')})`;
    case 'operator_or':
      return `(${renderExpressionInput(ctx, node, 'OPERAND1')} or ${renderExpressionInput(ctx, node, 'OPERAND2')})`;
    case 'operator_not':
      return `(not ${renderExpressionInput(ctx, node, 'OPERAND')})`;
    default:
      mappingFor(ctx, node);
      return 'None';
  }
}

function renderExpressionInput(ctx, node, inputName) {
  const input = getInput(node, inputName);
  const connected = firstConnectedNode(input);
  if (connected) return renderExpression(ctx, connected);
  const inline = getInlineValue(input);
  if (inline !== null && inline !== undefined) {
    return numberLiteral(inline) || quotePython(inline);
  }
  return 'None';
}

function renderDuration(ctx, node) {
  const input = getInput(node, 'DURATION');
  const connected = firstConnectedNode(input);
  if (connected) {
    const expression = renderExpression(ctx, connected);
    return `int((${expression}) * 1000)`;
  }
  const inline = getInlineValue(input);
  const field = getField(node, 'DURATION');
  const numeric = numberLiteral(inline ?? field);
  if (numeric !== null) return `int((${numeric}) * 1000)`;
  return '0';
}

function renderStatements(ctx, nodes, writer = ctx.writer) {
  const list = asArray(nodes);
  if (list.length === 0) {
    writer.write('pass');
    return;
  }

  let emitted = false;
  for (const node of list) {
    if (!node || typeof node !== 'object') {
      ctx.addDiagnostic({
        code: 'INVALID_IR_STATEMENT_NODE',
        message: 'Uma etapa de execução inválida foi encontrada e não pôde ser traduzida.',
        supportStatus: SEMANTIC_SUPPORT_STATUS.UNSUPPORTED,
        missingInformation: ['Objeto de etapa de execução válido.'],
      });
      continue;
    }

    const emittedThis = renderStatement(ctx, node, writer);
    emitted = emitted || emittedThis;
  }

  if (!emitted) writer.write('pass');
}

function renderNestedStatements(ctx, node, inputName, writer) {
  const nested = getInput(node, inputName)?.connectedChain;
  writer.indent();
  renderStatements(ctx, nested, writer);
  writer.dedent();
}

function renderStatement(ctx, node, writer) {
  if (node.shadow) return false;

  if (node.opcode === 'event_whenflagclicked') {
    mappingFor(ctx, node);
    writer.write(`# Evento de início preservado: ${node.blockId || 'sem ID'}`);
    return true;
  }

  const mapping = mappingFor(ctx, node);
  if (!mapping) {
    writer.write(`# BLOCO NÃO TRADUZIDO [${safeText(node.opcode, 'sem opcode')}] ID: ${safeText(node.blockId, 'sem ID')}`);
    return true;
  }

  switch (node.opcode) {
    case 'control_wait':
      writer.write(`await runloop.sleep_ms(${renderDuration(ctx, node)})`);
      ctx.markTranslated(node);
      return true;
    case 'control_repeat': {
      const times = renderExpressionInput(ctx, node, 'TIMES');
      writer.write(`for _ in range(int(${times})): `);
      writer.lines[writer.lines.length - 1] = writer.lines[writer.lines.length - 1].replace(/: $/, ':');
      renderNestedStatements(ctx, node, 'SUBSTACK', writer);
      ctx.markTranslated(node);
      return true;
    }
    case 'control_forever':
      writer.write('while True:');
      renderNestedStatements(ctx, node, 'SUBSTACK', writer);
      ctx.markTranslated(node);
      return true;
    case 'control_if':
      writer.write(`if ${renderExpressionInput(ctx, node, 'CONDITION')}:`);
      renderNestedStatements(ctx, node, 'SUBSTACK', writer);
      ctx.markTranslated(node);
      return true;
    case 'control_if_else':
      writer.write(`if ${renderExpressionInput(ctx, node, 'CONDITION')}:`);
      renderNestedStatements(ctx, node, 'SUBSTACK', writer);
      writer.write('else:');
      renderNestedStatements(ctx, node, 'SUBSTACK2', writer);
      ctx.markTranslated(node);
      return true;
    default:
      writer.write(`# BLOCO NÃO TRADUZIDO [${safeText(node.opcode, 'sem opcode')}] ID: ${safeText(node.blockId, 'sem ID')}`);
      return true;
  }
}

function collectStacks(ir) {
  return asArray(ir?.stacks).filter((stack) => isObject(stack));
}

function collectNodesFromStack(stack) {
  return asArray(stack.steps).filter((step) => isObject(step));
}

function writeHeader(ctx) {
  ctx.writer.write('# Código MicroPython gerado pelo Tech Era Studio');
  ctx.writer.write('# O status da tradução e os diagnósticos devem ser revisados antes da execução.');
  ctx.writer.write('');
}

function writeImports(ctx) {
  for (const importName of [...ctx.imports].sort()) {
    if (importName.includes('.')) {
      const [parent, child] = importName.split('.', 2);
      ctx.writer.write(`from ${parent} import ${child}`);
    } else {
      ctx.writer.write(`import ${importName}`);
    }
  }
  if (ctx.imports.size > 0) ctx.writer.write('');
}

function writeStateDiagnostics(ctx) {
  const variables = asArray(ctx.ir?.variables).filter(isObject);
  for (const variable of variables) {
    ctx.addDiagnostic({
      code: 'VARIABLE_TRANSLATION_NOT_VERIFIED',
      message: `A variável "${safeText(variable.name, variable.id || 'sem nome')}" foi preservada no IR, mas não foi emitida como atribuição MicroPython.`,
      supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
      missingInformation: ['Mapping verified para blocos de dados e política de escopo por alvo.'],
    });
    ctx.writer.write(`# VARIÁVEL PRESERVADA NO IR: ${safeText(variable.name, variable.id || 'sem nome')} = ${JSON.stringify(variable.initialValue ?? null)}`);
  }

  for (const list of asArray(ctx.ir?.lists).filter(isObject)) {
    ctx.addDiagnostic({
      code: 'LIST_TRANSLATION_NOT_VERIFIED',
      message: `A lista "${safeText(list.name, list.id || 'sem nome')}" foi preservada no IR, mas não foi emitida como estado MicroPython.`,
      supportStatus: SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
      missingInformation: ['Mapping verified para operações de listas.'],
    });
    ctx.writer.write(`# LISTA PRESERVADA NO IR: ${safeText(list.name, list.id || 'sem nome')} = ${JSON.stringify(list.initialItems || [])}`);
  }

  if (variables.length > 0 || asArray(ctx.ir?.lists).length > 0) ctx.writer.write('');
}

function writeProceduresDiagnostics(ctx) {
  for (const procedure of asArray(ctx.ir?.procedures).filter(isObject)) {
    const blockId = procedure.definitionBlockId || null;
    const opcode = 'procedures_definition';
    const mapping = getSemanticMapping(opcode);
    ctx.addDiagnostic({
      code: 'PROCEDURE_GENERATION_NOT_VERIFIED',
      message: `O procedimento "${safeText(procedure.displayName || procedure.proccode, 'sem nome')}" não foi gerado porque a propagação assíncrona ainda é parcial.`,
      blockId,
      opcode,
      supportStatus: mapping?.supportStatus || SEMANTIC_SUPPORT_STATUS.PARTIALLY_VERIFIED,
      missingInformation: mapping?.limitations || ['Política de async para procedimentos.'],
    });
    ctx.writer.write(`# PROCEDIMENTO NÃO TRADUZIDO: ${safeText(procedure.displayName || procedure.proccode, 'sem nome')}`);
  }
  if (asArray(ctx.ir?.procedures).length > 0) ctx.writer.write('');
}

export function generateMicroPythonFromIR(ir) {
  if (!isObject(ir) || ir.irVersion !== '1.0' || ir.interpreted !== true) {
    return {
      status: 'blocked',
      canExecute: false,
      code: '# Não foi possível gerar o código: IR v1.0 válido não encontrado.\n',
      imports: [],
      diagnostics: [
        createDiagnostic({
          code: 'INVALID_IR',
          message: 'A geração exige uma interpretação IR v1.0 válida.',
          supportStatus: SEMANTIC_SUPPORT_STATUS.UNSUPPORTED,
          missingInformation: ['irVersion igual a 1.0 e interpreted igual a true.'],
        }),
      ],
      translatedBlocks: [],
      unsupportedBlocks: [],
    };
  }

  const ctx = new GeneratorContext(ir);
  writeHeader(ctx);

  const stacks = collectStacks(ir);
  if (stacks.length === 0) {
    ctx.addDiagnostic({
      code: 'NO_EXECUTION_STACKS',
      severity: 'warning',
      message: 'O IR não contém pilhas de execução para traduzir.',
      missingInformation: ['Pelo menos uma pilha de execução com steps.'],
    });
  }

  for (const stack of stacks) {
    const stackName = normalizeIdentifier(
      `programa_${stack.targetName || stack.targetId || 'alvo'}_${stack.entryBlockId || 'pilha'}`,
      'programa'
    );
    ctx.writer.write(`async def ${stackName}():`);
    ctx.writer.indent();
    renderStatements(ctx, collectNodesFromStack(stack));
    ctx.writer.dedent();
    ctx.writer.write('');
  }

  writeProceduresDiagnostics(ctx);
  writeStateDiagnostics(ctx);

  if (stacks.length > 0) {
    ctx.addImport('runloop');
    ctx.writer.write('if __name__ == "__main__":');
    ctx.writer.indent();
    const names = stacks.map((stack) =>
      normalizeIdentifier(
        `programa_${stack.targetName || stack.targetId || 'alvo'}_${stack.entryBlockId || 'pilha'}`,
        'programa'
      )
    );
    const coroutines = names.map((name) => `${name}()`);
    ctx.writer.write(
      coroutines.length === 1
        ? `runloop.run(${coroutines[0]})`
        : `runloop.run(*[${coroutines.join(', ')}])`
    );
    ctx.writer.dedent();
  }

  const imports = [...ctx.imports].sort();
  const headerAndBody = ctx.writer.lines;
  const importLines = imports.map((importName) =>
    importName.includes('.')
      ? `from ${importName.split('.', 2)[0]} import ${importName.split('.', 2)[1]}`
      : `import ${importName}`
  );

  const bodyStart = headerAndBody.findIndex((line) => line === '');
  const body = bodyStart >= 0 ? headerAndBody.slice(bodyStart + 1) : headerAndBody;
  const header = headerAndBody.slice(0, bodyStart >= 0 ? bodyStart : headerAndBody.length);
  const code = `${[...header, ...importLines, ...(importLines.length ? [''] : []), ...body]
    .join('\n')
    .trimEnd()}\n`;

  const hasErrors = ctx.diagnostics.some((diagnostic) => diagnostic.severity === 'error');
  const hasNoStacks = stacks.length === 0;
  const status = hasNoStacks ? 'blocked' : hasErrors ? 'partial' : 'complete';
  const unsupportedBlocks = ctx.diagnostics
    .filter((diagnostic) => diagnostic.blockId || diagnostic.opcode)
    .map((diagnostic) => ({
      blockId: diagnostic.blockId,
      opcode: diagnostic.opcode,
      supportStatus: diagnostic.supportStatus,
      diagnosticCode: diagnostic.code,
    }));

  return {
    status,
    canExecute: status === 'complete',
    code,
    imports,
    diagnostics: ctx.diagnostics,
    translatedBlocks: ctx.translatedBlocks,
    unsupportedBlocks,
    summary: {
      stackCount: stacks.length,
      translatedBlockCount: ctx.translatedBlocks.length,
      diagnosticCount: ctx.diagnostics.length,
      errorCount: ctx.diagnostics.filter((item) => item.severity === 'error').length,
    },
  };
}
