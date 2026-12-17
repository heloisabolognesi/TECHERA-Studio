import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { createAppServer } from '../server/index.js';
import { SECURITY_LIMITS } from '../server/config.js';
import { inspectZipArchive } from '../server/services/zipInspector.js';

/**
 * Minimal deterministic ZIP builder for test fixtures.
 */
function buildZipBuffer(entries, { compress = true, spoofUncompressedSize = null } = {}) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawData = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data, 'utf8');
    const crc = zlib.crc32(rawData) >>> 0;
    const method = compress ? 8 : 0;
    const payload = compress ? zlib.deflateRawSync(rawData) : rawData;
    const declaredUncompressed =
      spoofUncompressedSize !== null ? spoofUncompressedSize : rawData.length;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(declaredUncompressed, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(declaredUncompressed, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

describe('Tech Era Studio — Importação e Análise Segura (.llsp3)', () => {
  let server;
  let baseUrl;
  const createdProjectIds = [];

  before(async () => {
    server = createAppServer();
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    // Clean up any test projects persisted during suite execution
    for (const id of createdProjectIds) {
      await fetch(`${baseUrl}/api/projects/${id}`, { method: 'DELETE' }).catch(
        () => {}
      );
    }
    await new Promise((resolve) => server.close(resolve));
  });

  async function uploadBuffer(fileName, buffer) {
    const fd = new FormData();
    fd.append('file', new Blob([buffer]), fileName);
    const response = await fetch(`${baseUrl}/api/projects/import`, {
      method: 'POST',
      body: fd,
    });
    const payload = await response.json();
    return { status: response.status, payload };
  }

  it('importa, analisa e persiste um pacote .llsp3 estruturalmente válido (fixture de teste)', async () => {
    const zipBuffer = buildZipBuffer([
      {
        name: 'manifest.json',
        data: JSON.stringify({
          projectName: 'Seguidor de Linha Tech Era',
          version: '3.4.0',
        }),
      },
      {
        name: 'workspace/program.json',
        data: JSON.stringify({
          programs: [
            { id: 'p1', blocks: { b1: {}, b2: {}, b3: {} } },
            { id: 'p2', blocks: { b4: {}, b5: {} } },
          ],
        }),
      },
      {
        name: 'assets/icon.svg',
        data: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      },
    ]);

    const { status, payload } = await uploadBuffer(
      'seguidor_linha.llsp3',
      zipBuffer
    );

    assert.equal(status, 201);
    assert.ok(payload.project.id);
    createdProjectIds.push(payload.project.id);

    assert.equal(payload.project.originalFileName, 'seguidor_linha.llsp3');
    assert.equal(
      payload.project.metadata.projectName,
      'Seguidor de Linha Tech Era'
    );
    assert.equal(payload.project.analysisStatus, 'complete');
    assert.equal(payload.project.analysisSummary.programCount, 2);
    assert.equal(payload.project.analysisSummary.blockCount, 5);
    assert.equal(payload.project.analysisSummary.internalEntries.length, 3);

    // Ensure internal OS paths are never leaked
    const serialized = JSON.stringify(payload);
    assert.equal(serialized.includes('C:\\'), false);
    assert.equal(serialized.includes('server/data'), false);

    // Verify persistence via GET /api/projects/:id
    const getRes = await fetch(
      `${baseUrl}/api/projects/${payload.project.id}`
    );
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.project.id, payload.project.id);
  });

  it('rejeita arquivo com extensão não suportada (.txt / .zip)', async () => {
    const { status, payload } = await uploadBuffer(
      'programa.txt',
      Buffer.from('print("ola")')
    );
    assert.equal(status, 400);
    assert.equal(payload.code, 'UNSUPPORTED_EXTENSION');
  });

  it('rejeita arquivos inválidos renomeados para .llsp3 (texto, PNG, EXE e ZIP sem projeto)', async () => {
    const textAttempt = await uploadBuffer(
      'falso_texto.llsp3',
      Buffer.from('apenas texto comum renomeado')
    );
    assert.equal(textAttempt.status, 400);
    assert.equal(textAttempt.payload.code, 'UNRECOGNIZED_FORMAT');

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const pngAttempt = await uploadBuffer('imagem.llsp3', pngHeader);
    assert.equal(pngAttempt.status, 400);
    assert.equal(pngAttempt.payload.code, 'DISALLOWED_SIGNATURE');

    const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const exeAttempt = await uploadBuffer('programa.llsp3', exeHeader);
    assert.equal(exeAttempt.status, 400);
    assert.equal(exeAttempt.payload.code, 'DISALLOWED_SIGNATURE');

    const unrelatedZip = buildZipBuffer([
      { name: 'leia-me.txt', data: 'arquivo sem dados de projeto' },
    ]);
    const unrelatedAttempt = await uploadBuffer('zip_aleatorio.llsp3', unrelatedZip);
    assert.equal(unrelatedAttempt.status, 400);
    assert.equal(unrelatedAttempt.payload.code, 'UNRECOGNIZED_PROJECT_STRUCTURE');
  });

  it('rejeita arquivo acima do limite máximo de tamanho (10 MB)', async () => {
    const oversized = Buffer.alloc(SECURITY_LIMITS.maxFileSizeBytes + 1024, 0x41);
    const { status, payload } = await uploadBuffer('gigante.llsp3', oversized);
    assert.equal(status, 413);
    assert.equal(payload.code, 'FILE_TOO_LARGE');
  });

  it('rejeita arquivo .llsp3 corrompido (cabeçalho truncado e falha de CRC)', async () => {
    const truncatedZip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0xff]);
    const truncatedRes = await uploadBuffer('corrompido.llsp3', truncatedZip);
    assert.equal(truncatedRes.status, 400);
    assert.equal(truncatedRes.payload.code, 'CORRUPTED_ZIP');

    // Corrupt a byte inside the compressed payload of an otherwise valid ZIP
    const validZip = buildZipBuffer([
      { name: 'project.json', data: '{"projectName":"Teste"}' },
    ]);
    const tamperedZip = Buffer.from(validZip);
    tamperedZip[45] ^= 0xff;
    const tamperedRes = await uploadBuffer('crc_invalido.llsp3', tamperedZip);
    assert.equal(tamperedRes.status, 400);
  });

  it('trata projeto com arquivos internos ausentes ou estrutura inesperada sem inventar dados', async () => {
    const partialZip = buildZipBuffer([
      {
        name: 'info_desconhecida.json',
        data: JSON.stringify({
          customField: 'estrutura diferente da esperada',
        }),
      },
    ]);

    const { status, payload } = await uploadBuffer(
      'estrutura_inesperada.llsp3',
      partialZip
    );

    assert.equal(status, 201);
    createdProjectIds.push(payload.project.id);

    assert.equal(payload.project.analysisStatus, 'partial');
    assert.equal(payload.project.metadata.projectName, null);
    assert.equal(payload.project.analysisSummary.programCount, null);
    assert.equal(payload.project.analysisSummary.blockCount, null);
    assert.ok(payload.project.analysisSummary.notes.length > 0);
  });

  it('bloqueia tentativa de path traversal e proteção contra ZIP bomb', async () => {
    const traversalZip = buildZipBuffer([
      { name: '../../etc/evil.json', data: '{"projectName":"Malicioso"}' },
    ]);
    const traversalRes = await uploadBuffer('traversal.llsp3', traversalZip);
    assert.equal(traversalRes.status, 400);
    assert.equal(traversalRes.payload.code, 'PATH_TRAVERSAL_BLOCKED');

    // Highly compressible payload triggering compression ratio ZIP bomb guard
    const repetitiveData = Buffer.alloc(400 * 1024, 0x41);
    const bombZip = buildZipBuffer([
      { name: 'bomb.json', data: repetitiveData },
    ]);
    const bombRes = await uploadBuffer('bomba.llsp3', bombZip);
    assert.equal(bombRes.status, 400);
    assert.ok(bombRes.payload.code.startsWith('ZIP_BOMB_'));

    // Also verify spoofed uncompressed size header triggers real decompression cap
    const spoofedZip = buildZipBuffer(
      [{ name: 'spoof.json', data: Buffer.alloc(5000, 0x42) }],
      { compress: true, spoofUncompressedSize: 100 }
    );
    assert.throws(
      () => inspectZipArchive(spoofedZip),
      (err) => err.code === 'CRC_MISMATCH' || err.code.startsWith('ZIP_BOMB_')
    );
  });
});
