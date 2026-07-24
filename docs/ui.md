# Patrones de interfaz

## Estructura de pantalla

Toda pantalla utiliza el shell compartido:

- Sidebar persistente desde escritorio.
- Navegación en `Sheet` para tablet y móvil.
- `PageHeader` para título, descripción, contexto y acciones.
- Contenido limitado por `max-w-app` y espaciado `px-page`.

## Estados visuales

Cada feature futura debe contemplar:

- **Cargando:** Skeleton con geometría equivalente al contenido.
- **Vacío:** explicación breve, siguiente acción clara y sin ilustración
  decorativa obligatoria.
- **Error:** qué falló, qué se conserva y cómo reintentar.
- **Éxito:** feedback proporcional mediante Sonner o región accesible.
- **Deshabilitado:** motivo comprensible cuando no sea evidente.

## Componentes

- **Buttons:** verbo específico, una acción primaria por contexto.
- **Inputs y Selects:** label visible, ayuda y error asociados.
- **Dialogs y modales:** título, consecuencia, cancelar y confirmar; devolver el
  foco al disparador.
- **Cards:** agrupan contenido relacionado; no convierten cada bloque en una
  tarjeta.
- **Badges:** estado o categoría textual; nunca dependen solo del color.
- **Tablas:** encabezados accesibles, navegación de teclado y alternativa móvil.
- **Grids:** conservar información completa y permitir scroll controlado cuando
  no sea posible reordenar.
- **Formularios:** orden lógico, errores junto al campo y resumen solo si aporta.

## Responsive

- Base móvil desde 320 px.
- Tablet sin sidebar y con navegación por Sheet.
- Desktop con sidebar y columna principal flexible.
- No ocultar información funcional para resolver falta de espacio.
- Comprobar textos largos, zoom y controles de al menos 44×44 px.

## Grilla semanal del prototipo

- Usa una columna horaria fija y siete columnas completas, de lunes a domingo.
- Las filas nacen de las franjas configuradas y conservan su orden.
- La grilla tiene scroll horizontal propio; nunca genera overflow horizontal
  global.
- La columna horaria y el encabezado mantienen contexto con posición sticky.
- Cada tarjeta comunica grupo, materia, institución, localidad, horario y
  estado textual.
- `Movida`, `Extra` y `Cancelada esta semana` se muestran con texto; el color
  es complementario.
- Las acciones de mover se realizan mediante diálogo durante la Fase 4. No se
  simula arrastre antes de incorporar dnd-kit.
- Un destino se bloquea si sus rangos horarios se solapan, aunque use una
  franja con identificador diferente. Los horarios consecutivos se permiten.
- Los conflictos muestran el mensaje del error `SCHEDULE_OVERLAP`; la tarjeta
  y el horario base conservan su estado anterior.

## Formularios y confirmaciones del prototipo

- Los catálogos comparten listado, búsqueda, alta, edición, eliminación y
  feedback con Sonner.
- `Restaurar semana` usa `AlertDialog`, informa el rango y no modifica el
  horario base.
- El botón queda deshabilitado cuando la semana no tiene cambios.
- El fallo simulado conserva el estado anterior y comunica el resultado.
- Crear, editar o eliminar consume casos de uso y muestra sus errores tipados;
  ningún componente consulta el Repository.

## Catálogos y colores — Fase 5

- Los catálogos comparten búsqueda, contador, estado vacío/sin resultados,
  diálogo de alta/edición y confirmación de eliminación.
- En pantallas pequeñas las filas se mantienen como tarjetas apiladas y las
  acciones conservan objetivos táctiles de 44 px.
- Instituciones y grupos ofrecen filtros útiles; las franjas se reordenan con
  botones Subir/Bajar accesibles, sin drag and drop.
- El selector de color explica si hay color configurado o heredado, y muestra
  una vista previa cuyo texto usa el contraste calculado por el dominio.

## Accesibilidad

- Foco visible global.
- Jerarquía de headings sin saltos arbitrarios.
- Nombres accesibles para icon buttons.
- Iconos decorativos con `aria-hidden`.
- Mensajes dinámicos mediante regiones anunciables cuando corresponda.
- Respetar `prefers-reduced-motion` al incorporar animaciones futuras.
