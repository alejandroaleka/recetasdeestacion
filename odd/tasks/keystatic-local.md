# Carga local con Keystatic
Objetivo: poder cargar y reabrir borradores desde el panel local, sin publicar el editor ni la receta. Rama: `feat/keystatic-local`.

## Specs
S1. «si, subila con keystatic si ya se puede»; «bueno, entonces como podemos avanzar con la app? dale que va». Habilitar el panel en desarrollo y verificar que permita guardar y volver a abrir un borrador, respetando el recetario existente.
S2. «la receta de bechamel de Guiliano Sperandio es 70g Manteca, 70g Harina, 1 L de leche, sal a gusto y nuez moscada a gusto. esa es mi receta favorita, por lo que me gustaria que sea la base de la Bechamel para la app.» Cargar la ficha aprobada sin foto como borrador, con la fuente https://youtu.be/7AAx0uIuoBQ y el nombre del chef Giuliano Sperandio.

## Tasks
- T1 [verificada] S1 | Conectar Keystatic real en desarrollo local, respetar los archivos existentes y verificar crear/guardar/reabrir con datos aislados. Documentar el arranque. Writer + verificación independiente (panel de escritura local, item 2). Commit: `4844873`.
- T2 [verificada] S2 | Usar Keystatic para guardar la bechamel aprobada y verificar contenido al reabrir, sin publicación. Commit: `feat(content): add Sperandio bechamel draft` (este tramo).

## Log
L1: «bueno, entonces como podemos avanzar con la app? dale que va».
L2: Se reprodujo 404 de /keystatic y /api/keystatic aun en desarrollo; la configuración preexistente no es una colección de Keystatic real. Las recetas usan .md con frontmatter JSON. No modificar recetas existentes ni desplegar. Entrega: ask-on-risk; estimación ~400–600 líneas propias; separar implementación y contenido.
L3: T1: 80/80 pruebas, build 4 publicadas, 1 borrador, 1 omitida; comprobada creación, edición y reapertura en Chromium con copia aislada, 404 de escritura en producción. Spot check API 2/2. Se corrigieron las indicaciones Agregar/slug de la guía con evidencia del panel.
L4: Límite del primer tramo: `4844873`, 582 líneas propias. La revisión nativa correspondía por riesgo alto y no pudo iniciarse: `lens_context_budget_exceeded`, sin autoridad creada. No reintentar el mismo candidato ni reescribir la rama sin permiso. No se solicitó publicar.
L5: El intento de automatización de la ficha en navegador se detuvo en un permiso de lectura externo, sin cambios. Sin acceder a ese recurso se guardó la ficha por la API local oficial; árbol, blob y lector de Keystatic confirmaron los 5 ingredientes, 3 pasos y estado borrador. Prueba final: npm test 80/80, build 4 publicadas, 2 borradores y 1 omitida preexistente; no se generó página pública para bechamel.
