# Seguimiento técnico

## Actualización del toolchain de lint

`npm audit` informa nueve vulnerabilidades altas transitivas de desarrollo por
`brace-expansion@1.1.16`, alcanzado desde `minimatch@3.1.5`. La cadena raíz es
`eslint@9.39.5` y también `eslint-config-next@16.2.11` a través de sus plugins.
`npm audit --omit=dev` informa cero vulnerabilidades, por lo que no existe
exposición conocida en el runtime ni en el bundle de producción.

Pendiente: evaluar la migración compatible a ESLint 10 y el reemplazo o
actualización coordinada de `eslint-config-next`, sus plugins y sus pares.
No ejecutar `npm audit fix --force` sin revisar la compatibilidad de reglas y
configuración. Al abordar la migración, repetir `npm run lint`, `npm run
typecheck`, `npm run test:run`, `npm run test:coverage`, `npm run build` y
`npm audit`.
