# Planificador Docente

Aplicación web para organizar el horario base y los cambios de una semana
docente. Incluye un prototipo navegable respaldado por el dominio definitivo,
casos de uso y un Repository en memoria, todavía sin persistencia real.

## Stack actual

- Next.js 16 con App Router.
- React 19 y TypeScript estricto.
- Tailwind CSS 4.
- shadcn/ui sobre Radix UI.
- Lucide React.
- Vitest 4 y cobertura V8 para dominio, aplicación y contrato Repository.

## Requisitos

- Node.js 24 LTS, definido en `.nvmrc` y `package.json`.
- npm.

## Primer inicio

```bash
npm install
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:run
npm run test:coverage
npm run build
npm run start
```

## Estructura

```text
src/
├── app/              Rutas y composición de Next.js
├── presentation/     Componentes y providers de producto
├── components/ui/    Primitivas shadcn/ui
├── design-system/    Tema y contratos visuales
├── application/      Casos de uso y fachada de composición
├── domain/           Entidades, value objects, reglas y puertos
├── infrastructure/   Repository en memoria
├── config/           Rutas, flags y configuración
├── shared/           Infraestructura transversal
├── hooks/
├── types/
├── styles/
├── lib/
└── assets/
```

Las responsabilidades y reglas de dependencia están en
[`docs/architecture.md`](docs/architecture.md).

## Documentación

- [`AGENTS.md`](AGENTS.md): requisitos obligatorios de producto e implementación.
- [`PLAN.md`](PLAN.md): fases aprobadas y estado de ejecución.
- [`docs/architecture.md`](docs/architecture.md): límites de capas.
- [`docs/design-system.md`](docs/design-system.md): tokens y lenguaje visual.
- [`docs/coding-guidelines.md`](docs/coding-guidelines.md): convenciones.
- [`docs/ui.md`](docs/ui.md): patrones de interfaz y estados.
- [`docs/domain.md`](docs/domain.md): modelo, semana efectiva y errores.
- [`docs/testing.md`](docs/testing.md): estrategia y contrato Repository.

## Estado funcional

Las fases 4 y 5 mantienen activas las flags `prototype`, `mockRepository` y
`weeklyOverrides`. Están disponibles:

- dashboard alimentado desde la capa de aplicación;
- grilla semanal de lunes a domingo y horario base;
- movimientos, cancelaciones y clases extraordinarias simuladas;
- restauración completa de una semana;
- CRUD en memoria de años lectivos, localidades, instituciones, materias,
  grupos y franjas horarias;
- precedencia de color por clase, grupo, materia e institución.
- validación definitiva por intervalos semiabiertos;
- errores de dominio tipados y resultados discriminados;
- semana efectiva pura con trazabilidad de origen;
- 68 pruebas unitarias/contractuales con umbrales de cobertura.
- formularios de catálogo con React Hook Form y Zod, búsqueda, filtros,
  confirmación de eliminación y colores opcionales/heredados.

Los datos se reinician al recargar la aplicación. No se usa `localStorage`,
IndexedDB, Dexie, Supabase, autenticación ni cifrado. El arrastre con dnd-kit
pertenece a una fase posterior.

La máquina de desarrollo puede mostrar `EBADENGINE` si ejecuta Node 25. El
proyecto conserva deliberadamente Node.js 24 LTS en `.nvmrc` y `engines`.
