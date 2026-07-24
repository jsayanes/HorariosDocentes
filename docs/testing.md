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

`MemoryScheduleRepository` ejecuta actualmente esta suite. En fases futuras
`LocalScheduleRepository` y `CloudScheduleRepository` deben ejecutar la misma
suite, además de las pruebas específicas de IndexedDB y RLS.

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
