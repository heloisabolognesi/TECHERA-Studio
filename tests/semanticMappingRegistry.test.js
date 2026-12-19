import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getSemanticMapping,
  getSemanticMappingSources,
  getSemanticMappingStatuses,
  listSemanticMappings,
  SEMANTIC_MAPPING_REGISTRY,
  SEMANTIC_SUPPORT_STATUS,
} from '../server/services/semanticMappingRegistry.js';

describe('Registro semântico MicroPython do SPIKE Prime', () => {
  it('expõe os quatro estados de verificação exigidos', () => {
    assert.deepEqual(Object.values(SEMANTIC_SUPPORT_STATUS).sort(), [
      'partially_verified',
      'unsupported',
      'unverified',
      'verified',
    ]);

    const statuses = getSemanticMappingStatuses();
    assert.ok(statuses.verified > 0);
    assert.ok(statuses.partially_verified > 0);
    assert.equal(statuses.unverified, 0);
    assert.equal(statuses.unsupported, 0);
  });

  it('registra a semântica oficial de espera e preserva unidades/contexto', () => {
    const wait = getSemanticMapping('control_wait');
    assert.ok(wait);
    assert.equal(wait.supportStatus, 'verified');
    assert.equal(wait.api, 'runloop.sleep_ms');
    assert.deepEqual(wait.requiredInputs, ['DURATION']);
    assert.deepEqual(wait.requiredImports, ['runloop']);
    assert.equal(wait.asynchronous, true);
    assert.match(wait.unitConversions[0], /seconds/);
  });

  it('preserva campos obrigatórios e limitações de variáveis', () => {
    const setVariable = getSemanticMapping('data_setvariableto');
    assert.ok(setVariable);
    assert.deepEqual(setVariable.requiredFields, ['VARIABLE']);
    assert.deepEqual(setVariable.requiredInputs, ['VALUE']);
    assert.equal(setVariable.supportStatus, 'partially_verified');
    assert.ok(setVariable.limitations.length > 0);
  });

  it('permite filtrar mapeamentos por categoria e estado', () => {
    const verifiedControl = listSemanticMappings({
      category: 'Controle',
      supportStatus: 'verified',
    });
    assert.ok(verifiedControl.length >= 2);
    assert.ok(verifiedControl.every((entry) => entry.category === 'Controle'));
    assert.ok(verifiedControl.every((entry) => entry.supportStatus === 'verified'));
  });

  it('mantém fontes oficiais em cada mapeamento e no catálogo de fontes', () => {
    const sources = getSemanticMappingSources();
    assert.match(sources.pythonApi, /^https:\/\/spike\.legoeducation\.com\//);
    assert.match(sources.hubProtocol, /^https:\/\/lego\.github\.io\//);
    assert.ok(
      SEMANTIC_MAPPING_REGISTRY.every((entry) =>
        entry.documentationSources.includes(sources.pythonApi)
      )
    );
  });

  it('não cria mapeamentos para Flipper nem inventa opcodes de hardware nativo', () => {
    assert.equal(
      SEMANTIC_MAPPING_REGISTRY.some((entry) => entry.opcode.toLowerCase().includes('flipper')),
      false
    );
    assert.equal(getSemanticMapping('flippermove_startSteer'), null);
    assert.equal(getSemanticMapping('spike_motor_run'), null);
  });
});
