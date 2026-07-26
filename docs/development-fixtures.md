# Fixtures internas de desarrollo

En `next dev` se pueden abrir escenarios deterministas para revisión visual sin
persistir cambios ni alterar contratos de dominio:

- `/horario-base?fixture=empty-base`: horario base sin clases.
- `/planificador?fixture=empty-week`: semana efectiva sin clases.
- `/planificador?fixture=empty-overrides`: horario base poblado y panel sin cambios.

Los parámetros se ignoran fuera de `NODE_ENV=development`.

## Diagnóstico de arrastrar y soltar

En desarrollo, `/planificador?dnd-debug=1` muestra un panel temporal con el ID
de origen, el destino actual, el último destino final y el resultado de la
operación (`dragging`, `saving`, `success`, `overlap`, `repository-error` o
`cancelled`). Sirve para interpretar el recorrido de una interacción DnD y no
se renderiza en producción.
