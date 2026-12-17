import {
  buildBlockRegistry,
  classifyBlockOpcode,
} from './blockRegistry.js';
import { analyzeProjectExtensions } from './extensionAnalyzer.js';

function safeJsonParseArray(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function normalizeFields(rawFields) {
  const normalized = {};
  if (!rawFields || typeof rawFields !== 'object') return normalized;

  for (const [fieldName, fieldVal] of Object.entries(rawFields)) {
    if (Array.isArray(fieldVal)) {
      normalized[fieldName] = {
        value: fieldVal[0] ?? null,
        id: fieldVal[1] ?? null,
      };
    } else if (fieldVal && typeof fieldVal === 'object') {
      normalized[fieldName] = {
        value: fieldVal.value ?? null,
        id: fieldVal.id ?? null,
      };
    } else {
      normalized[fieldName] = {
        value: fieldVal ?? null,
        id: null,
      };
    }
  }

  return normalized;
}

function extractInlinePrimitive(val) {
  if (!Array.isArray(val)) return null;
  const typeCode = val[0];
  return {
    typeCode,
    value: val[1] ?? null,
    id: val[2] ?? null,
  };
}

/**
 * Normalizes Scratch/SPIKE input tuples:
 * - [1, blockIdOrInline] -> same/shadow only (1)
 * - [2, blockIdOrInline] -> block without shadow (2)
 * - [3, blockIdOrInline, shadowIdOrInline] -> block overriding shadow (3)
 */
function normalizeInputs(rawInputs) {
  const normalized = {};
  if (!rawInputs || typeof rawInputs !== 'object') return normalized;

  for (const [inputName, tuple] of Object.entries(rawInputs)) {
    if (!Array.isArray(tuple)) {
      normalized[inputName] = {
        shadowStatus: null,
        blockId: null,
        shadowBlockId: null,
        inlineValue: null,
        raw: tuple ?? null,
      };
      continue;
    }

    const shadowStatus = tuple[0] ?? null;
    const primary = tuple[1] ?? null;
    const secondary = tuple[2] ?? null;

    let blockId = null;
    let shadowBlockId = null;
    let inlineValue = null;

    if (typeof primary === 'string') {
      blockId = primary;
    } else if (Array.isArray(primary)) {
      inlineValue = extractInlinePrimitive(primary);
    }

    if (typeof secondary === 'string') {
      shadowBlockId = secondary;
    } else if (Array.isArray(secondary) && !inlineValue) {
      inlineValue = extractInlinePrimitive(secondary);
    }

    normalized[inputName] = {
      shadowStatus,
      blockId,
      shadowBlockId,
      inlineValue,
    };
  }

  return normalized;
}

function normalizeMutation(rawMutation) {
  if (!rawMutation || typeof rawMutation !== 'object') return null;

  const argumentIds = safeJsonParseArray(rawMutation.argumentids, []);
  const argumentNames = safeJsonParseArray(rawMutation.argumentnames, []);
  const argumentDefaults = safeJsonParseArray(rawMutation.argumentdefaults, []);

  return {
    tagName: rawMutation.tagName || 'mutation',
    proccode: typeof rawMutation.proccode === 'string' ? rawMutation.proccode : null,
    argumentIds,
    argumentNames,
    argumentDefaults,
    warp:
      rawMutation.warp === true ||
      rawMutation.warp === 'true'
        ? true
        : rawMutation.warp === false || rawMutation.warp === 'false'
          ? false
          : null,
    raw: { ...rawMutation },
  };
}

function formatProcedureDisplayName(proccode) {
  if (typeof proccode !== 'string' || proccode.trim() === '') {
    return 'Procedimento sem nome';
  }
  return proccode.replace(/%[sbn]/g, '(_)').replace(/\s+/g, ' ').trim();
}

/**
 * Walks an execution node tree starting at `startBlockId`, following `next`
 * pointers sequentially and descending into connected `inputs` recursively.
 * Never depends on JSON object key order and guards against cyclic references.
 */
function buildExecutionChain(
  startBlockId,
  blocksById,
  missingReferences,
  targetId,
  seenInChain = new Set()
) {
  const sequence = [];
  let currentId = startBlockId;

  while (currentId) {
    if (seenInChain.has(currentId)) {
      missingReferences.push({
        targetId,
        sourceBlockId: currentId,
        referenceType: 'cycle_detected',
        missingId: currentId,
        message: `Referência circular detectada no bloco "${currentId}".`,
      });
      break;
    }

    const block = blocksById.get(currentId);
    if (!block) {
      missingReferences.push({
        targetId,
        sourceBlockId: sequence[sequence.length - 1]?.blockId || null,
        referenceType: 'missing_next_or_entry_block',
        missingId: currentId,
        message: `Bloco referenciado "${currentId}" não encontrado no alvo.`,
      });
      break;
    }

    seenInChain.add(currentId);

    const nestedInputs = {};
    for (const [inputName, inputInfo] of Object.entries(block.inputs || {})) {
      const inputEntry = {
        shadowStatus: inputInfo.shadowStatus,
        inlineValue: inputInfo.inlineValue,
        connectedChain: [],
        shadowBlock: null,
      };

      if (inputInfo.blockId) {
        if (!blocksById.has(inputInfo.blockId)) {
          missingReferences.push({
            targetId,
            sourceBlockId: block.id,
            referenceType: `input:${inputName}`,
            missingId: inputInfo.blockId,
            message: `Bloco de entrada "${inputInfo.blockId}" (entrada "${inputName}") ausente no alvo.`,
          });
        } else {
          inputEntry.connectedChain = buildExecutionChain(
            inputInfo.blockId,
            blocksById,
            missingReferences,
            targetId,
            new Set(seenInChain)
          );
        }
      }

      if (inputInfo.shadowBlockId && inputInfo.shadowBlockId !== inputInfo.blockId) {
        const shadowRef = blocksById.get(inputInfo.shadowBlockId);
        if (!shadowRef) {
          missingReferences.push({
            targetId,
            sourceBlockId: block.id,
            referenceType: `shadow:${inputName}`,
            missingId: inputInfo.shadowBlockId,
            message: `Bloco sombra "${inputInfo.shadowBlockId}" (entrada "${inputName}") ausente no alvo.`,
          });
        } else {
          inputEntry.shadowBlock = {
            blockId: shadowRef.id,
            opcode: shadowRef.opcode,
            fields: shadowRef.fields,
          };
        }
      }

      nestedInputs[inputName] = inputEntry;
    }

    sequence.push({
      blockId: block.id,
      opcode: block.opcode,
      category: block.category,
      supportStatus: block.supportStatus,
      shadow: block.shadow,
      fields: block.fields,
      mutation: block.mutation,
      inputs: nestedInputs,
      nextBlockId: block.next,
    });

    if (block.next && !blocksById.has(block.next)) {
      missingReferences.push({
        targetId,
        sourceBlockId: block.id,
        referenceType: 'next',
        missingId: block.next,
        message: `Próximo bloco "${block.next}" referenciado por "${block.id}" não existe no alvo.`,
      });
      break;
    }

    currentId = block.next;
  }

  return sequence;
}

function collectOrderedBlockIds(chain, out = []) {
  for (const node of chain) {
    out.push(node.blockId);
    for (const inputVal of Object.values(node.inputs || {})) {
      if (inputVal.connectedChain?.length > 0) {
        collectOrderedBlockIds(inputVal.connectedChain, out);
      }
    }
  }
  return out;
}

function classifyStackKind(entryBlock) {
  if (!entryBlock) return 'standalone_stack';
  if (entryBlock.opcode === 'procedures_definition') {
    return 'procedure_definition';
  }
  if (
    entryBlock.opcode?.startsWith('event_') ||
    entryBlock.opcode?.includes('events_') ||
    entryBlock.opcode?.includes('when')
  ) {
    return 'event_hat';
  }
  return 'standalone_stack';
}

/**
 * Interprets a parsed SPIKE App 3 / Scratch project.json document into
 * a normalized Intermediate Representation (IR).
 */
export function interpretSpikeProjectJson({
  projectJson,
  outerManifest = null,
  monitors = null,
  sourcePath = 'project.json',
}) {
  const warnings = [];
  const missingReferences = [];

  if (!projectJson || typeof projectJson !== 'object' || Array.isArray(projectJson)) {
    return {
      irVersion: '1.0',
      interpreted: false,
      sourcePath,
      warnings: [
        'Estrutura de project.json ausente ou em formato incompatível para interpretação de blocos.',
      ],
    };
  }

  const declaredExtensions = Array.isArray(projectJson.extensions)
    ? projectJson.extensions.filter((item) => typeof item === 'string')
    : [];

  const rawTargets = Array.isArray(projectJson.targets) ? projectJson.targets : [];
  if (rawTargets.length === 0) {
    warnings.push('Nenhum alvo (target) encontrado dentro de project.json.');
  }

  const allNormalizedBlocks = [];
  const normalizedTargets = [];
  const allVariables = [];
  const allLists = [];
  const allBroadcasts = [];
  const allProcedures = [];
  const procedureCalls = [];
  const allStacks = [];

  rawTargets.forEach((rawTarget, targetIndex) => {
    if (!rawTarget || typeof rawTarget !== 'object') {
      warnings.push(`Alvo na posição ${targetIndex} possui estrutura inválida.`);
      return;
    }

    const targetId =
      typeof rawTarget.id === 'string' && rawTarget.id.trim()
        ? rawTarget.id
        : rawTarget.isStage
          ? `stage_${targetIndex}`
          : `target_${targetIndex}`;
    const targetName =
      typeof rawTarget.name === 'string' && rawTarget.name.trim()
        ? rawTarget.name
        : rawTarget.isStage
          ? 'Palco (Stage)'
          : `Alvo ${targetIndex + 1}`;
    const isStage = Boolean(rawTarget.isStage);

    // 1. Extract variables, lists, broadcasts
    const targetVariables = [];
    if (rawTarget.variables && typeof rawTarget.variables === 'object') {
      for (const [varId, varTuple] of Object.entries(rawTarget.variables)) {
        const entry = {
          id: varId,
          name: Array.isArray(varTuple) ? String(varTuple[0] ?? varId) : varId,
          initialValue: Array.isArray(varTuple) ? (varTuple[1] ?? null) : varTuple,
          isCloud: Array.isArray(varTuple) ? Boolean(varTuple[2]) : false,
          targetId,
          targetName,
          scope: isStage ? 'global (stage)' : 'local (target)',
        };
        targetVariables.push(entry);
        allVariables.push(entry);
      }
    }

    const targetLists = [];
    if (rawTarget.lists && typeof rawTarget.lists === 'object') {
      for (const [listId, listTuple] of Object.entries(rawTarget.lists)) {
        const entry = {
          id: listId,
          name: Array.isArray(listTuple) ? String(listTuple[0] ?? listId) : listId,
          initialItems: Array.isArray(listTuple) && Array.isArray(listTuple[1])
            ? listTuple[1]
            : [],
          targetId,
          targetName,
        };
        targetLists.push(entry);
        allLists.push(entry);
      }
    }

    const targetBroadcasts = [];
    if (rawTarget.broadcasts && typeof rawTarget.broadcasts === 'object') {
      for (const [broadcastId, broadcastName] of Object.entries(rawTarget.broadcasts)) {
        const entry = {
          id: broadcastId,
          name: String(broadcastName ?? broadcastId),
          targetId,
          targetName,
          senders: [],
          receivers: [],
        };
        targetBroadcasts.push(entry);
        allBroadcasts.push(entry);
      }
    }

    // 2. Normalize blocks in target (handle object map or array)
    const blocksById = new Map();
    const rawBlocksEntries = Array.isArray(rawTarget.blocks)
      ? rawTarget.blocks.map((b, idx) => [b?.id || `block_${idx}`, b])
      : rawTarget.blocks && typeof rawTarget.blocks === 'object'
        ? Object.entries(rawTarget.blocks)
        : [];

    for (const [blockId, rawBlock] of rawBlocksEntries) {
      // Skip Scratch 3 top-level variable/list primitive arrays (e.g. [12, "varName", "varId"])
      if (Array.isArray(rawBlock)) {
        continue;
      }

      if (!rawBlock || typeof rawBlock !== 'object') {
        warnings.push(
          `Registro de bloco inválido "${blockId}" ignorado no alvo "${targetName}".`
        );
        continue;
      }

      const classification = classifyBlockOpcode(
        rawBlock.opcode,
        declaredExtensions
      );

      const normalizedBlock = {
        id: String(rawBlock.id || blockId),
        targetId,
        targetName,
        opcode: classification.opcode,
        namespace: classification.namespace,
        category: classification.category,
        supportStatus: classification.supportStatus,
        structureUnderstood: classification.structureUnderstood,
        behaviorVerified: classification.behaviorVerified,
        readyForPythonTranslation: classification.readyForPythonTranslation,
        topLevel: Boolean(rawBlock.topLevel),
        shadow: Boolean(rawBlock.shadow),
        parent: typeof rawBlock.parent === 'string' ? rawBlock.parent : null,
        next: typeof rawBlock.next === 'string' ? rawBlock.next : null,
        x: typeof rawBlock.x === 'number' ? rawBlock.x : null,
        y: typeof rawBlock.y === 'number' ? rawBlock.y : null,
        fields: normalizeFields(rawBlock.fields),
        inputs: normalizeInputs(rawBlock.inputs),
        mutation: normalizeMutation(rawBlock.mutation),
      };

      blocksById.set(normalizedBlock.id, normalizedBlock);
      allNormalizedBlocks.push(normalizedBlock);
    }

    // Validate parent links across target blocks
    for (const block of blocksById.values()) {
      if (block.parent && !blocksById.has(block.parent)) {
        missingReferences.push({
          targetId,
          sourceBlockId: block.id,
          referenceType: 'parent',
          missingId: block.parent,
          message: `Bloco pai "${block.parent}" referenciado por "${block.id}" não encontrado.`,
        });
      }
    }

    // Link broadcast senders/receivers
    for (const block of blocksById.values()) {
      if (
        block.opcode === 'event_broadcast' ||
        block.opcode === 'event_broadcastandwait'
      ) {
        const inputVal = block.inputs?.BROADCAST_INPUT;
        const inlineName = inputVal?.inlineValue?.value;
        const broadcastId = inputVal?.inlineValue?.id;
        const match = allBroadcasts.find(
          (b) =>
            (broadcastId && b.id === broadcastId) ||
            (inlineName && b.name === inlineName)
        );
        if (match) match.senders.push({ blockId: block.id, targetId });
      } else if (block.opcode === 'event_whenbroadcastreceived') {
        const fieldOpt = block.fields?.BROADCAST_OPTION;
        const match = allBroadcasts.find(
          (b) =>
            (fieldOpt?.id && b.id === fieldOpt.id) ||
            (fieldOpt?.value && b.name === fieldOpt.value)
        );
        if (match) match.receivers.push({ blockId: block.id, targetId });
      }
    }

    // 3. Reconstruct top-level stacks (explicit topLevel or parent===null && !shadow)
    const explicitTopLevel = Array.from(blocksById.values()).filter(
      (b) => b.topLevel
    );
    const rootBlocks =
      explicitTopLevel.length > 0
        ? explicitTopLevel
        : Array.from(blocksById.values()).filter(
            (b) => !b.parent && !b.shadow
          );

    const targetStacks = [];
    for (const root of rootBlocks) {
      const chain = buildExecutionChain(
        root.id,
        blocksById,
        missingReferences,
        targetId
      );
      const orderedBlockIds = collectOrderedBlockIds(chain);
      const stack = {
        id: `${targetId}::${root.id}`,
        targetId,
        targetName,
        entryBlockId: root.id,
        entryOpcode: root.opcode,
        entryCategory: root.category,
        kind: classifyStackKind(root),
        x: root.x,
        y: root.y,
        blockCount: orderedBlockIds.length,
        orderedBlockIds,
        steps: chain,
      };
      targetStacks.push(stack);
      allStacks.push(stack);
    }

    // 4. Extract custom procedures & calls
    for (const block of blocksById.values()) {
      if (block.opcode === 'procedures_definition') {
        const protoId = block.inputs?.custom_block?.blockId || null;
        const protoBlock = protoId ? blocksById.get(protoId) : null;

        if (protoId && !protoBlock) {
          missingReferences.push({
            targetId,
            sourceBlockId: block.id,
            referenceType: 'custom_block',
            missingId: protoId,
            message: `Protótipo "${protoId}" do procedimento "${block.id}" não encontrado.`,
          });
        }

        const mutation = protoBlock?.mutation || null;
        const proccode = mutation?.proccode || null;
        const argIds = mutation?.argumentIds || [];
        const argNames = mutation?.argumentNames || [];
        const argDefaults = mutation?.argumentDefaults || [];

        const args = argIds.map((argId, idx) => ({
          id: argId,
          name: argNames[idx] ?? argId,
          defaultValue: argDefaults[idx] ?? null,
        }));

        const stackForDef = targetStacks.find(
          (s) => s.entryBlockId === block.id
        );
        const bodyBlockIds = (stackForDef?.orderedBlockIds || []).filter(
          (bid) => bid !== block.id && bid !== protoId
        );

        const argumentReporters = bodyBlockIds
          .map((bid) => blocksById.get(bid))
          .filter(
            (b) =>
              b &&
              (b.opcode === 'argument_reporter_string_number' ||
                b.opcode === 'argument_reporter_boolean')
          )
          .map((b) => ({
            blockId: b.id,
            opcode: b.opcode,
            argumentName: b.fields?.VALUE?.value ?? null,
          }));

        allProcedures.push({
          definitionBlockId: block.id,
          prototypeBlockId: protoId,
          targetId,
          targetName,
          proccode,
          displayName: formatProcedureDisplayName(proccode),
          warp: mutation?.warp ?? null,
          arguments: args,
          bodyBlockCount: bodyBlockIds.length,
          bodyBlockIds,
          argumentReporters,
          calls: [],
        });
      } else if (block.opcode === 'procedures_call') {
        const mutation = block.mutation;
        const proccode = mutation?.proccode || null;
        const argIds = mutation?.argumentIds || [];
        const passedInputs = argIds.map((argId) => ({
          argumentId: argId,
          input: block.inputs?.[argId] || null,
        }));

        procedureCalls.push({
          callBlockId: block.id,
          targetId,
          targetName,
          proccode,
          displayName: formatProcedureDisplayName(proccode),
          passedInputs,
        });
      }
    }

    normalizedTargets.push({
      id: targetId,
      name: targetName,
      isStage,
      blockCount: blocksById.size,
      regularBlockCount: Array.from(blocksById.values()).filter((b) => !b.shadow)
        .length,
      shadowBlockCount: Array.from(blocksById.values()).filter((b) => b.shadow)
        .length,
      stackCount: targetStacks.length,
      variableCount: targetVariables.length,
      listCount: targetLists.length,
      broadcastCount: targetBroadcasts.length,
      costumeCount: Array.isArray(rawTarget.costumes) ? rawTarget.costumes.length : 0,
      soundCount: Array.isArray(rawTarget.sounds) ? rawTarget.sounds.length : 0,
    });
  });

  // Link procedure calls back to definitions
  const unresolvedProcedureCalls = [];
  for (const call of procedureCalls) {
    const matchingDef = allProcedures.find(
      (proc) =>
        proc.proccode &&
        call.proccode &&
        proc.proccode === call.proccode &&
        proc.targetId === call.targetId
    ) ||
      allProcedures.find(
        (proc) => proc.proccode && call.proccode && proc.proccode === call.proccode
      );

    if (matchingDef) {
      matchingDef.calls.push({
        callBlockId: call.callBlockId,
        targetId: call.targetId,
        targetName: call.targetName,
        passedInputs: call.passedInputs,
      });
    } else {
      unresolvedProcedureCalls.push(call);
    }
  }

  const blockRegistry = buildBlockRegistry(allNormalizedBlocks, declaredExtensions);
  const extensions = analyzeProjectExtensions({
    declaredExtensions,
    normalizedBlocks: allNormalizedBlocks,
  });

  const unresolvedBlocks = allNormalizedBlocks
    .filter((b) => b.supportStatus !== 'recognized')
    .map((b) => ({
      id: b.id,
      opcode: b.opcode,
      category: b.category,
      supportStatus: b.supportStatus,
      targetId: b.targetId,
      targetName: b.targetName,
      shadow: b.shadow,
      fields: b.fields,
      inputs: b.inputs,
    }));

  return {
    irVersion: '1.0',
    interpreted: true,
    sourcePath,
    projectMetadata: {
      projectName: outerManifest?.name || outerManifest?.projectName || null,
      version: outerManifest?.version ?? null,
      hardwareType: outerManifest?.hardware ?? null,
      lastConnectedHubType:
        outerManifest?.lastConnectedHub ??
        outerManifest?.lastConnectedHubType ??
        null,
      scratchMeta: projectJson.meta || null,
      monitorCount: Array.isArray(monitors)
        ? monitors.length
        : Array.isArray(projectJson.monitors)
          ? projectJson.monitors.length
          : 0,
    },
    counts: {
      targets: normalizedTargets.length,
      programsOrStacks: allStacks.length,
      totalBlocks: allNormalizedBlocks.length,
      regularBlocks: allNormalizedBlocks.filter((b) => !b.shadow).length,
      shadowBlocks: allNormalizedBlocks.filter((b) => b.shadow).length,
      variables: allVariables.length,
      lists: allLists.length,
      broadcasts: allBroadcasts.length,
      procedures: allProcedures.length,
      procedureCalls: procedureCalls.length,
      extensions: extensions.length,
      missingReferences: missingReferences.length,
    },
    targets: normalizedTargets,
    stacks: allStacks,
    blocks: allNormalizedBlocks,
    blockRegistry,
    extensions,
    variables: allVariables,
    lists: allLists,
    broadcasts: allBroadcasts,
    procedures: allProcedures,
    unresolvedProcedureCalls,
    unresolvedBlocks,
    missingReferences,
    warnings,
  };
}
