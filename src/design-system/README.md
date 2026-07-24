# Design system

La implementación visual se divide en:

- `src/components/ui`: primitivas de shadcn/ui adaptadas al proyecto.
- `src/design-system/theme`: contrato y proveedor de tema.
- `src/styles/tokens.css`: valores y tokens semánticos.
- `src/styles/base.css`: reglas globales mínimas.
- `src/styles/shadcn.css`: variantes requeridas por shadcn/ui.

Los componentes de producto consumen tokens semánticos; no deben introducir
colores literales ni crear escalas paralelas de spacing, radios o sombras.
