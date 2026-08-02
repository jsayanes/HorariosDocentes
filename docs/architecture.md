# Arquitectura

## Objetivo

Planificador Docente adopta una arquitectura por capas con dependencias
dirigidas hacia el núcleo. Next.js compone la aplicación, pero no define el
dominio ni la persistencia.

```text
src/
├── app/              Rutas, layouts y composición de Next.js
├── presentation/     Componentes y providers propios de la interfaz
├── components/ui/    Primitivas de shadcn/ui
├── design-system/    Tema y contratos visuales
├── application/      Casos de uso y orquestación
├── domain/           Entidades, reglas y puertos
├── infrastructure/   Adaptadores externos
├── config/           Configuración estática y feature flags
├── shared/           Utilidades transversales sin negocio
├── hooks/            Hooks reutilizables de presentación
├── types/            Tipos transversales
├── styles/           Tokens, base y compatibilidad visual
├── lib/              Integraciones utilitarias de terceros
└── assets/           Recursos procesados por el build
```

## Regla de dependencias

```text
app/presentation → application → domain
                         ↑
                  infrastructure
```

- `domain` no importa otras capas.
- `application` depende de contratos del dominio.
- `infrastructure` implementa contratos; no se importa desde componentes.
- `presentation` invoca casos de uso; no consulta persistencia directamente.
- `app` se limita a rutas, metadata, layouts y composición.

## Implementación actual

- `domain/shared` contiene `Result`, errores tipados, `Clock`, `IdGenerator` e
  IDs nominales.
- `domain/schedule/value-objects` contiene `DayOfWeek`, `LocalTime`,
  `TimeRange` y `WeekStart`.
- `domain/schedule` contiene la unión discriminada `WeeklyChange`, precedencia
  de colores, cálculo puro de semana efectiva y solapamiento semiabierto.
- `domain/schedule/repository.ts` define `ScheduleRepository`.
- `application/schedule/use-cases` contiene CRUD, horario base, semana efectiva,
  movimientos, cancelaciones, extras, edición, eliminación y restauración.
- `application/schedule/schedule-application.ts` es una fachada delgada para
  la presentación; no contiene reglas de negocio.
- `infrastructure/memory`, `infrastructure/persistence/local` e
  `infrastructure/supabase` implementan el mismo contrato para pruebas,
  almacenamiento local cifrado y nube con RLS, respectivamente.
- `config/client-schedule-composition.ts` compone el repository activo,
  reloj, generadores y sesión de cliente sin filtrarlos a la interfaz.
- `presentation/features` agrupa dashboard, catálogos y planificación.
- `presentation/features/catalogs` contiene schemas de entrada, el CRUD
  compartido y un selector de color reutilizable; la presentación continúa
  llamando exclusivamente a la fachada de aplicación.
- `test/fixtures` contiene datos realistas, pero la presentación nunca los
  importa directamente.

La composición de cliente elige una única implementación de
`ScheduleRepository` después de la selección inicial: local cifrado o cloud.
En local usa `EncryptedDexieScheduleRepository` y una clave residente sólo en
memoria; en cloud usa `CloudScheduleRepository` junto con la sesión de
Supabase Auth. Los componentes consumen la misma fachada/casos de uso y no
contienen condicionales sobre el adaptador. Cambiar de modo no migra ni mezcla
datos.

`getSnapshot` es atómico para el repository local. En cloud coordina todas las
lecturas necesarias y falla completo si alguna consulta falla, pero no pretende
ser un snapshot transaccional de PostgreSQL entre varias consultas.

## Política de errores

Las validaciones esperables devuelven `Result<T, DomainError>`. Los códigos son
estables (`VALIDATION_ERROR`, `NOT_FOUND`, `REFERENCE_CONFLICT`,
`SCHEDULE_OVERLAP`, `REPOSITORY_ERROR`). Las excepciones de infraestructura se
capturan en la frontera de aplicación y se convierten en `RepositoryError`.

## Dependencias temporales y generación

Los casos de uso reciben `Clock` e `IdGenerator`; no llaman directamente a
`new Date()` ni `crypto.randomUUID()`. Producción usa implementaciones del
sistema y las pruebas usan versiones deterministas.

## Configuración transversal

- `config/constants.ts`: identidad y constantes globales de UI.
- `config/routes.ts`: rutas canónicas.
- `config/colors.ts`: temas admitidos y referencias semánticas.
- `config/client-schedule-composition.ts`: crea la composición local cifrada o
  cloud a través de la factoría de repositories.
- `config/environment.ts`: descripción segura del entorno.
- `shared/logging/logger.ts`: único punto autorizado para logging.

## Escalabilidad

- Organizar nuevas pantallas por feature dentro de `presentation`.
- Evitar archivos índice globales que oculten dependencias o generen ciclos.
- Cargar módulos pesados con `dynamic import` solo cuando la medición lo
  justifique.
- Aplicar `memo`, `useMemo` o `useCallback` únicamente después de identificar
  renders costosos o contratos de identidad necesarios.
