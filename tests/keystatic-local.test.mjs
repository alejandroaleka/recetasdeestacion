import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadRecipesFromDisk } from '../src/lib/recipes.mjs';
import { createReader } from '@keystatic/core/reader';
import config from '../keystatic.config.mjs';

// Read-only: editor and public site must see the same Markdown files.
test('S1: Keystatic reabre el recetario existente sin migrarlo', async () => {
  const recetas = createReader('.', config).collections.recetas;
  const slugs = await recetas.list();
  assert.ok(slugs.includes('ragu-bolognesa'), 'Keystatic reconoce los archivos <slug>.md');
  await recetas.all(); // Every field of every existing entry must parse.
  const receta = await recetas.readOrThrow('ragu-bolognesa');
  assert.equal(receta.titulo, 'Ragú Bolognesa Tradicional');
  assert.equal(receta.ingredientes[0].cantidad, 400);
  assert.equal(receta.ingredientes.at(-1).texto, 'Sal gruesa, pimienta negra recién molida y nuez moscada a gusto');
  assert.equal(receta.fuente.tipo, 'propia');
  assert.equal(receta.imagenPrincipal.archivo, 'plato.webp');
  assert.equal(receta.pasos[0].foto.archivo, 'paso-1.webp');
  assert.match(JSON.stringify(await receta.cuerpo()), /Salsa clásica de cocción prolongada/);
});

test('S1: un paso sin foto en el formulario no retira la ficha; una foto incompleta sí', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recetario-foto-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const { foto } = config.collections.recetas.schema.pasos.element.fields;
  const vacia = Object.fromEntries(Object.entries(foto.fields).map(([key, field]) =>
    [key, field.serialize(field.defaultValue(), { suggestedFilenamePrefix: `pasos/0/foto/${key}` }).value]));
  const imagenPrincipal = { archivo: 'plato.webp', origen: 'Propia', autor: 'Cocina', licencia: 'CC0', alt: 'Plato' };
  for (const [slug, imagen] of [['sin-foto', vacia], ['incompleta', { ...vacia, autor: 'Cocina' }]]) {
    const ficha = { titulo: slug, estado: 'publicada', imagenPrincipal, ingredientes: [{ texto: 'Sal' }], pasos: [{ texto: 'Mezclar', foto: imagen }] };
    fs.writeFileSync(path.join(dir, `${slug}.md`), `---\n${JSON.stringify(ficha)}\n---\n`);
  }
  const { publicadas, omitidas } = loadRecipesFromDisk(dir);
  assert.deepEqual(publicadas.map(x => x.slug), ['sin-foto']);
  assert.equal(publicadas[0].pasos[0].foto, undefined);
  assert.deepEqual(omitidas.map(x => x.slug), ['incompleta']);
  assert.ok(omitidas[0].camposFaltantes.includes('pasos[0].foto.archivo'));
});
