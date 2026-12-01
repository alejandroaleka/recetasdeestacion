import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createAppServer } from '../scripts/dev-server.mjs';
import { createReader } from '@keystatic/core/reader';
import config from '../keystatic.config.mjs';
import { loadRecipesFromDisk } from '../src/lib/recipes.mjs';
import manifest from '../package.json' with { type: 'json' };

const repo = path.resolve(import.meta.dirname, '..');
const script = 'scripts/dev-keystatic.mjs';

test('S1: el panel local guarda y reabre un borrador aislado vía la API oficial', { timeout: 90000 }, async t => {
  assert.equal(manifest.scripts['dev:keystatic'], `node ${script}`, 'existe el comando local del editor');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'recetario-keystatic-'));
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'close');
      child.kill();
      await closed;
    }
    fs.rmSync(root, { recursive: true, force: true });
  });
  for (const file of [script, 'package.json', '.gitignore', 'keystatic.config.mjs', 'src/content/estacionalidad/argentina.json']) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.copyFileSync(path.join(repo, file), path.join(root, file));
  }
  // A real, isolated project root: Vite must not serve files outside the fixture.
  fs.cpSync(path.join(repo, 'node_modules'), path.join(root, 'node_modules'), {
    recursive: true, mode: fs.constants.COPYFILE_FICLONE,
    filter: file => !['.vite', '.vite-temp', '.astro'].includes(path.basename(file))
  });
  const env = { HOME: root, PATH: process.env.PATH, CI: '1', ASTRO_TELEMETRY_DISABLED: '1', KEYSTATIC_PORT: '0' };
  const denied = spawnSync(process.execPath, [script], { cwd: root, env: { ...env, NODE_ENV: 'production' }, encoding: 'utf8', timeout: 5000 });
  assert.equal(denied.status, 1);
  assert.equal(denied.stdout, '');
  assert.equal(denied.stderr, 'Keystatic solo se inicia en desarrollo local.\n');
  child = spawn(process.execPath, [script], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const origin = await new Promise((resolve, reject) => {
    let log = '';
    const add = chunk => {
      log += chunk;
      const match = log.match(/Editor: (http:\/\/127\.0\.0\.1:\d+)\/keystatic/);
      if (match) resolve(match[1]);
    };
    child.stdout.on('data', add);
    child.stderr.on('data', add);
    child.once('error', reject);
    child.once('exit', code => reject(new Error(`El editor terminó (${code}): ${log}`)));
  });
  const panel = await fetch(origin + '/keystatic');
  assert.equal(panel.status, 200);
  const html = await panel.text();
  const component = /<astro-island\b[^>]*component-url="([^"]*keystatic[^"]*)"/.exec(html);
  assert.ok(component, 'Astro monta el componente cliente oficial de Keystatic');
  const client = await fetch(new URL(component[1], origin));
  assert.equal(client.status, 200);
  assert.match(client.headers.get('content-type'), /javascript/);

  const file = 'src/content/recetas/prueba-local.md';
  const data = { titulo: 'Prueba local', estado: 'borrador', ingredientes: [{ texto: 'Sal a gusto' }], fuente: { tipo: 'propia', detalle: 'Ficha aislada' } };
  const markdown = `---\n${JSON.stringify(data, null, 2)}\n---\nNotas de prueba.\n`;
  const headers = { 'no-cors': '1', 'content-type': 'application/json' };
  const saved = await fetch(origin + '/api/keystatic/update', { method: 'POST', headers,
    body: JSON.stringify({ additions: [{ path: file, contents: Buffer.from(markdown).toString('base64url') }], deletions: [] }) });
  assert.equal(saved.status, 200, await saved.text());
  const tree = await fetch(origin + '/api/keystatic/tree', { headers });
  assert.equal(tree.status, 200);
  const entry = (await tree.json()).find(x => x.path === file);
  assert.ok(entry, 'el árbol leído de nuevo incluye el borrador');
  const blob = await fetch(`${origin}/api/keystatic/blob/${entry.sha}/${file}`, { headers });
  assert.equal(blob.status, 200);
  assert.equal(await blob.text(), markdown);
  const reopened = await createReader(root, config).collections.recetas.readOrThrow('prueba-local');
  assert.equal(reopened.estado, 'borrador');
  assert.equal(reopened.ingredientes[0].texto, 'Sal a gusto');
  assert.equal(reopened.fuente.detalle, 'Ficha aislada');
  const catalogo = loadRecipesFromDisk(path.join(root, 'src/content/recetas'));
  assert.deepEqual(catalogo.borradores.map(x => x.slug), ['prueba-local']);
  assert.deepEqual(catalogo.publicadas, []);
});

test('S1: la ruta real de guardado no existe en el servidor de producción', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recetario-publico-'));
  const app = createAppServer({ distDir: dir, envMode: 'production' });
  const port = await app.listen();
  t.after(async () => { await app.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const res = await fetch(`http://127.0.0.1:${port}/api/keystatic/update`, { method: 'POST',
    headers: { 'no-cors': '1', 'content-type': 'application/json' }, body: JSON.stringify({ additions: [], deletions: [] }) });
  assert.equal(res.status, 404);
  assert.equal(await res.text(), 'No encontrado: /keystatic solo existe en desarrollo local.');
  assert.deepEqual(fs.readdirSync(dir), []);
});
