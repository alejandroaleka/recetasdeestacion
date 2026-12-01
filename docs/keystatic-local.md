# Editar un borrador con Keystatic local

Desde la raíz del repositorio, con Node.js 24 y las dependencias del lockfile instaladas (`npm ci` en una copia nueva):

```sh
npm run dev:keystatic
```

Abrí la dirección **Editor** que imprime la consola (normalmente
`http://127.0.0.1:4321/keystatic`). El editor tiene su propio puerto de loopback;
no lo expongas mediante un proxy o túnel. No necesita cuenta, token ni archivo de entorno.
Se detiene con Ctrl+C. El sitio y el simulador conservan su servidor aparte:
`npm run build` y luego `NODE_ENV=development npm run dev` (puerto 4173).
El build público no registra ni empaqueta el editor o su API.

## Crear, guardar y reabrir

1. Abrí **Recetas → Agregar**, o directamente
   `http://127.0.0.1:4321/keystatic/collection/recetas/create` con el puerto predeterminado.
2. Escribí el **Título** y revisá el slug generado: identifica el archivo.
   Dejando **Estado = Borrador** podés guardar sin foto ni pasos. Para cada ingrediente
   agregá un elemento: usá **Cantidad**, **Unidad** y **Nombre**, o solo **Texto libre**.
3. Para una referencia en video poné `video` en **Fuente → Tipo** y la URL en
   **Detalle o URL**. Usá **Autoría** para el nombre acreditado. No completes
   datos ausentes con información supuesta.
4. Pulsá **Crear** (o **Guardar** si editás una ficha existente). Volvé a **Recetas**,
   abrí la ficha por su slug y recargá la página. Comprobá el estado, los ingredientes
   y la fuente. También podés reabrir `/keystatic/collection/recetas/item/<slug>`.
5. Un borrador queda en `src/content/recetas/<slug>.md` con frontmatter JSON y
   cuerpo Markdown. Las fotos van en la carpeta hermana `<slug>/`; no hay
   catálogo paralelo. Guardar no hace commit, push ni publicación. La siguiente
   ejecución de `npm run build` debe contar el borrador sin incluirlo en el catálogo público.

## Comprobación aislada

```sh
node --test tests/keystatic-api.test.mjs
```

La prueba inicia el mismo editor con un recetario temporal vacío, solicita el componente
del panel y guarda una ficha de prueba con el endpoint local de Keystatic.
Hace una lectura nueva del árbol y del archivo, reabre la ficha con el lector de Keystatic
y comprueba que el sitio la clasifica como borrador. No toca el recetario del proyecto.

La secuencia HTTP exacta está en `tests/keystatic-api.test.mjs`: `POST /api/keystatic/update`
con el Markdown codificado en base64url en `additions` y `deletions: []`; después,
`GET /api/keystatic/tree` y `GET /api/keystatic/blob/<sha>/<ruta>` con el SHA recién leído.
Core exige `no-cors: 1` y, para guardar, `Content-Type: application/json`. Para una alta
manual comprobá antes en el árbol que no exista ya la ruta: `update` también sobrescribe.
