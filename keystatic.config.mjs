import { collection, config, fields } from '@keystatic/core';
import catalogo from './src/content/estacionalidad/argentina.json' with { type: 'json' };

export const AVISO_PUBLICACION =
  'Obligatorio para publicar; si falta, se guarda igual como borrador pero se omite del sitio público.';
export const AVISO_ANTI_IA =
  'Solo fotos propias o sin derechos de autor. No se usan imágenes generadas con IA.';

// Texto editorial compartido por los controles que intervienen en la publicación.
export const controles = {
  titulo: { label: 'Título', description: AVISO_PUBLICACION },
  imagenPrincipal: { label: 'Imagen principal', description: `${AVISO_PUBLICACION} ${AVISO_ANTI_IA}` },
  ingredientes: { label: 'Ingredientes', description: AVISO_PUBLICACION },
  pasos: { label: 'Pasos numerados', description: AVISO_PUBLICACION },
  estado: { label: 'Estado', description: AVISO_PUBLICACION }
};

const texto = label => fields.text({ label });
const numero = label => fields.number({ label });
const opciones = valores => Array.from(valores, value => ({ label: value, value }));

function foto(opcionesGrupo) {
  const imagen = fields.image({ label: 'Archivo de imagen' });
  return fields.object({
    archivo: {
      ...imagen,
      // El build copia archivos planos en <slug>/, no subdirectorios por campo.
      serialize(value, args) {
        const paso = /^pasos\/(\d+)\/foto\/archivo$/.exec(args.suggestedFilenamePrefix);
        const nombre = paso ? `paso-${Number(paso[1]) + 1}` : 'plato';
        return imagen.serialize(value, { ...args, suggestedFilenamePrefix: nombre });
      }
    },
    origen: texto('Origen'),
    autor: texto('Autor'),
    licencia: texto('Licencia'),
    alt: texto('Texto alternativo'),
    generadaConIA: fields.checkbox({ label: 'Generada con IA', description: AVISO_ANTI_IA })
  }, opcionesGrupo);
}

export const keystaticConfig = config({
  storage: { kind: 'local' },
  locale: 'es-ES',
  collections: {
    recetas: collection({
      label: 'Recetas',
      path: 'src/content/recetas/*',
      slugField: 'titulo',
      format: { data: 'json', contentField: 'cuerpo' },
      schema: {
        titulo: fields.slug({ name: controles.titulo }),
        descripcionBreve: texto('Descripción breve'),
        imagenPrincipal: foto(controles.imagenPrincipal),
        tiempoTotalMin: numero('Tiempo total (min)'),
        tiempoPreparacionMin: numero('Preparación (min)'),
        tiempoCoccionMin: numero('Cocción (min)'),
        porciones: numero('Porciones'),
        dificultad: fields.select({
          label: 'Dificultad', defaultValue: '',
          options: [{ label: 'Sin indicar', value: '' }, ...opciones(['Fácil', 'Media', 'Avanzada'])]
        }),
        categoriaPrincipal: texto('Categoría principal'),
        tags: fields.array(texto('Etiqueta'), { label: 'Etiquetas' }),
        estaciones: fields.multiselect({
          label: 'Estaciones', options: opciones(new Set(Object.values(catalogo.calendarioMensual)))
        }),
        productosEstacion: fields.multiselect({
          label: 'Productos de estación', options: catalogo.productos.map(p => ({ label: p.nombre, value: p.id }))
        }),
        ingredientes: fields.array(fields.object({
          cantidad: numero('Cantidad'),
          unidad: texto('Unidad'),
          nombre: texto('Nombre'),
          nota: texto('Nota'),
          texto: texto('Texto libre (si no lleva medida)')
        }), controles.ingredientes),
        pasos: fields.array(fields.object({
          texto: fields.text({ label: 'Texto del paso', multiline: true }),
          foto: foto({ label: 'Foto del paso (opcional)', description: AVISO_ANTI_IA })
        }), controles.pasos),
        fuente: fields.object({
          tipo: texto('Tipo (propia, libro, sitio o video)'),
          detalle: texto('Detalle o URL')
        }, { label: 'Fuente' }),
        autoria: texto('Autoría'),
        notas: fields.text({ label: 'Notas y variantes', multiline: true }),
        video: texto('Video'),
        estado: fields.select({
          ...controles.estado, defaultValue: 'borrador',
          options: [{ label: 'Borrador', value: 'borrador' }, { label: 'Publicada', value: 'publicada' }]
        }),
        cuerpo: fields.markdoc({ label: 'Cuerpo de la receta', extension: 'md', options: { image: false } })
      }
    })
  }
});

export default keystaticConfig;
