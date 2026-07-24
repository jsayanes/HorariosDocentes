# Dominio del planificador

## Modelo

El núcleo define `AcademicYear`, `Location`, `Institution`, `Subject`,
`StudentGroup`, `TimeSlot`, `BaseClass` y `WeeklyChange`. Sus IDs son branded
types incompatibles entre sí. No existen campos de vigencia.

`WeeklyChange` es una unión discriminada:

- `move`: referencia una clase base y define día/franja de destino;
- `cancellation`: oculta una clase base solo en la semana;
- `extra`: contiene los datos de una clase extraordinaria semanal.

Una clase base nunca se reescribe como consecuencia de estas operaciones.

## Value objects

- `DayOfWeek`: solo `monday` a `sunday`.
- `LocalTime`: cadena validada `HH:mm`.
- `TimeRange`: inicio y fin válidos con `end > start`.
- `WeekStart`: fecha `YYYY-MM-DD` normalizada al lunes.

## Intervalos y solapamiento

Los intervalos son semiabiertos `[inicio, fin)`. La fórmula única es:

```text
inicioA < finB && inicioB < finA
```

Solo se comparan clases del mismo día. Se excluye la propia clase al editar o
mover. El resultado incluye ID conflictivo y ambos rangos. No existen reglas de
distancia, localidad ni traslado.

## Semana efectiva

`buildEffectiveWeek` filtra el horario base por año, selecciona cambios de la
semana, aplica el último movimiento/cancelación de cada clase y agrega extras.
Devuelve el origen `base`, `moved` o `extra`, referencias de trazabilidad y
cancelaciones separadas. Es pura y no modifica entradas.

## Errores y Result

Los errores previstos se representan con `Result<T, DomainError>`. La jerarquía
incluye `ValidationError`, `NotFoundError`, `ConflictError`,
`ScheduleOverlapError` y `RepositoryError`. El código, no el texto, identifica
el tipo de fallo.

## Reloj e IDs

`Clock` e `IdGenerator<TId>` son puertos inyectados. `SystemClock` y
`CryptoIdGenerator` son implementaciones reales; `MemoryClock` y
`MemoryIdGenerator` permiten pruebas deterministas.

## Casos de uso y Repository

Los casos de uso cubren CRUD de catálogos, CRUD de clases base, lectura de
semana efectiva, movimiento, cancelación, extra, actualización, eliminación y
restauración. `ScheduleRepository` expone operaciones tipadas por agregado y
consultas por año/semana, sin tipos de UI, Dexie o Supabase.

`deleteWeekChanges` es la frontera atómica de restauración. Los adaptadores
futuros deben implementar el mismo contrato sin mover reglas de negocio fuera
de aplicación/dominio.
