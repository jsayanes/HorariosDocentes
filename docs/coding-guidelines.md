# Convenciones de desarrollo

## Nomenclatura

- Archivos y carpetas: `kebab-case`.
- Componentes y tipos: `PascalCase`.
- Funciones, variables y hooks: `camelCase`; hooks con prefijo `use`.
- Constantes globales: `UPPER_SNAKE_CASE`.
- Booleanos: nombres afirmativos como `isLoading`, `hasChanges`.

## Imports

1. React/Next y paquetes externos.
2. Alias internos `@/`.
3. Imports relativos de la misma carpeta.
4. Tipos con `import type` cuando sea posible.

Usar `@/*` para cruzar límites de carpetas. Evitar imports profundos hacia
detalles internos de otra capa.

## React y Next.js

- Todo componente es Server Component por defecto.
- Agregar `"use client"` solamente por estado, efectos, contexto o APIs del
  navegador.
- Mantener providers cliente tan profundos como sea razonable.
- No consultar infraestructura desde componentes.
- Props pequeñas y explícitas; los tipos locales viven junto al componente.
- Los formularios de presentación usan React Hook Form y Zod; los schemas
  validan forma y normalización de entrada, nunca reglas de negocio o acceso
  al Repository.

## Organización

- `app`: composición y rutas.
- `presentation`: interfaz propia de producto.
- `components/ui`: primitivas shadcn/ui.
- `application`: casos de uso.
- `domain`: reglas puras y contratos.
- `infrastructure`: adaptadores.
- `shared`: utilidades sin semántica de negocio.

## Estilos

- Usar tokens semánticos y la escala de Tailwind.
- No introducir colores literales en TSX.
- Los valores arbitrarios requieren un token compartido o una justificación en
  el design system.
- El color nunca es la única forma de identificar información.
- Mantener foco visible, contraste y objetivos táctiles mínimos de 44 px.

## Logging

- No usar `console.*` fuera de `shared/logging/logger.ts`.
- Registrar mensajes breves y contexto estructurado.
- No registrar secretos, contraseñas, claves, tokens ni datos cifrados.

## Performance

- Medir antes de optimizar.
- Usar lazy loading o imports dinámicos para módulos realmente pesados.
- Usar memoización solo cuando exista un costo medido o un contrato de
  identidad que lo requiera.

## Calidad

Antes de entregar una fase:

```bash
npm run lint
npm run typecheck
npm run test:run
npm run test:coverage
npm run build
```

## Dominio y casos de uso

- Las reglas retornan `Result` para errores esperables; no comparar mensajes.
- Usar el código estable de `DomainError` y conservar detalles útiles.
- Horas y semanas entran al núcleo mediante `LocalTime` y `WeekStart`.
- Aplicar una sola fórmula de solapamiento en `domain/schedule/overlap.ts`.
- Los casos de uso reciben `Clock`, `IdGenerator` y `ScheduleRepository`.
- No crear IDs ni timestamps directamente dentro de casos de uso.
- Todo adaptador nuevo debe clonar/mapear sus datos y ejecutar la suite
  `scheduleRepositoryContract`.
