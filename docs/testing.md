# Pruebas del núcleo

## Herramientas y comandos

Vitest ejecuta en entorno Node y usa cobertura V8:

```bash
npm run test
npm run test:run
npm run test:coverage
```

Los umbrales globales del núcleo son 90% para líneas, funciones y statements,
y 85% para ramas.

## Alcance

- `LocalTime`, `TimeRange`, `WeekStart` y días canónicos.
- Intervalos adyacentes, parciales, contenidos e idénticos.
- Solapamiento por día, autoexclusión, clases movidas y colección vacía.
- Semana efectiva, aislamiento semanal, cancelación, movimiento, extra,
  referencias inválidas, colores e inmutabilidad.
- CRUD, integridad referencial, errores tipados y fallos del Repository.
- Crear/editar/eliminar horario base y cambios semanales; restauración.

## Contrato Repository

`src/test/contracts/schedule-repository.contract.ts` exporta
`scheduleRepositoryContract`. Verifica aislamiento de snapshots, upsert,
delete, filtrado semanal, restauración sin tocar clases base y reset clonado.

`MemoryScheduleRepository` y `DexieScheduleRepository` ejecutan esta suite.
`CloudScheduleRepository` verifica el mismo comportamiento común mediante sus
pruebas de adapter y RPC, incluyendo reset atómico; las garantías de RLS y de
transacción se comprueban contra Supabase local con pgTAP.

## Cierre de Fase 14

La suite actual contiene 54 archivos y 436 pruebas aprobadas. La cobertura
global de Vitest es 94.60% de statements, 85.82% de branches, 97.62% de
functions y 97.77% de lines; mantiene los umbrales configurados de 90%, 85%,
90% y 90%, respectivamente, sin reducirlos.

El setup de Vitest instala un `localStorage` en memoria y lo limpia después de
cada prueba. De ese modo `@supabase/auth-js` no consulta el `localStorage`
experimental de Node dentro de los workers: no hay estado de autenticación
compartido ni advertencias de `--localstorage-file`, y el navegador de la
aplicación conserva su almacenamiento real en producción.

## Cierre de Fase 15

`npm run test:e2e` ejecuta Playwright en Chromium, Firefox, WebKit, Pixel 5 e
iPhone 13. La última ejecución aprobó 55 pruebas: onboarding local, CRUD de
catálogos y horario base, visibilidad de fin de semana, movimiento por DnD de
teclado, solapamiento bloqueado, cancelación y reversión, clases
extraordinarias, restauración semanal y aislamiento de catálogos cloud por
usuario.

La suite usa un único worker deliberadamente: los dos usuarios de Supabase
local se reutilizan para comprobar RLS y los contextos de navegador siguen
aislados. Esto evita una carrera de autenticación local sin introducir reintentos
ni esperas arbitrarias. Ante fallos Playwright conserva trace, captura y video.

## Cierre de Fase 16

Se agregó `@axe-core/playwright` y `e2e/accessibility/accessibility.spec.ts`.
La auditoría verifica WCAG A/AA sin violaciones graves o críticas en el
selector de modo y el planificador local protegido. También comprueba foco al
cerrar el diálogo, etiquetas completas de tarjetas, región viva de DnD, zoom
al 200 %, scroll horizontal y controles compactos de al menos 32 px.

`npm run test:lighthouse` ejecuta Lighthouse CI contra la compilación de
producción con emulación móvil. El último resultado fue performance 89/100 y
accessibility 100/100; el comando exige como mínimo 85 y 95. Los informes se
guardan localmente en `.lighthouseci/` y no se publican ni requieren secretos.

La última matriz Playwright aprobó 70 pruebas en Chromium, Firefox, WebKit,
Pixel 5 e iPhone 13.

## Verificación final de Fase 4

La puerta de calidad se ejecutó con 68 pruebas aprobadas. La cobertura global
fue 93.55% de statements, 85.80% de ramas, 97.33% de funciones y 98.59% de
líneas; supera los umbrales definidos sin reducirlos.

El recorrido manual verificó la confirmación de restauración, cancelación sin
cambios, fallo simulado sin pérdida de estado, restauración de movimientos,
cancelaciones y extras, conservación del horario base y deshabilitación del
botón cuando la semana no contiene cambios. También se recorrieron todas las
rutas disponibles sin errores ni advertencias de consola.

## Verificación de Fase 5

Se añadieron pruebas de schemas Zod para normalización, obligatoriedad, horas,
rangos y colores, además de una prueba de interacción para `ColorPickerField`.
La suite total contiene 73 pruebas. Las pruebas de presentación usan jsdom y
Testing Library; los umbrales del núcleo permanecen sin cambios.
