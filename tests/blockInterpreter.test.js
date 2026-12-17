import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createAppServer } from '../server/index.js';
import { interpretSpikeProjectJson } from '../server/services/blockInterpreter.js';

function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawData = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data, 'utf8');
    const crc = zlib.crc32(rawData) >>> 0;
    const payload = zlib.deflateRawSync(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

describe('Interpretador Estrutural de Blocos SPIKE App 3', () => {
  let server;
  let baseUrl;
  const createdIds = [];

  before(async () => {
    server = createAppServer();
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    for (const id of createdIds) {
      await fetch(`${baseUrl}/api/projects/${id}`, { method: 'DELETE' }).catch(
        () => {}
      );
    }
    await new Promise((resolve) => server.close(resolve));
  });

  it('interpreta múltiplos alvos, pilhas, ordem de execução (independente da ordem das chaves JSON), sombras, variáveis, broadcasts e procedimentos', () => {
    // Deliberately put blocks in reverse / scrambled JSON key order to prove execution order follows `next` & `inputs`
    const projectJson = {
      extensions: [
        'flippermove',
        'flippermotor',
        'flippersensors',
        'flipperevents',
      ],
      meta: { semver: '3.0.0', vm: '1.2.3' },
      targets: [
        {
          isStage: true,
          name: 'Stage',
          variables: {
            var_kp: ['KP', 1.5],
          },
          lists: {
            list_log: ['leituras', [10, 20]],
          },
          broadcasts: {
            bc_start: 'iniciar_missao',
          },
          blocks: {
            b_rx_step: {
              opcode: 'control_wait',
              next: null,
              parent: 'b_rx_hat',
              inputs: { DURATION: [1, [4, '1']] },
              fields: {},
              shadow: false,
              topLevel: false,
            },
            b_rx_hat: {
              opcode: 'event_whenbroadcastreceived',
              next: 'b_rx_step',
              parent: null,
              inputs: {},
              fields: { BROADCAST_OPTION: ['iniciar_missao', 'bc_start'] },
              shadow: false,
              topLevel: true,
              x: 40,
              y: 40,
            },
          },
        },
        {
          isStage: false,
          name: 'Hub Robô',
          variables: {
            var_erro: ['erro', 0],
          },
          blocks: {
            // Put last block first in JSON
            b_stop: {
              opcode: 'flippermotor_motorStop',
              next: null,
              parent: 'b_repeat',
              inputs: {},
              fields: { PORT: ['A', null] },
              shadow: false,
              topLevel: false,
            },
            b_shadow_num: {
              opcode: 'math_number',
              next: null,
              parent: 'b_set_var',
              inputs: {},
              fields: { NUM: ['100', null] },
              shadow: true,
              topLevel: false,
            },
            b_gt: {
              opcode: 'operator_gt',
              next: null,
              parent: 'b_repeat',
              inputs: {
                OPERAND1: [3, 'b_yaw', 'b_shadow_num'],
                OPERAND2: [1, [4, '90']],
              },
              fields: {},
              shadow: false,
              topLevel: false,
            },
            b_yaw: {
              opcode: 'flippersensors_orientationAxis',
              next: null,
              parent: 'b_gt',
              inputs: {},
              fields: { AXIS: ['yaw', null] },
              shadow: false,
              topLevel: false,
            },
            b_inner_move: {
              opcode: 'flippermove_startSteer',
              next: null,
              parent: 'b_repeat',
              inputs: { STEERING: [1, [4, '0']], POWER: [1, [4, '50']] },
              fields: {},
              shadow: false,
              topLevel: false,
            },
            b_repeat: {
              opcode: 'control_repeat_until',
              next: 'b_stop',
              parent: 'b_call_proc',
              inputs: {
                CONDITION: [2, 'b_gt'],
                SUBSTACK: [2, 'b_inner_move'],
              },
              fields: {},
              shadow: false,
              topLevel: false,
            },
            b_call_proc: {
              opcode: 'procedures_call',
              next: 'b_repeat',
              parent: 'b_set_var',
              inputs: {
                arg_vel: [1, [4, '60']],
              },
              fields: {},
              shadow: false,
              topLevel: false,
              mutation: {
                tagName: 'mutation',
                proccode: 'Andar reto %s',
                argumentids: '["arg_vel"]',
                warp: 'false',
              },
            },
            b_set_var: {
              opcode: 'data_setvariableto',
              next: 'b_call_proc',
              parent: 'b_broadcast',
              inputs: {
                VALUE: [1, [10, '0']],
              },
              fields: { VARIABLE: ['erro', 'var_erro'] },
              shadow: false,
              topLevel: false,
            },
            b_broadcast: {
              opcode: 'event_broadcast',
              next: 'b_set_var',
              parent: 'b_main_hat',
              inputs: {
                BROADCAST_INPUT: [1, [11, 'iniciar_missao', 'bc_start']],
              },
              fields: {},
              shadow: false,
              topLevel: false,
            },
            b_main_hat: {
              opcode: 'flipperevents_whenProgramStarts',
              next: 'b_broadcast',
              parent: null,
              inputs: {},
              fields: {},
              shadow: false,
              topLevel: true,
              x: 100,
              y: 100,
            },
            // Custom procedure definition stack
            b_arg_reporter: {
              opcode: 'argument_reporter_string_number',
              next: null,
              parent: 'b_proc_body',
              inputs: {},
              fields: { VALUE: ['Velocidade', null] },
              shadow: false,
              topLevel: false,
            },
            b_proc_body: {
              opcode: 'flippermove_movementSpeed',
              next: null,
              parent: 'b_proc_def',
              inputs: {
                SPEED: [3, 'b_arg_reporter', 'b_shadow_num'],
              },
              fields: {},
              shadow: false,
              topLevel: false,
            },
            b_proc_proto: {
              opcode: 'procedures_prototype',
              next: null,
              parent: 'b_proc_def',
              inputs: {},
              fields: {},
              shadow: true,
              topLevel: false,
              mutation: {
                tagName: 'mutation',
                proccode: 'Andar reto %s',
                argumentids: '["arg_vel"]',
                argumentnames: '["Velocidade"]',
                argumentdefaults: '["50"]',
                warp: 'false',
              },
            },
            b_proc_def: {
              opcode: 'procedures_definition',
              next: 'b_proc_body',
              parent: null,
              inputs: {
                custom_block: [1, 'b_proc_proto'],
              },
              fields: {},
              shadow: false,
              topLevel: true,
              x: 420,
              y: 100,
            },
          },
        },
      ],
    };

    const ir = interpretSpikeProjectJson({
      projectJson,
      outerManifest: {
        name: 'Projeto Teste IR',
        version: 38,
        hardware: 'flipper',
        lastConnectedHub: 'flipper',
      },
      sourcePath: 'scratch.sb3/project.json',
    });

    assert.equal(ir.interpreted, true);
    assert.equal(ir.counts.targets, 2);
    assert.equal(ir.counts.programsOrStacks, 3);
    assert.equal(ir.counts.variables, 2);
    assert.equal(ir.counts.lists, 1);
    assert.equal(ir.counts.broadcasts, 1);
    assert.equal(ir.counts.procedures, 1);
    assert.equal(ir.counts.procedureCalls, 1);

    // Check execution order of main stack (must start at b_main_hat -> b_broadcast -> b_set_var -> b_call_proc -> b_repeat -> b_stop)
    const mainStack = ir.stacks.find((s) => s.entryBlockId === 'b_main_hat');
    assert.ok(mainStack);
    assert.deepEqual(
      mainStack.steps.map((s) => s.blockId),
      ['b_main_hat', 'b_broadcast', 'b_set_var', 'b_call_proc', 'b_repeat', 'b_stop']
    );

    // Verify nested repeat inputs (CONDITION -> b_gt -> b_yaw, SUBSTACK -> b_inner_move)
    const repeatStep = mainStack.steps.find((s) => s.blockId === 'b_repeat');
    assert.equal(
      repeatStep.inputs.CONDITION.connectedChain[0].blockId,
      'b_gt'
    );
    assert.equal(
      repeatStep.inputs.CONDITION.connectedChain[0].inputs.OPERAND1
        .connectedChain[0].blockId,
      'b_yaw'
    );
    assert.equal(
      repeatStep.inputs.SUBSTACK.connectedChain[0].blockId,
      'b_inner_move'
    );

    // Verify shadow vs regular block distinction
    const shadowBlock = ir.blocks.find((b) => b.id === 'b_shadow_num');
    assert.equal(shadowBlock.shadow, true);
    const regularBlock = ir.blocks.find((b) => b.id === 'b_stop');
    assert.equal(regularBlock.shadow, false);

    // Verify procedure definition and linked call
    const proc = ir.procedures[0];
    assert.equal(proc.proccode, 'Andar reto %s');
    assert.equal(proc.arguments[0].name, 'Velocidade');
    assert.equal(proc.arguments[0].defaultValue, '50');
    assert.equal(proc.calls.length, 1);
    assert.equal(proc.calls[0].callBlockId, 'b_call_proc');
    assert.equal(proc.argumentReporters[0].argumentName, 'Velocidade');

    // Verify broadcast linking
    assert.equal(ir.broadcasts[0].senders.length, 1);
    assert.equal(ir.broadcasts[0].receivers.length, 1);

    // Verify hardware extensions are marked unverified / partially_understood (never falsely verified!)
    const flipperExt = ir.extensions.find((e) => e.name === 'flippermove');
    assert.ok(flipperExt);
    assert.equal(flipperExt.sourceAvailable, false);
    assert.equal(flipperExt.hardwareBehaviorVerified, false);

    const moveBlock = ir.blocks.find((b) => b.id === 'b_inner_move');
    assert.equal(moveBlock.supportStatus, 'partially_understood');
    assert.equal(moveBlock.behaviorVerified, false);
    assert.equal(moveBlock.readyForPythonTranslation, false);
  });

  it('preserva opcodes desconhecidos, detecta referências ausentes e trata JSON malformado sem travar', () => {
    const edgeCaseProject = {
      extensions: [],
      targets: [
        {
          isStage: false,
          name: 'Outro Projeto Genérico',
          blocks: {
            b1: {
              opcode: 'extensao_customizada_nova',
              next: 'b_inexistente',
              parent: null,
              inputs: {
                ENTRADA: [2, 'bloco_faltando'],
              },
              fields: { MODO: ['rapido', null] },
              shadow: false,
              topLevel: true,
            },
          },
        },
      ],
    };

    const ir = interpretSpikeProjectJson({ projectJson: edgeCaseProject });
    assert.equal(ir.interpreted, true);
    assert.equal(ir.unresolvedBlocks.length, 1);
    assert.equal(ir.unresolvedBlocks[0].supportStatus, 'unsupported');
    assert.equal(ir.unresolvedBlocks[0].opcode, 'extensao_customizada_nova');
    assert.ok(ir.missingReferences.length >= 2);

    const malformed = interpretSpikeProjectJson({ projectJson: 'nao-e-objeto' });
    assert.equal(malformed.interpreted, false);
    assert.ok(malformed.warnings.length > 0);
  });

  it('importa pacote .llsp3 com scratch.sb3 aninhado de ponta a ponta via API e retorna IR completo', async () => {
    const innerProjectJson = {
      extensions: ['flippermoremotor'],
      meta: { semver: '3.0.0' },
      targets: [
        {
          isStage: false,
          name: 'Robô Arena',
          variables: { v1: ['distancia', 0] },
          blocks: {
            b1: {
              opcode: 'event_whenflagclicked',
              next: 'b2',
              parent: null,
              inputs: {},
              fields: {},
              shadow: false,
              topLevel: true,
            },
            b2: {
              opcode: 'flippermoremotor_motorSetDegreeCounted',
              next: null,
              parent: 'b1',
              inputs: {},
              fields: { PORT: ['B', null] },
              shadow: false,
              topLevel: false,
            },
          },
        },
      ],
    };

    const innerSb3 = buildZipBuffer([
      { name: 'project.json', data: JSON.stringify(innerProjectJson) },
      { name: 'icon.svg', data: '<svg></svg>' },
    ]);

    const outerLlsp3 = buildZipBuffer([
      {
        name: 'manifest.json',
        data: JSON.stringify({
          name: 'Missão Teste Aninhado',
          version: 38,
          hardware: 'flipper',
        }),
      },
      { name: 'scratch.sb3', data: innerSb3 },
      { name: 'monitors.json', data: '[]' },
    ]);

    const fd = new FormData();
    fd.append('file', new Blob([outerLlsp3]), 'missao_teste.llsp3');
    const postRes = await fetch(`${baseUrl}/api/projects/import`, {
      method: 'POST',
      body: fd,
    });
    assert.equal(postRes.status, 201);
    const postJson = await postRes.json();
    createdIds.push(postJson.project.id);

    assert.equal(postJson.project.metadata.projectName, 'Missão Teste Aninhado');
    assert.equal(postJson.project.analysisSummary.hasInterpretation, true);
    assert.equal(postJson.project.analysisSummary.blockCount, 2);
    assert.equal(postJson.project.analysisSummary.programCount, 1);
    assert.ok(
      postJson.project.analysisSummary.internalEntries.some(
        (e) => e.path === 'scratch.sb3/project.json'
      )
    );

    const detailRes = await fetch(
      `${baseUrl}/api/projects/${postJson.project.id}`
    );
    assert.equal(detailRes.status, 200);
    const detailJson = await detailRes.json();
    assert.equal(detailJson.project.interpretation.interpreted, true);
    assert.equal(
      detailJson.project.interpretation.projectMetadata.hardwareType,
      'flipper'
    );
    assert.equal(
      detailJson.project.interpretation.extensions[0].name,
      'flippermoremotor'
    );

    // Verify invalid / nonexistent project ID errors
    const notFoundRes = await fetch(
      `${baseUrl}/api/projects/00000000-0000-0000-0000-000000000000`
    );
    assert.equal(notFoundRes.status, 404);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundJson.code, 'PROJECT_NOT_FOUND');

    const invalidIdRes = await fetch(`${baseUrl}/api/projects/id-invalido`);
    assert.equal(invalidIdRes.status, 400);
    const invalidIdJson = await invalidIdRes.json();
    assert.equal(invalidIdJson.code, 'INVALID_PROJECT_ID');
  });

  it('mantém consistência entre analysisSummary e IR quando o projeto possui 0 pilhas de execução', async () => {
    const emptyWorkspaceProject = {
      extensions: [],
      meta: { semver: '3.0.0' },
      targets: [{ isStage: true, name: 'Stage', blocks: {} }],
    };

    const llsp3 = buildZipBuffer([
      {
        name: 'manifest.json',
        data: JSON.stringify({ name: 'Projeto Vazio', version: 38 }),
      },
      {
        name: 'scratch.sb3',
        data: buildZipBuffer([
          { name: 'project.json', data: JSON.stringify(emptyWorkspaceProject) },
        ]),
      },
    ]);

    const fd = new FormData();
    fd.append('file', new Blob([llsp3]), 'vazio_valido.llsp3');
    const postRes = await fetch(`${baseUrl}/api/projects/import`, {
      method: 'POST',
      body: fd,
    });
    assert.equal(postRes.status, 201);
    const postJson = await postRes.json();
    createdIds.push(postJson.project.id);

    assert.equal(postJson.project.analysisSummary.programCount, 0);
    assert.equal(postJson.project.analysisSummary.blockCount, 0);
    assert.equal(postJson.project.interpretation.counts.programsOrStacks, 0);
    assert.equal(postJson.project.interpretation.counts.totalBlocks, 0);
  });
});
