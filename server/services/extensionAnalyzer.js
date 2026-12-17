import { getOpcodeNamespace } from './blockRegistry.js';

const STANDARD_NAMESPACES = new Set([
  'control',
  'operator',
  'data',
  'procedures',
  'argument',
  'event',
  'sensing',
  'motion',
  'looks',
  'sound',
  'math',
  'text',
  'colour',
]);

/**
 * Dynamically inspects declared and observed extensions across the project.
 * Never invents extension source definitions, ports, units, or runtime behavior.
 */
export function analyzeProjectExtensions({
  declaredExtensions = [],
  normalizedBlocks = [],
  availableExtensionDefinitions = {},
}) {
  const extensionMap = new Map();

  const ensureExtension = (name, declared) => {
    if (!extensionMap.has(name)) {
      const externalDef = availableExtensionDefinitions[name] || null;
      extensionMap.set(name, {
        name,
        declaredInProject: declared,
        observedInBlocks: false,
        blockCount: 0,
        opcodes: new Set(),
        inputNames: new Set(),
        fieldNames: new Set(),
        menuValuesSample: new Set(),
        mutationKeys: new Set(),
        sourceAvailable: Boolean(externalDef),
        hardwareBehaviorVerified: Boolean(externalDef?.verified),
        missingDetails: externalDef
          ? []
          : [
              'Definição/código-fonte da extensão indisponível localmente',
              'Comportamento de hardware, portas, unidades e comandos não verificados',
            ],
      });
    } else if (declared) {
      extensionMap.get(name).declaredInProject = true;
    }
    return extensionMap.get(name);
  };

  for (const extName of declaredExtensions) {
    if (typeof extName === 'string' && extName.trim()) {
      ensureExtension(extName.trim(), true);
    }
  }

  for (const block of normalizedBlocks) {
    const ns = getOpcodeNamespace(block.opcode);
    if (!ns) continue;

    const isDeclared = extensionMap.has(ns);
    const isStandard = STANDARD_NAMESPACES.has(ns);

    // Track declared extensions AND non-standard namespaces found in blocks
    if (!isDeclared && isStandard) continue;

    const ext = ensureExtension(ns, isDeclared);
    ext.observedInBlocks = true;
    ext.blockCount += 1;
    ext.opcodes.add(block.opcode);

    for (const inputName of Object.keys(block.inputs || {})) {
      ext.inputNames.add(inputName);
    }
    for (const [fieldName, fieldData] of Object.entries(block.fields || {})) {
      ext.fieldNames.add(fieldName);
      if (
        fieldData &&
        fieldData.value !== undefined &&
        fieldData.value !== null &&
        String(fieldData.value).trim() !== '' &&
        ext.menuValuesSample.size < 20
      ) {
        ext.menuValuesSample.add(`${fieldName}: ${String(fieldData.value)}`);
      }
    }
    if (block.mutation && typeof block.mutation === 'object') {
      for (const mKey of Object.keys(block.mutation)) {
        ext.mutationKeys.add(mKey);
      }
    }
  }

  return Array.from(extensionMap.values()).map((ext) => ({
    name: ext.name,
    declaredInProject: ext.declaredInProject,
    observedInBlocks: ext.observedInBlocks,
    blockCount: ext.blockCount,
    opcodes: Array.from(ext.opcodes).sort(),
    inputNames: Array.from(ext.inputNames).sort(),
    fieldNames: Array.from(ext.fieldNames).sort(),
    menuValuesSample: Array.from(ext.menuValuesSample).sort(),
    mutationKeys: Array.from(ext.mutationKeys).sort(),
    sourceAvailable: ext.sourceAvailable,
    hardwareBehaviorVerified: ext.hardwareBehaviorVerified,
    missingDetails: ext.missingDetails,
  }));
}
