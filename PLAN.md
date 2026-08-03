# Plan de ejecución — Planificador Docente

Este documento contiene el plan general aprobado para construir Planificador Docente. Debe leerse junto con `AGENTS.md`. Las decisiones de este archivo incorporan las ampliaciones funcionales aprobadas con posterioridad, en especial el sistema de colores y los cambios semanales.

## Estado de ejecución

| Fase | Estado |
| --- | --- |
| 0 — Preparar el repositorio | Completada |
| 1 — Base técnica | Completada y verificada |
| 2 — shadcn/ui y sistema visual | Completada y verificada |
| 2.5 — Consolidación de arquitectura y sistema visual | Completada y verificada |
| 3 — Prototipo navegable con datos simulados | Completada y verificada |
| 4 — Dominio y Repository en memoria | Completada y verificada |
| 5 — CRUD de catálogos y colores | Completada y verificada |
| 6 — Horario base y grilla semanal | Completada y verificada con excepción documentada de dependencias de desarrollo |
| 7 — Solapamientos como única regla | Completada y verificada con excepción documentada de dependencias de desarrollo |
| 8 — dnd-kit y guardado automático | Completada y verificada con excepción documentada de dependencias de desarrollo |
| 9 — Gestión completa de cambios semanales | Completada y verificada con excepción documentada de dependencias de desarrollo |
| 10 — Persistencia local con Dexie | Completada y verificada |
| 11 — Contraseña y cifrado local | Completada y verificada |
| 12 — Supabase Auth, Postgres y RLS | Completada y verificada |
| 13 — CloudScheduleRepository y modo de persistencia | Completada y verificada |
| 14 — Vitest y React Testing Library | Completada y verificada |
| 15 — Playwright desktop, Android e iOS | Completada y verificada |
| 16 — Accesibilidad, usabilidad y rendimiento | Completada y verificada |
| 17 — CI, documentación y preparación de producción | Completada y verificada |
| 18 — Despliegue principal y alternativas gratuitas | Vercel Hobby + Supabase Free aprobado como principal; cierre de verificación pendiente de puerta de calidad verde |
| 19 en adelante | Pendientes de autorización |

## Decisiones generales

- Aplicación web responsive para escritorio, Android e iOS; no se desarrollarán aplicaciones nativas en la primera versión.
- Semana completa de lunes a domingo, normalizada por el lunes.
- La única regla obligatoria de planificación es impedir solapamientos del mismo docente.
- Los intervalos son semiabiertos: `[inicio, fin)`. Dos clases consecutivas están permitidas.
- No habrá advertencias ni bloqueos por distancia, localidad o tiempo de traslado.
- No se agregarán fechas de inicio o finalización a grupos, materias, instituciones, asignaturas ni asignaciones docentes.
- `createdAt` y `updatedAt` son metadatos técnicos y no representan vigencia.
- Modo local y modo nube compartirán dominio, casos de uso y contrato Repository.
- No habrá sincronización automática entre el modo local y el modo nube.
- El prototipo funcionará primero con datos simulados y un Repository en memoria.
- El horario base nunca será modificado por un cambio de una semana particular.

## Modelo funcional actualizado

### Entidades

- `Perfil`: `id`, `nombre`, `modoPersistencia`, `createdAt`, `updatedAt`.
- `AnioLectivo`: `id`, `userId`, `nombre`, `anio`, `createdAt`, `updatedAt`.
- `Localidad`: `id`, `userId`, `nombre`, `createdAt`, `updatedAt`.
- `Institucion`: `id`, `userId`, `localidadId`, `nombre`, `color`, `createdAt`, `updatedAt`.
- `Materia`: `id`, `userId`, `nombre`, `color`, `createdAt`, `updatedAt`.
- `Grupo`: `id`, `userId`, `nombre`, `color`, `createdAt`, `updatedAt`.
- `FranjaHoraria`: `id`, `userId`, `etiqueta`, `horaInicio`, `horaFin`, `orden`.
- `ClaseBase`: `id`, `userId`, `anioLectivoId`, `diaSemana`, `franjaId`, `grupoId`, `materiaId`, `institucionId`, `color`, `createdAt`, `updatedAt`.
- `CambioSemanal`: unión discriminada de movimiento, cancelación y clase extraordinaria.
- `CredencialLocal`: `salt`, `iterations`, `verifier`, `version`.

Los colores de institución, materia, grupo y clase son configurables y pueden quedar sin definir para heredar el nivel anterior.

### Sistema de colores

El usuario puede elegir un color para cada institución, materia, grupo o clase. La aplicación puede sugerir una paleta inicial, pero nunca asignará obligatoriamente un color que el usuario no pueda cambiar o eliminar.

Orden de precedencia:

```text
color de clase
  > color de grupo
  > color de materia
  > color de institución
  > color predeterminado de la aplicación
```

El selector debe ofrecer:

- Colores predefinidos como sugerencias.
- Selector visual de color.
- Entrada hexadecimal editable.
- Opción para quitar el color específico y volver a heredar.
- Vista previa inmediata.
- Validación y normalización de hexadecimal.

La función `resolveClassColor` debe resolver el fondo efectivo siguiendo la precedencia anterior. La función `getReadableTextColor` debe calcular automáticamente texto claro u oscuro a partir de luminancia/contraste.

El color nunca será la única forma de identificar una clase. Cada tarjeta seguirá mostrando grupo, materia e institución mediante texto.

### Cambios semanales

Una semana puede contener:

- Movimiento de una clase base únicamente para esa semana.
- Cancelación u ocultamiento de una clase base únicamente para esa semana.
- Clase extraordinaria únicamente para esa semana.
- Edición de un cambio semanal existente.
- Eliminación individual de un cambio semanal.
- Restauración completa de la semana.

Modelo de dominio recomendado:

```ts
type MovimientoSemanal = {
  id: string;
  tipo: "movimiento";
  userId: string;
  weekStart: string;
  claseBaseId: string;
  diaSemana: DiaSemana;
  franjaId: string;
  updatedAt: string;
};

type CancelacionSemanal = {
  id: string;
  tipo: "cancelacion";
  userId: string;
  weekStart: string;
  claseBaseId: string;
  updatedAt: string;
};

type ClaseExtraordinaria = {
  id: string;
  tipo: "extraordinaria";
  userId: string;
  weekStart: string;
  anioLectivoId: string;
  diaSemana: DiaSemana;
  franjaId: string;
  grupoId: string;
  materiaId: string;
  institucionId: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
};

type CambioSemanal =
  | MovimientoSemanal
  | CancelacionSemanal
  | ClaseExtraordinaria;
```

Reglas de comportamiento:

- Mover o cancelar una clase base crea o reemplaza un cambio semanal; nunca actualiza `ClaseBase`.
- Eliminar un movimiento o cancelación individual hace reaparecer la clase base en su estado original.
- Eliminar una clase extraordinaria la quita de esa semana.
- Editar una clase extraordinaria actualiza solamente el cambio semanal.
- `Restaurar semana` solicita confirmación y elimina en una transacción todos los movimientos, cancelaciones y clases extraordinarias de la semana seleccionada.
- Toda alta o edición de un movimiento o clase extraordinaria valida solapamiento contra la semana efectiva resultante.
- Una cancelación no produce solapamiento y puede guardarse directamente.

### Contrato Repository

El contrato debe cubrir catálogos, horario base y cambios semanales sin exponer detalles de Dexie o Supabase:

```ts
export interface ScheduleRepository {
  getProfile(): Promise<Perfil | null>;
  saveProfile(value: Perfil): Promise<void>;

  listSchoolYears(): Promise<AnioLectivo[]>;
  saveSchoolYear(value: AnioLectivo): Promise<void>;
  deleteSchoolYear(id: string): Promise<void>;

  listLocations(): Promise<Localidad[]>;
  saveLocation(value: Localidad): Promise<void>;
  deleteLocation(id: string): Promise<void>;

  listInstitutions(): Promise<Institucion[]>;
  saveInstitution(value: Institucion): Promise<void>;
  deleteInstitution(id: string): Promise<void>;

  listSubjects(): Promise<Materia[]>;
  saveSubject(value: Materia): Promise<void>;
  deleteSubject(id: string): Promise<void>;

  listGroups(): Promise<Grupo[]>;
  saveGroup(value: Grupo): Promise<void>;
  deleteGroup(id: string): Promise<void>;

  listTimeSlots(): Promise<FranjaHoraria[]>;
  saveTimeSlot(value: FranjaHoraria): Promise<void>;
  deleteTimeSlot(id: string): Promise<void>;

  listBaseClasses(): Promise<ClaseBase[]>;
  saveBaseClass(value: ClaseBase): Promise<void>;
  deleteBaseClass(id: string): Promise<void>;

  listWeeklyChanges(weekStart: string): Promise<CambioSemanal[]>;
  saveWeeklyChange(value: CambioSemanal): Promise<void>;
  deleteWeeklyChange(id: string): Promise<void>;
  deleteWeekChanges(weekStart: string): Promise<void>;

  getEffectiveWeek(weekStart: string): Promise<ClaseEfectiva[]>;
}
```

Implementaciones previstas:

- `MemoryScheduleRepository` para prototipo y pruebas.
- `LocalScheduleRepository` con IndexedDB, Dexie y Web Crypto.
- `CloudScheduleRepository` con Supabase Auth, Postgres y RLS.

## Fase 0 — Preparar el repositorio

**Objetivo**

Establecer una base versionada y reproducible, preservando `AGENTS.md` y `PLAN.md`.

**Archivos creados o modificados**

- `.git/`
- `.gitignore`
- `.editorconfig`
- `.gitattributes`
- `README.md` inicial, si es necesario para explicar el arranque.

**Dependencias**

- Git.

**Tareas**

- Inicializar Git en la raíz con rama `main`.
- Confirmar que `AGENTS.md` y `PLAN.md` estén preservados.
- Verificar exclusiones para `node_modules`, `.next`, variables de entorno, cobertura y artefactos de pruebas.
- No crear commits automáticos si falta identidad Git o autorización específica.

**Pruebas**

- `git status --short --branch`.
- `git check-ignore` sobre archivos de entorno y artefactos.

**Criterios de aceptación**

- Repositorio Git válido sobre la raíz correcta.
- Rama inicial `main`.
- Ningún secreto o artefacto pesado queda preparado para seguimiento.

**Riesgos o decisiones pendientes**

- Definir remoto e identidad Git en una fase posterior si todavía no existen.

## Fase 1 — Base técnica

**Objetivo**

Disponer de una aplicación mínima ejecutable con Next.js, React, TypeScript estricto, Tailwind CSS, App Router y ESLint.

**Archivos creados o modificados**

- `package.json`
- `package-lock.json`
- `.nvmrc`
- `next.config.ts`
- `tsconfig.json`
- `eslint.config.mjs`
- `postcss.config.mjs`
- `next-env.d.ts`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/globals.css`
- `public/`

**Dependencias**

- Node.js 24 LTS.
- Next.js estable.
- React y React DOM.
- TypeScript.
- Tailwind CSS 4 y `@tailwindcss/postcss`.
- ESLint y `eslint-config-next`.

**Tareas**

- Crear la aplicación con App Router y directorio `src`.
- Activar `strict: true`, alias `@/*` y verificación sin emisión.
- Configurar Tailwind 4 mediante `@import "tailwindcss"` y PostCSS.
- Configurar scripts `dev`, `build`, `start`, `lint` y `typecheck`.
- Fijar Node 24 en `.nvmrc` y `package.json#engines`.
- Crear una página de humo en español.
- Mantener solamente dependencias necesarias para esta fase.

**Pruebas**

```bash
npm install
npm run lint
npm run typecheck
npm run build
```

- Iniciar el servidor y comprobar HTTP 200.
- Verificar título y encabezado de Planificador Docente.

**Criterios de aceptación**

- Lint, TypeScript y build pasan.
- La portada abre correctamente.
- `npm audit` no presenta vulnerabilidades conocidas corregibles dentro del stack seleccionado.
- No se instalaron dependencias de fases posteriores.

**Riesgos o decisiones pendientes**

- El equipo de desarrollo debe usar Node 24 aunque una versión posterior pueda compilar.

## Fase 2 — shadcn/ui y sistema visual

**Objetivo**

Crear una base visual accesible, consistente y responsive.

**Archivos creados o modificados**

- `components.json`
- `src/lib/utils.ts`
- `src/components/ui/*`
- `src/components/layout/app-shell.tsx`
- `src/app/globals.css`

**Dependencias**

- shadcn/ui.
- Radix o base seleccionada por shadcn/ui.
- `lucide-react`.

**Tareas**

- Inicializar shadcn/ui sobre Tailwind 4.
- Incorporar Button, Card, Dialog, AlertDialog, Input, Label, Select, Tabs, Sheet, DropdownMenu, Form, Toast, Skeleton y Tooltip.
- Definir tokens de color, espaciado, bordes y foco.
- Crear navegación desktop y menú móvil.
- Garantizar controles táctiles de al menos 44×44 px.

**Pruebas**

- Render de componentes.
- Navegación por teclado.
- Verificación en escritorio, tablet, Android e iPhone emulados.

**Criterios de aceptación**

- Shell responsive y navegable.
- Foco visible y contraste adecuado.

**Riesgos o decisiones pendientes**

- PWA y modo oscuro quedan fuera del alcance inicial.

## Fase 2.5 — Consolidación de arquitectura y sistema visual

**Objetivo**

Consolidar límites de arquitectura, configuración, design system y
convenciones antes de incorporar lógica funcional.

**Archivos creados o modificados**

- `src/config/*`
- `src/design-system/*`
- `src/presentation/*`
- `src/shared/logging/*`
- `src/styles/*`
- `src/application/README.md`
- `src/domain/README.md`
- `src/infrastructure/README.md`
- `docs/*`
- `README.md`

**Dependencias**

- No agrega dependencias.
- Mantiene Tailwind CSS 4, shadcn/ui, Radix UI y Lucide React.

**Tareas**

- Separar presentación, primitivas UI, tema, configuración y estilos.
- Definir tokens semánticos de color, tipografía, spacing, radios y sombras.
- Mantener Geist como única familia tipográfica.
- Crear `ThemeProvider` con tema claro y contrato extensible.
- Centralizar rutas, constantes, entorno, colores y feature flags.
- Incorporar logger centralizado.
- Documentar límites, convenciones, UI y design system.
- Reservar las capas futuras sin implementar dominio ni infraestructura real.

**Pruebas**

- `npm run lint`.
- `npm run typecheck`.
- `npm run build`.
- Navegación y revisión responsive en escritorio, tablet, Android e iPhone.
- Auditoría de overflow, áreas táctiles y consola del navegador.

**Criterios de aceptación**

- La aplicación conserva el comportamiento de las fases anteriores.
- Todas las feature flags funcionales permanecen desactivadas.
- No se incorporan lógica de negocio, persistencia, autenticación, CRUD, grilla
  ni drag and drop.
- Tokens y documentación actúan como fuentes de verdad.
- Lint, TypeScript, build y validación responsive pasan sin errores.

**Riesgos o decisiones pendientes**

- El contrato de tema solo admite `light`; futuros temas requieren nuevos
  tokens y una preferencia explícita.
- Los límites de `application`, `domain` e `infrastructure` deberán reforzarse
  con tests de arquitectura cuando esas capas contengan código.

## Fase 3 — Prototipo navegable con datos simulados

**Objetivo**

Validar la experiencia completa antes de persistir datos.

**Archivos creados o modificados**

- `src/app/planificador/page.tsx`
- `src/app/configuracion/*`
- `src/components/schedule/*`
- `src/components/catalogs/*`
- `src/test/fixtures/*`
- `src/infrastructure/memory/*`

**Dependencias**

- Componentes de shadcn/ui ya instalados.
- Sin dependencias nuevas: las operaciones acotadas de semana usan `Date`
  nativo y funciones puras para evitar incorporar una biblioteca innecesaria.

**Tareas**

- Crear navegación entre Planificador y Configuración.
- Prototipar selector de semana, grilla, formularios y cambios semanales.
- Mostrar movimientos, cancelaciones y clases extraordinarias.
- Incorporar estados vacío, carga, error y bloqueo.
- Crear fixtures con años, localidades, instituciones, materias, grupos, franjas, clases base y cambios.
- Probar distintas herencias de color.
- Incorporar un modelo provisional con IDs nominales, cálculo de semana
  efectiva y validación de ocupación exacta.
- Conectar la presentación a un `ScheduleRepository` en memoria mediante la
  capa de aplicación.

**Pruebas**

- Recorrido manual completo.
- Capturas preliminares en desktop, Android e iPhone.
- Verificación de textos largos y muchas franjas.

**Criterios de aceptación**

- Demostración navegable sin backend.
- Jerarquía visual y comportamiento semanal comprensibles.
- CRUD, horario base y cambios semanales conservados durante la sesión SPA.
- Restauración completa con confirmación y recuperación ante fallo simulado.

**Riesgos o decisiones pendientes**

- La lógica real no debe quedar embebida en componentes mock.
- La validación por intervalos semiabiertos y la suite contractual quedaron
  completadas en la Fase 4; los conflictos se determinan por rangos horarios,
  no por identidad de franja.

## Fase 4 — Dominio y Repository en memoria

**Estado:** Completada y verificada.

**Objetivo**

Crear el núcleo independiente de React y persistencia.

**Archivos creados o modificados**

- `src/domain/entities/*`
- `src/domain/repositories/schedule-repository.ts`
- `src/domain/schedule/*`
- `src/application/use-cases/*`
- `src/infrastructure/memory/*`
- `src/infrastructure/repositories/create-schedule-repository.ts`

**Dependencias**

- Vitest y `@vitest/coverage-v8`, exclusivamente para pruebas del núcleo.
- Web Crypto `crypto.randomUUID()` mediante una implementación inyectable de
  `IdGenerator`; sin dependencia de persistencia.

**Tareas**

- Modelar todas las entidades y la unión `CambioSemanal`.
- Implementar semana efectiva sin mutar el horario base.
- Implementar resolución y contraste de colores.
- Implementar Repository en memoria.
- Crear casos de uso para CRUD, movimiento, cancelación, clase extraordinaria, edición, eliminación y restauración.
- Incorporar `Result<T, E>`, errores con códigos estables, `Clock` e
  `IdGenerator`.
- Reemplazar el servicio monolítico del prototipo por una fachada delgada que
  compone casos de uso.
- Validar intervalos semiabiertos reales, no solo celdas idénticas.

**Pruebas**

- Unitarias de value objects, solapamiento, colores, semana efectiva y casos de
  uso.
- Suite contractual reutilizable ejecutada contra memoria.
- Umbrales: 90% líneas, funciones y statements; 85% ramas.

**Criterios de aceptación**

- Dominio sin imports de React, Dexie o Supabase.
- UI conectada mediante casos de uso.
- Horario base inmutable ante movimientos, cancelaciones, extras y restauración.
- Puerta de cobertura superada.

**Riesgos o decisiones pendientes**

- Mantener la unión discriminada y el contrato coherentes al agregar Dexie y
  Supabase; cada adaptador futuro debe ejecutar la misma suite contractual.

## Fase 5 — CRUD de catálogos y colores

**Estado:** Completada y verificada.

**Objetivo**

Administrar años, localidades, instituciones, materias, grupos, franjas y sus colores.

**Archivos creados o modificados**

- `src/app/configuracion/*`
- `src/components/catalogs/*`
- `src/components/colors/*`
- `src/application/use-cases/catalogs/*`

**Dependencias**

- React Hook Form.
- `@hookform/resolvers`.
- Zod.

**Tareas**

- CRUD de todos los catálogos.
- Relacionar institución con localidad.
- Implementar colores sugeridos, selector visual, hexadecimal y opción de heredar.
- Calcular automáticamente texto legible.
- Mostrar vista previa con texto, no solo color.
- Bloquear únicamente operaciones que romperían integridad referencial.

**Pruebas**

- Schemas.
- Crear, editar, cancelar y eliminar.
- Precedencia de colores y contraste.

**Criterios de aceptación**

- Todos los colores son opcionales y editables.
- La herencia sigue exactamente la precedencia aprobada.

**Riesgos o decisiones pendientes**

- Ajustar el algoritmo de contraste con pruebas WCAG sin restringir innecesariamente la elección del usuario.

## Fase 6 — Horario base y grilla semanal

**Estado:** Completada y verificada el 2026-07-24.

**Objetivo**

Crear el horario base y visualizar la semana efectiva.

**Archivos creados o modificados**

- `src/components/schedule/weekly-grid.tsx`
- `src/components/schedule/day-column.tsx`
- `src/components/schedule/time-row.tsx`
- `src/components/schedule/class-card.tsx`
- `src/components/schedule/base-class-dialog.tsx`
- `src/application/use-cases/base-classes/*`

**Dependencias**

- Dominio y catálogos.

**Tareas**

- Renderizar lunes a domingo en columnas.
- Generar filas desde franjas configurables.
- Crear y editar clases base.
- Mostrar grupo, materia e institución en cada tarjeta.
- Aplicar color resuelto y texto legible.
- Diferenciar visualmente clases base, canceladas y extraordinarias sin depender solo del color.

**Pruebas**

- Semana base y semana efectiva.
- Render de días, filas y tarjetas.
- Responsive y textos largos.

**Criterios de aceptación**

- Horario base editable desde su flujo específico.
- Cambios semanales no escriben en clases base.

**Riesgos o decisiones pendientes**

- La grilla usa filas configuradas, no una escala continua de minutos.
- `npm audit` mantiene nueve vulnerabilidades altas transitivas de desarrollo
  en la cadena ESLint/minimatch/brace-expansion; `npm audit --omit=dev` informa
  cero vulnerabilidades. La actualización requiere evaluar una migración mayor
  a ESLint 10 sin usar `--force`; ver `docs/technical-debt.md`.

**Verificación de cierre**

- 130 pruebas en 20 archivos; cobertura global: 93.98% statements, 85.87%
  branches, 96.81% functions y 98.64% lines.
- Revisión manual poblada y vacía en 1280, 768 y 375 px, con scroll
  horizontal, encabezado y columna horaria sticky, textos contenidos y sin
  overflow global.
- Las fixtures internas de desarrollo permiten auditar estados vacíos sin
  persistencia; se ignoran fuera de desarrollo.
- Se incorporó trabajo adelantado de las fases 7, 8, 9 y 14, sin marcar esas
  fases como completadas.

## Fase 7 — Solapamiento como única regla

**Estado:** Completada y verificada el 2026-07-24.

**Objetivo**

Centralizar y demostrar la única prohibición de planificación.

**Archivos creados o modificados**

- `src/domain/schedule/time.ts`
- `src/domain/schedule/overlap.ts`
- `src/domain/schedule/overlap.test.ts`

**Dependencias**

- Vitest.

**Tareas**

- Convertir `HH:mm` a minutos.
- Implementar intervalos semiabiertos.
- Comparar solamente el mismo día.
- Excluir la clase editada.
- Validar contra la semana efectiva resultante.
- Devolver la clase conflictiva.
- No incorporar reglas de distancia, localidad o traslado.

**Pruebas**

- Solapamientos parciales, contenidos e idénticos.
- Horarios consecutivos.
- Días diferentes.
- Autoexclusión.
- Clases extraordinarias y movimientos.
- Horas inválidas.

**Criterios de aceptación**

- Todo solapamiento se bloquea.
- Toda planificación no solapada se permite.

**Riesgos o decisiones pendientes**

- Evitar duplicar la fórmula en UI o infraestructura.

**Verificación de cierre**

- La regla temporal usa intervalos semiabiertos `[inicio, fin)`, compara por
  día y por tiempos reales, excluye la clase editada y valida contra la semana
  efectiva.
- Se verificaron altas y ediciones de clases base, movimientos, extraordinarias
  y cancelaciones: los conflictos se bloquean de forma atómica, las franjas
  adyacentes se permiten y el horario base permanece inmutable.
- La fórmula queda centralizada en dominio; la presentación solo traduce el
  error a un mensaje claro y conserva el formulario para corregirlo.
- 149 pruebas en 20 archivos; cobertura global: 94.12% statements, 86.10%
  branches, 96.81% functions y 98.64% lines.
- `npm audit` mantiene nueve vulnerabilidades altas exclusivas de desarrollo
  ya documentadas; `npm audit --omit=dev` informa cero vulnerabilidades.

## Fase 8 — dnd-kit y guardado automático

**Objetivo**

Mover tarjetas con puntero, tacto y teclado, guardando el cambio semanal.

**Archivos creados o modificados**

- `src/components/schedule/schedule-dnd-context.tsx`
- `src/components/schedule/droppable-cell.tsx`
- `src/components/schedule/draggable-class-card.tsx`
- `src/components/schedule/drag-overlay.tsx`
- `src/application/use-cases/move-class-in-week.ts`

**Dependencias**

- `@dnd-kit/core`.
- `@dnd-kit/sortable`.
- `@dnd-kit/utilities`.

**Tareas**

- Configurar sensores para mouse, tacto y teclado.
- Codificar destinos por día y franja.
- Validar la semana efectiva candidata.
- Guardar automáticamente un `MovimientoSemanal`.
- Mantener el horario base intacto.
- Revertir la interfaz si la escritura falla o existe solapamiento.
- Añadir anuncios accesibles.

**Pruebas**

- Movimiento válido.
- Movimiento bloqueado.
- Persistencia tras recarga.
- Operación táctil y por teclado.

**Criterios de aceptación**

- Movimiento válido guardado sin botón adicional.
- Movimiento inválido no deja cambios parciales.

**Riesgos o decisiones pendientes**

- Evitar escrituras concurrentes sobre la misma clase.

**Estado: completada el 25 de julio de 2026.**

**Verificación de cierre**

- DnD implementado con `PointerSensor`, `TouchSensor` (180 ms y tolerancia de
  8 px) y `KeyboardSensor`; los destinos codifican día y franja, y las tarjetas
  usan un handle accesible con IDs estables.
- El guardado automático crea o actualiza el cambio semanal contra la semana
  efectiva, mantiene el horario base intacto y conserva la interfaz ante
  solapamiento o error de repository. La concurrencia se limita por identidad
  de tarjeta y la reconstrucción con el mismo repository conserva el cambio.
- Se verificaron clase base, movimiento existente y extraordinaria, mouse,
  touch, teclado, cancelación, reintento, atomicidad y ausencia de duplicados.
- Los anuncios accesibles informan inicio, destino, cancelación, guardado,
  éxito, bloqueo, error e ignorados; se conserva la región nativa de dnd-kit
  sin mensajes técnicos duplicados.
- 216 pruebas en 28 archivos; cobertura global: 94.12% statements, 86.10%
  branches, 96.81% functions y 98.64% lines.
- `npm audit` mantiene nueve vulnerabilidades altas exclusivas de desarrollo
  ya documentadas; `npm audit --omit=dev` informa cero vulnerabilidades.

## Fase 9 — Gestión completa de cambios semanales

**Objetivo**

Implementar movimiento, cancelación, clase extraordinaria, edición, eliminación individual y restauración.

**Archivos creados o modificados**

- `src/application/use-cases/weekly-changes/*`
- `src/components/schedule/weekly-change-dialog.tsx`
- `src/components/schedule/extra-class-dialog.tsx`
- `src/components/schedule/restore-week-dialog.tsx`
- `src/domain/schedule/effective-week.ts`

**Dependencias**

- AlertDialog y formularios shadcn/ui.

**Tareas**

- Cancelar una clase base solo en la semana.
- Agregar y editar una extraordinaria.
- Editar un movimiento existente.
- Eliminar cambios individuales.
- Restaurar todos los cambios con confirmación.
- Ejecutar restauración atómica.
- Recalcular la semana efectiva desde horario base y cambios restantes.

**Pruebas**

- Cada tipo de cambio.
- Eliminar cada tipo individualmente.
- Cancelar el diálogo de restauración.
- Restaurar una semana completa.
- Aislamiento entre semanas.
- Confirmar que `ClaseBase` no cambia.

**Criterios de aceptación**

- Todas las operaciones afectan únicamente la semana elegida.
- Restaurar elimina movimientos, cancelaciones y extraordinarias.

**Riesgos o decisiones pendientes**

- Definir una señal visual accesible para cancelaciones sin ocupar una clase efectiva.

**Estado: completada el 25 de julio de 2026.**

**Verificación de cierre**

- Las cancelaciones, extraordinarias y movimientos semanales se crean, editan,
  eliminan o revierten únicamente para la semana seleccionada. La restauración
  completa elimina los tres tipos de cambio mediante confirmación accesible.
- La semana efectiva, la grilla y el panel se recalculan después de cada
  operación; el horario base permanece inmutable y los errores conservan el
  estado previo para permitir reintentar sin duplicados ni cambios parciales.
- Se verificaron confirmaciones destructivas, cancelación de diálogos,
  restauración individual, restauración completa, aislamiento entre semanas y
  atomicidad de errores de repository y solapamiento.
- 216 pruebas en 28 archivos; cobertura global: 94.12% statements, 86.10%
  branches, 96.81% functions y 98.64% lines.
- `npm audit` mantiene nueve vulnerabilidades altas exclusivas de desarrollo
  ya documentadas; `npm audit --omit=dev` informa cero vulnerabilidades.

## Fase 10 — Persistencia local con Dexie

**Estado:** Completada y verificada el 2026-07-25.

**Objetivo**

Persistir datos locales en IndexedDB.

**Archivos creados o modificados**

- `src/infrastructure/local/database.ts`
- `src/infrastructure/local/schema.ts`
- `src/infrastructure/local/mappers/*`
- `src/infrastructure/local/local-schedule-repository.ts`

**Dependencias**

- Dexie.
- fake-indexeddb.

**Tareas**

- Crear tablas versionadas para credenciales, catálogos, clases base y cambios semanales.
- Indexar usuario, semana, tipo y clase base.
- Implementar Repository completo.
- Usar transacciones para restauración.
- Preparar migraciones explícitas.

**Pruebas**

- Suite contractual.
- Persistencia tras reinstanciar.
- Restauración atómica.
- Migración de esquema.

**Criterios de aceptación**

- Recargar conserva todos los datos y tipos de cambios.
- No se modifica horario base al guardar cambios.

**Riesgos o decisiones pendientes**

- IndexedDB puede ser eliminado por el navegador; exportación queda como mejora posterior.

## Fase 11 — Contraseña y cifrado local

**Estado: completada y verificada (2026-07-25).**

**Objetivo**

Proteger datos locales en reposo.

**Archivos creados o modificados**

- `src/infrastructure/local/crypto/*`
- `src/application/local-session/*`
- `src/components/auth/local-lock-screen.tsx`

**Dependencias**

- Web Crypto API.

**Tareas**

- Derivar clave con PBKDF2/SHA-256 y salt aleatorio.
- Crear verificador no reversible.
- Cifrar con AES-GCM de 256 bits.
- Usar IV aleatorio por registro y `additionalData`.
- Mantener `CryptoKey` solamente en memoria.
- Bloquear después de recargar o cerrar sesión.

**Pruebas**

- Cifrado/descifrado.
- Contraseña incorrecta.
- Manipulación de datos.
- Clave no persistida.

**Criterios de aceptación**

- Datos sensibles ilegibles desde IndexedDB.
- La contraseña nunca se almacena.

**Riesgos o decisiones pendientes**

- Calibrar PBKDF2 en escritorio y móviles.
- Informar que una contraseña perdida no puede recuperarse.

**Cierre verificado**

- Web Crypto deriva la clave con PBKDF2/SHA-256, salt aleatorio y 210.000
  iteraciones; la calibración para equipos lentos o móviles continúa como
  riesgo documentado.
- Los DTOs se cifran con AES-GCM de 256 bits, IV aleatorio y `additionalData`
  canónico por scope, tipo, id y versión. El esquema Dexie v5 conserva sólo
  envelopes, credencial/verifier y metadata técnica; la transición elimina las
  tablas funcionales en claro.
- La contraseña no se persiste, `CryptoKey` vive sólo en memoria y la interfaz
  vuelve al bloqueo al recargar o bloquear la sesión. Una contraseña perdida es
  irrecuperable.
- Validación final: lint, typecheck, 330/330 pruebas, cobertura global
  (statements 93,85%; branches 85,61%; functions 96,58%; lines 98,48%), build
  y `git diff --check` aprobados. `npm audit --omit=dev` informa 0
  vulnerabilidades runtime; las 9 vulnerabilidades high de `npm audit` son
  transitivas de herramientas de desarrollo ESLint/minimatch y su corrección
  propuesta requiere `--force` con actualización mayor.

## Fase 12 — Supabase Auth, Postgres y RLS

**Estado: completada y verificada (2026-07-26).**

**Objetivo**

Crear un backend nube seguro y reproducible.

**Archivos creados o modificados**

- `.env.example`
- `src/infrastructure/supabase/*`
- `src/components/auth/cloud-auth-form.tsx`
- `supabase/config.toml`
- `supabase/migrations/*.sql`
- `supabase/seed.sql`

**Dependencias**

- `@supabase/supabase-js`.
- `@supabase/ssr`, si corresponde.
- Supabase CLI y Docker para pruebas locales.

**Tareas**

- Configurar Auth.
- Crear tablas para todas las entidades.
- Modelar cambios semanales con tipo y restricciones SQL.
- Activar RLS y políticas por operación.
- Asegurar pertenencia mediante `auth.uid()`.
- Crear seeds con dos usuarios.

**Pruebas**

- Migraciones desde cero.
- CRUD autenticado.
- Aislamiento entre usuarios.
- Restauración transaccional.
- Horario base inalterado.

**Criterios de aceptación**

- Ningún usuario puede acceder a filas ajenas.
- Esquema reproducible.

**Riesgos o decisiones pendientes**

- Proyectos gratuitos pueden pausarse por inactividad.

**Cierre verificado**

- Supabase local se ejecuta mediante Rancher Desktop y `npx supabase`; las
  migraciones y el seed se aplicaron desde cero dos veces consecutivas.
- Las nueve tablas de datos tienen RLS y políticas separadas de lectura,
  inserción, actualización y borrado para `authenticated`, basadas en
  `auth.uid()`; las claves foráneas compuestas bloquean referencias cruzadas.
- pgTAP verificó el contexto `authenticated` de los usuarios A y B, CRUD
  propio, invisibilidad cruzada, cambios `move`, `cancellation` y `extra`,
  settings y restauración semanal sin modificar clases base.
- Auth cloud usa cliente de navegador perezoso con clave anónima pública,
  errores seguros, limpieza de suscripción y sin exponer tokens ni service
  role. Su formulario no se conecta todavía a una ruta productiva: esa
  integración pertenece a Fase 13.
- Validación: 351/351 pruebas en 45 archivos; cobertura global 94,05%
  statements, 85,68% branches, 96,62% functions y 98,29% lines; lint,
  typecheck, build y `git diff --check` aprobados. `npm audit --omit=dev`
  informa cero vulnerabilidades runtime; `npm audit` conserva nueve altas en
  herramientas de desarrollo ESLint/minimatch cuya corrección exige `--force`.

## Fase 13 — CloudScheduleRepository y modo de persistencia

**Objetivo**

Intercambiar persistencia sin duplicar lógica.

**Archivos creados o modificados**

- `src/infrastructure/supabase/cloud-schedule-repository.ts`
- `src/infrastructure/supabase/mappers/*`
- `src/infrastructure/repositories/create-schedule-repository.ts`
- `src/components/onboarding/persistence-mode-step.tsx`

**Dependencias**

- Contrato Repository y Supabase.

**Tareas**

- Implementar el contrato completo.
- Mapear dominio a SQL.
- Obtener usuario desde sesión.
- Seleccionar modo local o nube en onboarding.
- Reutilizar los mismos casos de uso.

**Pruebas**

- Suite contractual contra memoria, Dexie y Supabase.
- Igualdad de semana efectiva.
- Cambio de modo sin contaminación.

**Criterios de aceptación**

- Los componentes no conocen el adaptador activo.
- Mismos flujos en local y nube.

**Riesgos o decisiones pendientes**

- Cambiar de modo no migra datos; debe explicarse al usuario.

**Cierre verificado**

- `CloudScheduleRepository` implementa las lecturas, escrituras, búsquedas,
  eliminaciones, settings, catálogos, clases base y cambios semanales mediante
  los mapeadores Supabase existentes.
- La composición selecciona local o cloud en una única frontera de
  infraestructura; la presentación y los casos de uso reciben únicamente el
  contrato `ScheduleRepository`.
- `getSnapshot` espera todas las lecturas y rechaza el resultado completo si
  falla una consulta. No se presenta como snapshot transaccional PostgreSQL.
- `saveWeeklyChange`, `deleteWeekChanges` y `reset` usan RPCs atómicas. El
  restablecimiento cloud toma el usuario exclusivamente desde `auth.uid()`, no
  acepta propiedad desde el navegador y revierte por completo ante una
  referencia inválida.
- Las pruebas del adaptador, mapeadores, factory y pgTAP verifican usuario
  autenticado, filtros por usuario, normalización de errores, reset atómico,
  aislamiento entre A y B y selección sin abrir el repository local durante el
  modo cloud.
- Cambiar de modo no migra datos ni mezcla bases; esta limitación queda
  comunicada en la interfaz y en el README.

## Fase 14 — Vitest y React Testing Library

**Objetivo**

Completar cobertura de dominio, casos de uso y componentes.

**Archivos creados o modificados**

- `vitest.config.ts`
- `src/test/setup.ts`
- `src/**/*.test.ts`
- `src/**/*.test.tsx`

**Dependencias**

- Vitest.
- React Testing Library.
- `@testing-library/user-event`.
- `@testing-library/jest-dom`.
- jsdom.

**Tareas**

- Cubrir solapamiento, colores y semana efectiva.
- Cubrir todos los cambios semanales.
- Cubrir restauración y horario base inmutable.
- Cubrir formularios y estados.
- Ejecutar suite contractual de repositories.

**Pruebas**

```bash
npm run test:run
npm run test:coverage
```

**Criterios de aceptación**

- Dominio y aplicación con cobertura de ramas críticas.
- Pruebas deterministas.

**Riesgos o decisiones pendientes**

- Probar resultados de dnd-kit, no detalles internos.

**Cierre verificado**

- La suite Vitest incluye dominio, aplicación, formularios, componentes,
  repositories local/cloud y composición.
- La cobertura global mantiene los umbrales de statements 90%, branches 85%,
  functions 90% y lines 90%; los archivos deliberadamente excluidos están
  declarados en `vitest.config.ts`.
- Las pruebas son deterministas y no dependen de datos persistidos del usuario.
- Playwright queda como la capa siguiente para comprobar flujos completos en
  desktop y dispositivos emulados; no se confunde con cobertura de componentes.
- Verificación final: `npm run test:run` aprobó 54 archivos y 436 pruebas;
  `npm run test:coverage` obtuvo 94.60% statements, 85.82% branches, 97.62%
  functions y 97.77% lines, sin modificar umbrales ni exclusiones.
- `npm run typecheck`, `npm run lint`, `npm run build` y `git diff --check`
  aprobaron al cierre de la fase.
- El setup de Vitest aporta un `localStorage` aislado en memoria para los
  workers de prueba. Evita que `@supabase/auth-js` active el almacenamiento
  experimental de Node, mantiene cada test independiente y elimina la
  advertencia `--localstorage-file` sin afectar la ejecución de producción.

## Fase 15 — Playwright desktop, Android e iOS

**Objetivo**

Comprobar flujos reales completos.

**Archivos creados o modificados**

- `playwright.config.ts`
- `e2e/fixtures/*`
- `e2e/local/*`
- `e2e/cloud/*`
- `e2e/accessibility/*`

**Dependencias**

- `@playwright/test`.
- Chromium, Firefox y WebKit.

**Tareas**

- Configurar desktop y dispositivos Pixel/iPhone.
- Probar CRUD, horario base y colores.
- Probar movimiento, cancelación y extraordinaria.
- Probar edición y eliminación individual.
- Probar restauración.
- Ejecutar local y nube con usuarios aislados.

**Pruebas**

```bash
npm run test:e2e
```

**Criterios de aceptación**

- Flujos críticos pasan en desktop y móvil.
- Trazas disponibles ante fallos.

**Riesgos o decisiones pendientes**

- La emulación no reemplaza una revisión final en dispositivos reales.

**Cierre verificado**

- Playwright ejecuta los flujos locales y cloud en Chromium, Firefox, WebKit,
  Pixel 5 e iPhone 13.
- La suite usa un único worker porque los casos cloud validan los mismos dos
  usuarios de Supabase local; cada prueba conserva su propio contexto de
  navegador y no existe competición por una sesión compartida.
- Los flujos cubren alta, edición y eliminación de horario base y catálogos,
  movimiento válido por DnD de teclado, bloqueo por solapamiento, creación,
  edición y eliminación de extraordinarias, cancelación y reversión,
  restauración semanal y aislamiento cloud entre usuarios.
- Verificación final: `npm run test:e2e` aprobó 55 pruebas en los cinco
  perfiles, con trace, captura y video disponibles ante fallos.

## Fase 16 — Accesibilidad, usabilidad y rendimiento

**Objetivo**

Endurecer la experiencia antes de desplegar.

**Archivos creados o modificados**

- Ajustes de componentes.
- `e2e/accessibility/*`
- `lighthouserc.*`

**Dependencias**

- `@axe-core/playwright`.
- Lighthouse CI.

**Tareas**

- Auditar teclado, foco, labels, diálogos y anuncios.
- Verificar que el color no sea la única identificación.
- Comprobar contraste calculado y zoom 200%.
- Revisar targets táctiles y scroll.
- Medir rendimiento y reducir JavaScript innecesario.

**Pruebas**

- axe.
- Lighthouse.
- Playwright móvil y horizontal.
- Revisión manual por teclado.

**Criterios de aceptación**

- Sin violaciones críticas o serias.
- Grilla usable en móvil.
- Accesibilidad ≥ 95 y rendimiento móvil ≥ 85 como objetivos.

**Riesgos o decisiones pendientes**

- La grilla semanal requiere scroll horizontal controlado en móvil.

**Cierre verificado**

- Se corrigió el contraste del estado hover primario y axe no detecta
  violaciones graves ni críticas WCAG A/AA en el selector de persistencia ni
  en el planificador protegido.
- Los diálogos controlados devuelven el foco al disparador correspondiente.
- La auditoría E2E valida etiquetas de tarjeta, región de anuncios DnD,
  contenido que no depende solo del color, zoom al 200 %, desplazamiento
  horizontal y controles de tarjeta de al menos 32 px.
- `npm run test:lighthouse` aprobó sobre la compilación de producción: mobile
  performance 89/100 y accessibility 100/100, ambos por encima de los
  objetivos 85 y 95.
- `npm run test:e2e` aprobó 70 pruebas en Chromium, Firefox, WebKit, Pixel 5
  e iPhone 13; trace, captura y video se conservan ante fallos.

## Fase 17 — CI, documentación y preparación de producción

**Objetivo**

Crear artefacto desplegable y documentación técnica y de usuario.

**Archivos creados o modificados**

- `.github/workflows/ci.yml`
- `.env.example`
- `next.config.ts`
- `ecosystem.config.cjs`
- `README.md`
- `docs/architecture.md`
- `docs/security.md`
- `docs/deployment.md`
- `docs/user-guide.md`

**Dependencias**

- GitHub Actions si se usa GitHub.

**Tareas**

- Configurar `output: "standalone"`.
- Automatizar lint, typecheck, tests y build.
- Documentar variables, Repository, cifrado y RLS.
- Crear manual de configuración, colores, horario base y cambios semanales.
- Documentar restauración, actualización, logs y recuperación.

**Pruebas**

- Pipeline desde checkout limpio.
- Arranque standalone.
- Revisión de documentación.

**Criterios de aceptación**

- Un tercero puede instalar, probar y usar la aplicación siguiendo la documentación.

**Riesgos o decisiones pendientes**

- Definir proveedor Git y secretos de CI.

**Cierre verificado**

- `next.config.ts` genera el artefacto `standalone` sin alterar los orígenes
  LAN de desarrollo. El build contiene `server.js`; la guía cubre la copia de
  `public` y `.next/static`, así como el arranque con Node o PM2.
- `.github/workflows/ci.yml` instala Node 24 desde `.nvmrc`, ejecuta `npm ci`,
  levanta y reinicia Supabase local para los flujos cloud, instala navegadores
  y aplica lint, typecheck, Vitest, Playwright, build y auditoría runtime.
- README y las guías de arquitectura, seguridad, despliegue y usuario explican
  la separación local/cloud, cifrado, RLS, variables públicas, catálogos,
  horario base, cambios semanales, restauración, actualización y diagnóstico.
- Validación local: `npm ci`, lint, typecheck, 54 archivos/436 pruebas Vitest,
  70 pruebas Playwright en Chromium, Firefox, WebKit, Pixel 5 e iPhone 13,
  build y `npm audit --omit=dev` aprobaron; `git diff --check` no reportó
  errores. El entorno de automatización negó abrir un socket de prueba para el
  servidor standalone con `EACCES`; el artefacto y el comando reproducible se
  verificaron hasta esa restricción del sandbox.

## Fase 18 — Despliegue principal: Vercel Hobby + Supabase Free

**Objetivo**

Desplegar con HTTPS administrado, operación reproducible y persistencia cloud
en Supabase. Vercel Hobby + Supabase Free es el camino principal; Oracle Cloud
Free queda como alternativa opcional de autohospedaje.

**Archivos creados o modificados**

- `docs/deployment.md`
- configuración del proyecto Vercel y de variables de entorno (no versionada)
- configuración de URL y redirecciones de Supabase Auth (no versionada)

**Dependencias**

- Proyecto Vercel Hobby conectado a la rama `main`.
- Proyecto Supabase Free con Auth, Postgres y RLS.
- Variables públicas `NEXT_PUBLIC_SUPABASE_URL` y
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` configuradas en Vercel para Production y
  Preview.
- Node.js 24 para desarrollo, CI y builds reproducibles.

**Tareas**

- Conectar Vercel al repositorio y fijar `main` como rama de producción.
- Configurar las dos variables públicas de Supabase en Vercel sin incorporar
  una clave de servicio al bundle.
- Aplicar las migraciones versionadas a Supabase y conservar RLS para todas las
  tablas de usuario.
- Configurar en Supabase Auth la Site URL y las Redirect URLs de producción y
  preview de Vercel.
- Publicar por HTTPS mediante un despliegue de Vercel y verificar la consulta
  pública, la edición autenticada y la persistencia desde otro dispositivo.
- Documentar promoción y rollback de despliegues de Vercel; las correcciones
  de esquema se realizan con nuevas migraciones, nunca reescribiendo una
  migración aplicada.
- Mantener los archivos de PM2, Nginx y Oracle solo como alternativa opcional
  de autohospedaje.

**Pruebas**

- Puerta de calidad desde un checkout limpio: lint, typecheck, Vitest, E2E y
  build.
- Comprobación HTTPS de la URL de producción de Vercel.
- Consulta pública del horario sin autenticación.
- Inicio de sesión, edición protegida y persistencia tras recargar.
- Dos cuentas de prueba que demuestren el aislamiento RLS.

**Criterios de aceptación**

- Aplicación pública por HTTPS en Vercel.
- Datos cloud persistentes en Supabase y protegidos por RLS.
- Sin `SUPABASE_SERVICE_ROLE_KEY` en el navegador, el repositorio ni variables
  públicas.
- Rollback de aplicación realizable desde Vercel y operación documentada.

**Riesgos o decisiones pendientes**

- La puerta de calidad no está cerrada mientras exista una prueba o validación
  fallida en la revisión actual.
- Vercel Hobby y Supabase Free tienen límites de cuota, suspensión por
  inactividad y condiciones de uso que deben revisarse antes de uso masivo o
  comercial.
- Oracle Cloud Free continúa disponible como alternativa, pero no bloquea este
  despliegue principal.

## Puerta de calidad acumulativa

Al cerrar cada fase deben ejecutarse los controles disponibles:

```bash
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run build
```

Los scripts de prueba se incorporarán cuando se instalen sus dependencias en las fases autorizadas. No se avanza si una comprobación disponible falla.

## Hitos comprobables

1. Repositorio y aplicación mínima ejecutable.
2. Prototipo responsive navegable.
3. CRUD, colores y Repository en memoria.
4. Grilla con horario base y cambios semanales completos.
5. Modo local persistente y cifrado.
6. Modo nube aislado por RLS.
7. Suites desktop y móvil completas.
8. Producción HTTPS documentada.
