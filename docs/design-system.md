# Design system

## Dirección visual

La interfaz toma como referencia un cuaderno de planificación profesional:
fondo frío de papel, tinta azul profunda y un azul de acción nítido. La banda
semanal es el elemento distintivo. El resto del sistema se mantiene sobrio para
favorecer lectura y densidad.

## Tokens

La fuente de verdad es `src/styles/tokens.css`.

### Color

Los componentes consumen nombres semánticos:

- Superficies: `background`, `card`, `popover`, `sidebar`.
- Texto: `foreground` y variantes `*-foreground`.
- Acción: `primary`, `secondary`, `accent`.
- Estado: `success`, `warning`, `destructive`.
- Estructura: `border`, `input`, `ring`.

Los valores literales solo pueden existir en la definición de un tema. No deben
aparecer en componentes de producto.

### Tipografía

- Familia única: Geist.
- `font-sans` y `font-mono` resuelven a Geist para evitar familias paralelas.
- Encabezados: escala Tailwind y pesos semibold/bold.
- Datos y captions: tokens `text-caption` y `tracking-overline`.

### Espaciado y tamaños

- Usar la escala estándar de Tailwind.
- `px-page` controla el margen horizontal de páginas.
- `max-w-app`, `app-shell-grid`, `min-w-schedule-preview` y
  `min-h-placeholder` representan decisiones estructurales compartidas.
- `min-w-schedule-board`, `min-h-schedule-cell` y `schedule-board-grid`
  definen la geometría estable de la grilla semanal.
- Todo control táctil debe medir al menos 44×44 px.

### Radios y sombras

- Radios derivados del token base `--radius`.
- `shadow-card` para superficies ordinarias.
- `shadow-float` para elementos con mayor elevación.
- No crear sombras ad hoc dentro de componentes de producto.

## Componentes

- `components/ui` conserva las primitivas instaladas desde shadcn/ui.
- Las variantes de producto se componen en `presentation`; no se duplican
  primitivas.
- Botones, inputs, selects, diálogos y acciones táctiles mantienen 44 px.
- Cards y badges comunican jerarquía y estado, nunca decoración sin significado.
- Tablas, grids y formularios futuros deben componerse con tokens y estados
  documentados en `docs/ui.md`.

## Color de clases

Los colores configurados por el usuario son datos de dominio y pueden llegar
como valores hexadecimales. La resolución respeta:

`clase > grupo > materia > institución > predeterminado`.

El texto se calcula automáticamente según la luminancia. Cada tarjeta mantiene
además identificación textual completa, por lo que el color nunca es la única
señal.

La paleta sugerida para los catálogos vive en `ColorPickerField`. El componente
permite preset, selector nativo, hexadecimal, vista previa con contraste
automático y retorno a color heredado; nunca reimplementa la precedencia del
dominio.

## Tema

`ThemeProvider` expone un contrato estable y aplica `data-theme`. Solo existe
`light`; no se implementó modo oscuro. Un tema futuro deberá:

1. Añadir su nombre a `SUPPORTED_THEMES`.
2. Definir el bloque de tokens correspondiente.
3. Incorporar una preferencia explícita y accesible.

## Iconografía

Lucide React es la única biblioteca permitida. No incorporar SVG manual,
emojis como iconos de interfaz ni otra colección.
