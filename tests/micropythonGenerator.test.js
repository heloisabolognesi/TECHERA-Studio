import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMicroPythonFromIR } from '../server/services/micropythonGenerator.js';

function literal(value, opcode = 'math_number') {
  return {
    blockId: `literal_${String(value)}`,
    opcode,
    fields: opcode === 'math_number' ? { NUM: { value: String(value) } } : { TEXT: { value } },
    inputs: {},
    shadow: true,
  };
}

function inputFrom(node) {
  return { connectedChain: [node], inlineValue: null, shadowBlock: null };
}

function baseIR(steps, extra = {}) {
  return {
    irVersion: '1.0',
    interpreted: true,
    projectMetadata: { projectName: 'Fixture' },
    stacks: [
      {
        id: 'stack-1',
        targetId: 'target-1',
        targetName: 'Hub',
        entryBlockId: 'hat-1',
        orderedBlockIds: steps.map((step) => step.blockId),
        steps,
      },
    ],
    variables: [],
    lists: [],
    procedures: [],
    ...extra,
  };
}

test('traduz espera, repetição e expressão de comparação com import deduplicado', () => {
  const comparison = {
    blockId: 'gt-1',
    opcode: 'operator_gt',
    fields: {},
    inputs: {
      OPERAND1: inputFrom(literal(4)),
      OPERAND2: inputFrom(literal(2)),
    },
  };
  const wait = {
    blockId: 'wait-1',
    opcode: 'control_wait',
    fields: {},
    inputs: { DURATION: { inlineValue: { value: '0.5' }, connectedChain: [] } },
  };
  const repeat = {
    blockId: 'repeat-1',
    opcode: 'control_repeat',
    fields: {},
    inputs: {
      TIMES: inputFrom(literal(3)),
      SUBSTACK: { connectedChain: [wait], inlineValue: null },
    },
  };
  const result = generateMicroPythonFromIR(baseIR([
    { blockId: 'hat-1', opcode: 'event_whenflagclicked', fields: {}, inputs: {} },
    repeat,
    { blockId: 'if-1', opcode: 'control_if', fields: {}, inputs: { CONDITION: inputFrom(comparison), SUBSTACK: { connectedChain: [wait] } } },
  ]));

  assert.equal(result.status, 'partial');
  assert.equal(result.imports.filter((item) => item === 'runloop').length, 1);
  assert.match(result.code, /for _ in range\(int\(3\)\):/);
  assert.match(result.code, /await runloop\.sleep_ms\(int\(\(0\.5\) \* 1000\)\)/);
  assert.match(result.code, /\(4 > 2\)/);
  assert.ok(result.diagnostics.some((item) => item.opcode === 'event_whenflagclicked'));
  assert.equal(result.code, generateMicroPythonFromIR(baseIR([
    { blockId: 'hat-1', opcode: 'event_whenflagclicked', fields: {}, inputs: {} },
    repeat,
    { blockId: 'if-1', opcode: 'control_if', fields: {}, inputs: { CONDITION: inputFrom(comparison), SUBSTACK: { connectedChain: [wait] } } },
  ])).code);
});

test('não traduz partial, unknown ou procedimento silenciosamente', () => {
  const result = generateMicroPythonFromIR(baseIR([
    { blockId: 'partial-1', opcode: 'operator_add', fields: {}, inputs: {} },
    { blockId: 'unknown-1', opcode: 'spike_motor_run', fields: {}, inputs: {} },
  ], {
    procedures: [{ proccode: 'andar %s', displayName: 'andar', definitionBlockId: 'proc-1' }],
  }));

  assert.equal(result.status, 'partial');
  assert.match(result.code, /BLOCO NÃO TRADUZIDO/);
  assert.ok(result.diagnostics.some((item) => item.supportStatus === 'partially_verified'));
  assert.ok(result.diagnostics.some((item) => item.code === 'OPCODE_SEMANTIC_MAPPING_MISSING'));
  assert.ok(result.diagnostics.some((item) => item.code === 'PROCEDURE_GENERATION_NOT_VERIFIED'));
});

test('bloqueia IR inválido e não inventa código executável', () => {
  const result = generateMicroPythonFromIR({ irVersion: '0.9', interpreted: true });
  assert.equal(result.status, 'blocked');
  assert.equal(result.canExecute, false);
  assert.equal(result.diagnostics[0].code, 'INVALID_IR');
});

test('diagnostica entradas obrigatórias ausentes e preserva variáveis/listas sem emitir semântica não verificada', () => {
  const result = generateMicroPythonFromIR(baseIR([
    { blockId: 'wait-missing', opcode: 'control_wait', fields: {}, inputs: {} },
  ], {
    variables: [{ id: 'v1', name: 'Contador', initialValue: 3, targetId: 'target-1' }],
    lists: [{ id: 'l1', name: 'Leituras', initialItems: [1, 2], targetId: 'target-1' }],
  }));

  assert.equal(result.status, 'partial');
  assert.ok(result.diagnostics.some((item) => item.code === 'MISSING_REQUIRED_BLOCK_INPUT'));
  assert.ok(result.diagnostics.some((item) => item.code === 'VARIABLE_TRANSLATION_NOT_VERIFIED'));
  assert.ok(result.diagnostics.some((item) => item.code === 'LIST_TRANSLATION_NOT_VERIFIED'));
  assert.match(result.code, /VARIÁVEL PRESERVADA NO IR/);
  assert.doesNotMatch(result.code, /^Contador = 3$/m);
});

test('mantém múltiplos programas separados e bloqueia IR sem stacks', () => {
  const first = baseIR([
    { blockId: 'wait-a', opcode: 'control_wait', fields: {}, inputs: { DURATION: { inlineValue: { value: '1' }, connectedChain: [] } } },
  ]);
  const second = baseIR([
    { blockId: 'wait-b', opcode: 'control_wait', fields: {}, inputs: { DURATION: { inlineValue: { value: '2' }, connectedChain: [] } } },
  ]);
  second.stacks[0].id = 'stack-2';
  second.stacks[0].targetId = 'target-2';
  second.stacks[0].targetName = 'Outro Hub';

  const combined = generateMicroPythonFromIR({
    ...first,
    stacks: [...first.stacks, ...second.stacks],
  });
  assert.match(combined.code, /async def programa_Hub_hat_1/);
  assert.match(combined.code, /async def programa_Outro_Hub_hat_1/);
  assert.match(combined.code, /runloop\.run\(\*\[/);

  const empty = generateMicroPythonFromIR({ ...baseIR([]), stacks: [] });
  assert.equal(empty.status, 'blocked');
  assert.equal(empty.canExecute, false);
  assert.ok(empty.diagnostics.some((item) => item.code === 'NO_EXECUTION_STACKS'));
});
