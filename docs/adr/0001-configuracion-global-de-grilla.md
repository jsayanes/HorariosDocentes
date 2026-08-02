# ADR 0001: configuración global de grilla por modo de persistencia

## Contexto

La aplicación ya modela franjas con identidad estable, turno, etiqueta, inicio, fin, orden y estado activo. También persiste los días visibles mediante `ScheduleGridSettings`. Las clases referencian una franja, no una posición visual.

No existe todavía un requisito funcional que asigne calendarios distintos a instituciones diferentes. Agregar perfiles institucionales ahora implicaría nuevas entidades, migraciones Dexie y Supabase, RLS, mapeadores y una resolución explícita para las clases que referencien franjas de un perfil eliminado.

## Decisión

Se mantiene una única configuración funcional de grilla por usuario y por modo de persistencia:

- `ScheduleGridSettings.activeDays` determina los días visibles y su orden canónico.
- `TimeSlot` determina las franjas activas, turnos, horas y orden.
- La grilla recibe ambas colecciones desde la aplicación y calcula su estructura visual dinámicamente.
- La configuración visual personal se mantendrá separada de estas reglas funcionales en el bloque de preferencias.

## Alternativas evaluadas

1. **Perfil único global (elegida).** Mantiene la paridad actual entre memoria, local cifrado y nube sin migrar datos ni añadir reglas de resolución.
2. **Perfiles de grilla por institución.** Útil cuando una persona docente usa calendarios incompatibles por institución, pero requiere un cambio de dominio y esquema explícito que no está justificado por los datos actuales.

## Consecuencias

- No se introduce una migración de esquema en este bloque.
- Ningún día, turno o altura visual es fuente de verdad: solo `ScheduleGridSettings` y `TimeSlot`.
- El CSS de la grilla usa la cantidad real de días activos, sin una cantidad fija de columnas.
- Una futura asociación institución-perfil deberá crear una ADR nueva, migraciones de ambos adaptadores, RLS y una política explícita para franjas referenciadas.
