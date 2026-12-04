import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createReader } from '@keystatic/core/reader';
import { keystaticConfig } from '../keystatic.config.mjs';
import {
  isKeystaticAllowedInEnv,
  resolveAdminRouteAccess,
  assertNoKeystaticInDist,
  buildDevIncompleteBanner
} from '../src/lib/keystatic-guard.mjs';
import { loadRecipesFromDisk, evaluateCatalogRecipes } from '../src/lib/recipes.mjs';
import { loadSeasonalityCatalog } from '../src/lib/seasonality.mjs';

test('S3: keystaticConfig usa almacenamiento local y nunca github/cloud ni ingesta por IA', () => {
  assert.equal(keystaticConfig.storage.kind, 'local');
  const serial = JSON.stringify(keystaticConfig).toLowerCase();
  assert.ok(!serial.includes('github'), 'no debe mencionar github como storage');
  assert.ok(!serial.includes('cloud'), 'no debe mencionar cloud como storage');
  for (const banned of ['openai', 'anthropic', 'ingesta', '/api/generat', 'ai-ingest']) {
    assert.ok(!serial.includes(banned), `no debe contener ruta/campo de IA: ${banned}`);
  }
});

test('S3: Keystatic acepta una ficha sin datos editoriales, con solo el identificador de archivo', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'recetario-vacio-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const recetas = path.join(root, 'src/content/recetas');
  fs.mkdirSync(recetas, { recursive: true });
  fs.writeFileSync(path.join(recetas, 'sin-titulo.md'), '---\n{}\n---\n');
  const ficha = await createReader(root, keystaticConfig).collections.recetas.readOrThrow('sin-titulo');
  assert.equal(ficha.titulo, '');
  assert.equal(ficha.estado, 'borrador');
  assert.equal(ficha.imagenPrincipal.archivo, null);
  assert.deepEqual(ficha.ingredientes, []);
  assert.deepEqual(ficha.pasos, []);
});

test('S3: el esquema admite ingredientes planos y fotos hermanas con advertencia anti-IA', () => {
  const { ingredientes, pasos, imagenPrincipal } = keystaticConfig.collections.recetas.schema;
  assert.deepEqual(Object.keys(ingredientes.element.fields).sort(), ['cantidad', 'nombre', 'nota', 'texto', 'unidad']);
  const foto = pasos.element.fields.foto;
  assert.match(foto.description, /IA/);
  assert.deepEqual(Object.keys(foto.fields).sort(), ['alt', 'archivo', 'autor', 'generadaConIA', 'licencia', 'origen']);
  for (const [grupo, prefix, nombre] of [[imagenPrincipal, 'imagenPrincipal/archivo', 'plato.webp'], [foto, 'pasos/0/foto/archivo', 'paso-1.webp']]) {
    const data = Uint8Array.of(1, 2);
    const archivo = grupo.fields.archivo;
    const value = archivo.parse(nombre, { slug: 'prueba', asset: data });
    assert.deepEqual(archivo.serialize(value, { slug: 'prueba', suggestedFilenamePrefix: prefix }),
      { value: nombre, asset: { filename: nombre, content: data } });
  }
});

test('S3: productos de estación solo acepta referencias del catálogo argentino', () => {
  const field = keystaticConfig.collections.recetas.schema.productosEstacion;
  const ids = loadSeasonalityCatalog().productos.map(p => p.id);
  assert.equal(ids.length, 12);
  assert.deepEqual(field.reader.parse(ids), ids);
  assert.throws(() => field.reader.parse(['desconocido']));
});

test('S3: isKeystaticAllowedInEnv solo permite development', () => {
  assert.equal(isKeystaticAllowedInEnv('development'), true);
  assert.equal(isKeystaticAllowedInEnv('production'), false);
  assert.equal(isKeystaticAllowedInEnv('test'), false);
  assert.equal(isKeystaticAllowedInEnv(undefined), false);
  assert.equal(isKeystaticAllowedInEnv(''), false);
});

test('S3: resolveAdminRouteAccess bloquea /keystatic y /api/keystatic en producción con 404', () => {
  for (const route of ['/keystatic', '/keystatic/recetas', '/api/keystatic', '/api/keystatic/collections']) {
    const blocked = resolveAdminRouteAccess(route, 'production');
    assert.deepEqual(blocked, { allowed: false, status: 404, reason: 'keystatic_disabled_in_production' });
    const allowed = resolveAdminRouteAccess(route, 'development');
    assert.equal(allowed.allowed, true);
  }
  const publicRoute = resolveAdminRouteAccess('/recetas/locro-criollo', 'production');
  assert.equal(publicRoute.allowed, true);
});

test('S3: assertNoKeystaticInDist pasa en dist limpio y falla sin tocar datos si hay restos', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'recetario-t2-'));
  try {
    const dist = path.join(tmp, 'dist');
    fs.mkdirSync(path.join(dist, 'recetas'), { recursive: true });
    fs.writeFileSync(path.join(dist, 'index.html'), '<h1>Recetario</h1>');
    fs.writeFileSync(path.join(dist, 'recetas', 'locro.html'), '<h1>Locro</h1>');
    const ok = assertNoKeystaticInDist(dist);
    assert.equal(ok.clean, true);
    assert.ok(ok.checkedFiles >= 2);

    const leaked = path.join(dist, 'keystatic', 'index.html');
    fs.mkdirSync(path.dirname(leaked), { recursive: true });
    fs.writeFileSync(leaked, '<h1>admin</h1>');
    assert.throws(() => assertNoKeystaticInDist(dist), /keystatic/i);
    assert.equal(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'), '<h1>Recetario</h1>');

    fs.rmSync(path.join(dist, 'keystatic'), { recursive: true, force: true });
    const apiLeak = path.join(dist, 'api', 'keystatic', 'route.js');
    fs.mkdirSync(path.dirname(apiLeak), { recursive: true });
    fs.writeFileSync(apiLeak, 'export const GET = () => {}');
    assert.throws(() => assertNoKeystaticInDist(dist), /keystatic/i);
    assert.equal(fs.readFileSync(path.join(dist, 'recetas', 'locro.html'), 'utf8'), '<h1>Locro</h1>');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('S3: buildDevIncompleteBanner detecta la publicada incompleta del disco', () => {
  const evaluation = loadRecipesFromDisk();
  const banner = buildDevIncompleteBanner(evaluation);
  assert.equal(banner.visible, true);
  assert.ok(banner.count >= 1);
  const guiso = banner.items.find((i) => i.slug === 'guiso-lentejas-incompleto');
  assert.ok(guiso, 'el banner incluye guiso-lentejas-incompleto');
  assert.ok(guiso.camposFaltantes.includes('imagenPrincipal.licencia'));
  assert.match(banner.message, /guiso-lentejas-incompleto/);

  const empty = buildDevIncompleteBanner(evaluateCatalogRecipes([]));
  assert.deepEqual(empty, { visible: false, count: 0, message: empty.message, items: [] });
  assert.equal(typeof empty.message, 'string');
});
