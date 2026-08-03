# Planificador Docente

Aplicación web para organizar el horario base y los cambios de una semana
docente. Usa el mismo dominio y casos de uso con persistencia local cifrada
(Dexie + Web Crypto) o cloud (Supabase + RLS). El despliegue principal es
**Vercel Hobby + Supabase Free**: el horario publicado se consulta por HTTPS y
la edición cloud se protege con Supabase Auth.

## Stack actual

- Next.js 16 con App Router.
- React 19 y TypeScript estricto.
- Tailwind CSS 4.
- shadcn/ui sobre Radix UI.
- Lucide React.
- Vitest 4 y cobertura V8 para dominio, aplicación y contrato Repository.
- Dexie e IndexedDB para almacenamiento local cifrado.
- Supabase Auth y Postgres con RLS para almacenamiento cloud.
- Playwright, axe y Lighthouse CI para flujos, accesibilidad y rendimiento.

## Requisitos

- Node.js 24 LTS, definido en `.nvmrc` y `package.json`.
- npm.

## Primer inicio

```bash
npm ci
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
npm run test:e2e
npm run test:lighthouse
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
├── infrastructure/   Repositories en memoria, local cifrado y cloud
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
- [`docs/supabase-local.md`](docs/supabase-local.md): Supabase local con Rancher Desktop.
- [`docs/security.md`](docs/security.md): cifrado local, RLS y manejo seguro de variables.
- [`docs/user-guide.md`](docs/user-guide.md): uso de catálogos, horario base y planificador.
- [`docs/deployment.md`](docs/deployment.md): despliegue principal en Vercel + Supabase, verificación y rollback.

## Estado funcional

Están disponibles:

- portada a pantalla completa con horario efectivo de solo lectura y acceso discreto a edición protegida;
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
- persistencia local cifrada con desbloqueo por contraseña;
- modo cloud de producción con consulta pública del horario y edición autenticada;
- autenticación cloud mediante Supabase Auth;
- 54 archivos de pruebas unitarias y de componentes y 70 pruebas E2E en cinco perfiles;
- formularios de catálogo con React Hook Form y Zod, búsqueda, filtros,
  confirmación de eliminación y colores opcionales/heredados.

En modo local, los datos permanecen en IndexedDB cifrada y requieren la
contraseña local después de bloquear o recargar. Una contraseña perdida no
puede recuperarse. En modo cloud, la consulta del horario publicado no exige
inicio de sesión; la administración sí requiere una sesión Supabase y queda
aislada por RLS. Cambiar de modo no copia ni mezcla datos.

Para habilitar cloud se deben configurar `NEXT_PUBLIC_SUPABASE_URL` y
`NEXT_PUBLIC_SUPABASE_ANON_KEY`. En Vercel, ambas se cargan para los ámbitos
Production y Preview. Nunca se debe exponer `SUPABASE_SERVICE_ROLE_KEY`. El
desarrollo local de Supabase se documenta en `docs/supabase-local.md` y la
publicación en [`docs/deployment.md`](docs/deployment.md).

La cobertura global mantiene los umbrales configurados en `vitest.config.ts`.
Algunos componentes de composición y presentación quedan fuera de la
instrumentación global por decisión explícita; los flujos completos se
verifican mediante Playwright.

La máquina de desarrollo puede mostrar `EBADENGINE` si ejecuta Node 25. El
proyecto conserva deliberadamente Node.js 24 LTS en `.nvmrc` y `engines`.

## Validación y producción

La puerta de calidad local es:

```bash
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run build
```

El workflow de GitHub Actions ejecuta el mismo flujo desde un checkout limpio,
incluyendo Supabase local para E2E cloud. Vercel realiza el despliegue HTTPS de
la rama `main`; el artefacto standalone, PM2 y Nginx se conservan solo para la
alternativa opcional de autohospedaje. No se deben versionar secretos ni usar
la clave de servicio de Supabase en el navegador.
