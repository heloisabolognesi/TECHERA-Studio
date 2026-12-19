import test from 'node:test';
import assert from 'node:assert/strict';
import { LEARNING_MODULES, LEARNING_SOURCES } from '../src/data/learningContent.js';

test('centro de aprendizagem possui dez módulos progressivos em português', () => {
  assert.equal(LEARNING_MODULES.length, 10);
  assert.deepEqual(LEARNING_MODULES.map((module) => module.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(LEARNING_MODULES.every((module) => module.title && module.objective && module.intro));
});

test('cada aula contém exemplo, comparação bloco-Python, desafio e quiz interativo', () => {
  for (const module of LEARNING_MODULES) {
    assert.ok(module.code.includes('\n') || module.code.length > 0, module.title);
    assert.ok(module.visual.length > 0, module.title);
    assert.ok(module.explanation.length >= 2, module.title);
    assert.ok(module.blockName && module.blockCode && module.comparison, module.title);
    assert.ok(module.robotics && module.challenge && module.hint && module.summary, module.title);
    assert.equal(module.quiz.options.length, 3, module.title);
    assert.ok(module.quiz.answer >= 0 && module.quiz.answer < module.quiz.options.length, module.title);
    assert.ok(module.quiz.feedback, module.title);
  }
});

test('referências do centro são links HTTPS externos', () => {
  assert.ok(LEARNING_SOURCES.length >= 2);
  assert.ok(LEARNING_SOURCES.every((source) => /^https:\/\//.test(source.url)));
});
