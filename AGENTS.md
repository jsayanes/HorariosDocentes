# Planificador Docente — Guía de producto e implementación

Este documento es la fuente de verdad para diseñar, implementar, probar y desplegar **Planificador Docente**. Toda contribución debe respetar las decisiones funcionales, técnicas y de alcance que se describen aquí.

## 1. Producto

Planificador Docente es una aplicación web para que una persona docente:

- Configure instituciones, materias, grupos y franjas horarias.
- Mantenga un horario semanal base.
- Consulte una semana concreta.
- Reorganice temporalmente esa semana mediante arrastrar y soltar.
- Restaure la semana para descartar sus cambios y volver al horario base.
- Elija entre persistencia exclusivamente local o persistencia en la nube.

### 1.1 Regla dura única

> **Está prohibido que dos clases del docente se solapen.**

Esta es la única regla dura de negocio. Si una operación genera un solapamiento, debe bloquearse y no debe persistirse ningún cambio parcial.

Los intervalos se consideran semiabiertos: `[inicio, fin)`. Por lo tanto, una clase que termina a las 10:00 y otra que comienza a las 10:00 **no** se solapan.

Quedan explícitamente fuera de alcance:

- Alertas, advertencias o cálculos por traslados entre instituciones.
- Distancias, tiempos de viaje, mapas o geolocalización.
- Fechas de vigencia, rangos de validez o versionado temporal del horario base.
- Reglas duras adicionales a la prohibición de solapamiento.
- Sincronización automática entre el modo local y el modo nube.

Los campos `createdAt` y `updatedAt` son metadatos de auditoría técnica; no representan vigencia.

## 2. Experiencia de usuario

### 2.1 Grilla semanal

La pantalla principal muestra una grilla semanal con:

- Siete columnas, una por cada día de lunes a domingo.
- Una primera columna fija con las etiquetas horarias.
- Filas generadas desde las franjas horarias configurables por el usuario.
- Encabezado con la semana seleccionada, navegación a semana anterior/siguiente y acceso a la semana actual.
- Diseño horizontal con desplazamiento controlado en pantallas pequeñas; no ocultar días ni perder información.
- Estados visibles de carga, vacío, error, almacenamiento local bloqueado y sesión de nube expirada.

Cada celda representa la combinación de un día y una franja. Debe ser una zona de destino de `dnd-kit`.

### 2.2 Tarjetas de clase

Cada clase se representa mediante una tarjeta arrastrable que muestra, como mínimo:

1. Grupo.
2. Materia.
3. Institución.

La materia o institución puede aportar un color estable, pero el color nunca debe ser la única forma de comunicar información. Las tarjetas deben tener contraste suficiente, foco visible, etiquetas accesibles y un asa de arrastre reconocible.

### 2.3 Arrastrar y soltar con dnd-kit

Implementar el flujo con:

- `DndContext`.
- `PointerSensor` con una distancia mínima de activación para evitar arrastres accidentales.
- `KeyboardSensor` para operar con teclado.
- `SortableContext` cuando haya más de una tarjeta ordenable en una zona.
- `useDraggable`/`useSortable` para las tarjetas.
- `useDroppable` para las celdas.
- `DragOverlay` para que la tarjeta original no altere el layout durante el arrastre.
- Anuncios accesibles para inicio, movimiento, éxito y bloqueo.

El identificador del destino debe codificar de manera inequívoca `diaSemana` y `franjaId`. No inferir el destino desde coordenadas visuales.

Flujo obligatorio de `onDragEnd`:

1. Resolver la clase de origen y la celda de destino.
2. Si no hay destino o el destino es igual al origen efectivo, finalizar sin escribir.
3. Construir el candidato con el nuevo día y la nueva franja.
4. Excluir la propia clase de la colección contra la que se compara.
5. Ejecutar la validación pura de solapamiento sobre todas las clases efectivas de la semana.
6. Si existe solapamiento:
   - Cancelar el cambio.
   - Conservar la tarjeta en su posición anterior.
   - No crear ni modificar el override.
   - Mostrar un mensaje accesible, por ejemplo: “No se puede mover: el horario se superpone con otra clase”.
7. Si no existe solapamiento:
   - Crear o reemplazar el override de esa clase para la semana.
   - Actualizar la interfaz cuando la escritura haya finalizado correctamente.
   - Informar el movimiento mediante una región `aria-live`.

La validación visual nunca reemplaza la validación del caso de uso antes de persistir.

### 2.4 Restaurar semana

La vista semanal debe incluir el botón **Restaurar semana**.

- Debe abrir un diálogo de confirmación de shadcn/ui.
- La confirmación debe indicar claramente qué semana se restaurará.
- Al confirmar, debe eliminar en una única operación todos los `OverrideSemanal` cuyo `weekStart` corresponda a la semana seleccionada y al usuario actual.
- Tras eliminar los overrides, debe recalcularse la semana efectiva desde `ClaseBase`.
- No se eliminan clases base, franjas ni catálogos.
- Si no hay overrides, el botón puede quedar deshabilitado.
- Si la operación falla, la vista debe conservar su estado previo y ofrecer reintento.

## 3. Tecnologías obligatorias

- **Next.js** con App Router.
- **React**.
- **TypeScript** con `strict: true`.
- **Tailwind CSS**.
- **shadcn/ui** para componentes base accesibles.
- **dnd-kit** para arrastrar y soltar.
- **IndexedDB + Dexie** para persistencia local.
- **Web Crypto API** para derivación de clave y cifrado local.
- **Supabase Auth** para autenticación en modo nube.
- **Supabase Postgres** con Row Level Security.
- **Vitest** para pruebas unitarias.
- **React Testing Library** y `@testing-library/user-event` para componentes.
- **Playwright** para pruebas de extremo a extremo.
- **Vercel Hobby + Supabase Free** como despliegue principal de producción. **Oracle Cloud Free VM Ubuntu**, **Node.js**, **PM2**, **systemd**, **Nginx** y **Certbot** quedan documentados como alternativa de autohospedaje, no como requisito para publicar el producto.

Usar versiones estables actuales compatibles entre sí. Fijar la versión de Node.js en `package.json` mediante `engines` y en un archivo `.nvmrc`; para el despliegue definido aquí, usar Node.js 24 LTS.

## 4. Arquitectura

La aplicación debe aplicar arquitectura por capas y depender de abstracciones desde el dominio hacia la infraestructura.

```text
src/
├── app/                      # Rutas, layouts y composición de Next.js
├── components/
│   ├── ui/                   # Componentes generados/adaptados de shadcn/ui
│   └── schedule/             # Grilla, tarjetas, toolbar y diálogos
├── domain/
│   ├── entities/             # Entidades y tipos del negocio
│   ├── repositories/         # Contratos sin dependencias de infraestructura
│   └── schedule/             # Solapamiento y cálculo de semana efectiva
├── application/
│   ├── use-cases/            # Mover clase, restaurar semana, CRUD
│   └── services/             # Orquestación sin detalles de persistencia
├── infrastructure/
│   ├── local/                # Dexie, cifrado y LocalScheduleRepository
│   ├── supabase/             # Clientes y CloudScheduleRepository
│   └── repositories/         # Factoría de repository
├── hooks/
├── lib/
└── test/

supabase/
├── migrations/
└── seed.sql

e2e/
```

### 4.1 Responsabilidades

- **Presentación:** renderizar estado y traducir eventos del usuario a casos de uso.
- **Aplicación:** coordinar lectura, validación y escritura.
- **Dominio:** contener entidades, reglas y funciones puras.
- **Repository:** abstraer persistencia sin exponer tipos de Dexie o Supabase.
- **Infraestructura:** convertir entidades a registros locales o filas SQL.

Los componentes React no deben consultar Dexie ni Supabase directamente.

### 4.2 Contrato repository

Definir un contrato equivalente a:

```ts
export interface ScheduleRepository {
  getProfile(): Promise<Perfil | null>;
  saveProfile(profile: Perfil): Promise<void>;

  listInstitutions(): Promise<Institucion[]>;
  saveInstitution(value: Institucion): Promise<void>;
  deleteInstitution(id: string): Promise<void>;

  listSubjects(): Promise<Materia[]>;
  saveSubject(value: Materia): Promise<void>;
  deleteSubject(id: string): Promise<void>;

  listGroups(): Promise<Grupo[]>;
  saveGroup(value: Grupo): Promise<void>;
  deleteGroup(id: string): Promise<void>;

  listTimeSlots(): Promise<FranjaHoraria[]>;
  saveTimeSlot(value: FranjaHoraria): Promise<void>;
  deleteTimeSlot(id: string): Promise<void>;

  listBaseClasses(): Promise<ClaseBase[]>;
  saveBaseClass(value: ClaseBase): Promise<void>;
  deleteBaseClass(id: string): Promise<void>;

  listWeekOverrides(weekStart: string): Promise<OverrideSemanal[]>;
  saveWeekOverride(value: OverrideSemanal): Promise<void>;
  deleteWeekOverrides(weekStart: string): Promise<void>;

  getEffectiveWeek(weekStart: string): Promise<ClaseEfectiva[]>;
}
```

Crear dos implementaciones:

- `LocalScheduleRepository`: Dexie + Web Crypto.
- `CloudScheduleRepository`: Supabase Auth + Postgres con RLS.

Una factoría recibe el modo de persistencia ya elegido y entrega el repository:

```ts
export type PersistenceMode = "local" | "cloud";

export function createScheduleRepository(
  mode: PersistenceMode,
): ScheduleRepository;
```

No propagar condicionales `local/cloud` por los componentes. No copiar datos de un modo al otro de forma implícita.

### 4.3 Casos de uso esenciales

- `GetEffectiveWeek`: combina horario base y overrides de la semana.
- `MoveClassInWeek`: arma el candidato, valida solapamiento y persiste el override.
- `RestoreWeek`: elimina todos los overrides de la semana.
- CRUD de instituciones, materias, grupos, franjas y clases base.

`MoveClassInWeek` debe devolver un resultado discriminado, no usar excepciones para un conflicto esperado:

```ts
type MoveClassResult =
  | { ok: true; effectiveClass: ClaseEfectiva }
  | { ok: false; reason: "OVERLAP"; conflictingClassId: string };
```

## 5. Entidades mínimas

Usar identificadores UUID como `string`. En nube, `userId` es el UUID de `auth.users`; en local, es el identificador del perfil local. Guardar fechas técnicas en ISO 8601 UTC.

```ts
type Perfil = {
  id: string;
  nombre: string;
  modoPersistencia: "local" | "cloud";
  createdAt: string;
  updatedAt: string;
};

type Institucion = {
  id: string;
  userId: string;
  nombre: string;
  color: string;
  createdAt: string;
  updatedAt: string;
};

type Materia = {
  id: string;
  userId: string;
  nombre: string;
  color: string;
  createdAt: string;
  updatedAt: string;
};

type Grupo = {
  id: string;
  userId: string;
  nombre: string;
  createdAt: string;
  updatedAt: string;
};

type FranjaHoraria = {
  id: string;
  userId: string;
  etiqueta: string;
  horaInicio: string; // HH:mm
  horaFin: string;    // HH:mm
  orden: number;
};

type DiaSemana =
  | "lunes"
  | "martes"
  | "miercoles"
  | "jueves"
  | "viernes"
  | "sabado"
  | "domingo";

type ClaseBase = {
  id: string;
  userId: string;
  diaSemana: DiaSemana;
  franjaId: string;
  grupoId: string;
  materiaId: string;
  institucionId: string;
  createdAt: string;
  updatedAt: string;
};

type OverrideSemanal = {
  id: string;
  userId: string;
  weekStart: string; // YYYY-MM-DD del lunes de la semana
  claseBaseId: string;
  diaSemana: DiaSemana;
  franjaId: string;
  createdAt: string;
  updatedAt: string;
};

type CredencialLocal = {
  salt: string;
  iterations: number;
  verifier: string;
  version: number;
};
```

`ClaseEfectiva` es una proyección de lectura que combina `ClaseBase`, el override de la semana si existe, la franja y los catálogos. No necesita tabla propia.

Restricciones:

- Un solo override por `userId + weekStart + claseBaseId`.
- `orden` de franja único por usuario.
- `weekStart` siempre representa un lunes normalizado.
- Las referencias deben pertenecer al mismo usuario.
- No agregar `validFrom`, `validTo`, vigencias o equivalentes.

## 6. Persistencia local y cifrado

### 6.1 Dexie

Crear una base versionada y tablas tipadas. Mantener índices solo sobre datos que deban consultarse; IndexedDB no debe recibir la contraseña ni la clave derivada.

Tablas mínimas:

- `credentials`
- `profiles`
- `institutions`
- `subjects`
- `groups`
- `timeSlots`
- `baseClasses`
- `weekOverrides`

Las escrituras que afectan más de una tabla deben usar `db.transaction("rw", [...tables], callback)`. La eliminación de overrides de una semana debe ser atómica.

Cada cambio de esquema requiere incrementar `db.version(n)` y proporcionar una migración explícita. Nunca modificar en silencio una versión ya publicada.

### 6.2 Contraseña local

Una contraseña no debe guardarse “cifrada” de forma reversible. Implementar lo siguiente:

1. Al crear el perfil, generar un `salt` criptográficamente aleatorio.
2. Derivar material de clave con PBKDF2 y SHA-256 mediante Web Crypto.
3. Usar un número de iteraciones versionado y suficientemente costoso para el dispositivo objetivo.
4. Separar material para:
   - Verificar la contraseña sin almacenarla.
   - Obtener una clave AES-GCM de 256 bits.
5. Guardar únicamente `salt`, `iterations`, `verifier` y `version`.
6. Comparar verificadores en tiempo constante dentro de lo razonable para JavaScript.
7. Mantener la `CryptoKey` solo en memoria.
8. Bloquear la base al recargar, cerrar la pestaña o cerrar sesión.

Los campos sensibles de los registros se serializan y cifran con AES-GCM:

- Generar un IV aleatorio de 96 bits por cifrado.
- Guardar `ciphertext`, `iv` y versión del formato.
- Usar como `additionalData` el nombre de tabla, id y versión para impedir intercambiar ciphertext entre registros.
- Nunca reutilizar un IV con la misma clave.
- Ante contraseña incorrecta o fallo de autenticación GCM, no entregar datos parciales.

## 7. Persistencia en Supabase

### 7.1 Autenticación

- Usar Supabase Auth para registro, inicio, cierre y restauración de sesión.
- Usar el cliente anónimo/público en el navegador.
- Mantener `SUPABASE_SERVICE_ROLE_KEY` fuera del frontend y del repositorio.
- Proteger las rutas de nube y manejar sesiones expiradas sin borrar datos locales.

### 7.2 Postgres y RLS

Crear tablas equivalentes en `snake_case`. Todas las tablas propiedad del usuario deben:

- Tener `user_id uuid not null references auth.users(id) on delete cascade`.
- Tener claves foráneas que aseguren integridad.
- Habilitar RLS.
- Conceder solo los privilegios necesarios al rol `authenticated`.
- Aplicar políticas por operación.

Patrón obligatorio:

```sql
alter table public.institutions enable row level security;

grant select, insert, update, delete
on public.institutions
to authenticated;

create policy "institutions_select_own"
on public.institutions
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "institutions_insert_own"
on public.institutions
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "institutions_update_own"
on public.institutions
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "institutions_delete_own"
on public.institutions
for delete
to authenticated
using ((select auth.uid()) = user_id);
```

Repetir el patrón para perfiles, instituciones, materias, grupos, franjas, clases base y overrides. Crear una restricción única:

```sql
unique (user_id, week_start, base_class_id)
```

No confiar solo en filtros del cliente. Las pruebas deben demostrar que un usuario no puede leer ni modificar filas de otro.

## 8. Validaciones

### 8.1 Solapamiento

Implementar una función pura, sin React, Dexie ni Supabase:

```ts
export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}
```

`hasScheduleOverlap` debe:

- Convertir `HH:mm` a minutos desde medianoche.
- Rechazar horas inválidas y franjas con `inicio >= fin`.
- Comparar únicamente clases del mismo día.
- Excluir la clase que se está moviendo mediante su id base.
- Evaluar contra la semana efectiva, no solo contra el horario base.
- Devolver información sobre la clase conflictiva para mostrar feedback.

Los dos repositories deben ser invocados a través del mismo caso de uso, por lo que comparten la validación. El repository no puede aceptar una operación de movimiento que omita ese caso de uso.

### 8.2 Otras validaciones de integridad

- Nombres obligatorios después de aplicar `trim`.
- Colores con formato permitido por la interfaz.
- Horas en formato `HH:mm`.
- `horaInicio < horaFin`.
- `orden` entero y no negativo.
- UUID válidos.
- Referencias existentes y pertenecientes al usuario.
- `weekStart` válido y normalizado al lunes.
- No aceptar un `userId` enviado por el navegador como autoridad: en nube debe corresponder a `auth.uid()`.

Estas son validaciones de integridad. No deben convertirse en nuevas reglas de planificación.

## 9. Implementación por fases

### Fase 1 — Base técnica

- Crear la aplicación Next.js con App Router, TypeScript, Tailwind y ESLint.
- Activar `strict: true`.
- Instalar y configurar shadcn/ui, dnd-kit, Dexie, Supabase, Vitest, Testing Library y Playwright.
- Crear la estructura por capas y alias de imports.
- Configurar scripts `lint`, `typecheck`, `test`, `test:run`, `test:coverage`, `test:e2e` y `build`.

Criterio: la aplicación inicia, el lint y el typecheck pasan, y existe una prueba de humo.

### Fase 2 — Prototipo visual con mocks

- Construir la grilla responsive de lunes a domingo.
- Usar franjas mock configurables y tarjetas mock realistas.
- Incorporar navegación semanal, estados vacío/cargando/error, formularios y diálogo de restauración.
- Implementar el feedback visual y accesible de dnd-kit sin persistencia definitiva.
- Probar escritorio, tablet y móvil.

Datos mock mínimos:

- Dos instituciones con colores diferentes.
- Tres materias.
- Tres grupos.
- Franjas adyacentes y al menos una franja de distinta duración.
- Clases distribuidas en varios días.
- Un destino libre y un destino que provoque solapamiento.
- Una semana con overrides para demostrar “Restaurar semana”.

El prototipo debe permitir validar jerarquía, legibilidad, densidad, arrastre y restauración antes de conectar IndexedDB o Supabase.

### Fase 3 — Dominio y repository en memoria

- Implementar entidades, normalización de semana, semana efectiva y solapamiento.
- Crear temporalmente un repository en memoria para probar los casos de uso.
- Completar `MoveClassInWeek` y `RestoreWeek`.
- Conectar la UI solo a casos de uso.

Criterio: el flujo completo funciona con mocks y bloquea exactamente los conflictos.

### Fase 4 — Modo local

- Crear esquema Dexie y migraciones.
- Implementar alta y desbloqueo de contraseña local.
- Implementar cifrado AES-GCM y `LocalScheduleRepository`.
- Probar cierre, recarga, contraseña incorrecta y migración.

Criterio: los datos persisten cifrados y requieren desbloqueo después de recargar.

### Fase 5 — Modo nube

- Configurar Supabase Auth.
- Crear migraciones SQL, relaciones, índices y RLS.
- Implementar `CloudScheduleRepository`.
- Verificar aislamiento entre usuarios.

Criterio: dos usuarios autenticados no pueden acceder a datos ajenos, ni siquiera mediante llamadas directas al API.

### Fase 6 — Terminación funcional

- Completar restauración atómica.
- Añadir feedback de éxito/error y recuperación.
- Revisar accesibilidad de teclado, foco y lectores de pantalla.
- Evitar actualizaciones optimistas que dejen la UI en un estado inválido.

### Fase 7 — Calidad

- Completar unitarias, componentes y E2E.
- Ejecutar cobertura, lint, typecheck y build.
- Corregir problemas de rendimiento y accesibilidad detectados.

### Fase 8 — Producción

- Configurar el proyecto de Vercel conectado a la rama de producción.
- Documentar variables de entorno públicas de Supabase y las URL de redirección de Auth.
- Desplegar en Vercel Hobby con HTTPS administrado por la plataforma.
- Verificar publicación, rollback, Auth, RLS y la consulta pública de horarios.
- Conservar `output: "standalone"`, PM2/systemd, Nginx y Certbot únicamente para el camino opcional de autohospedaje en Oracle.

## 10. Testing

### 10.1 Vitest — dominio

Crear pruebas de `intervalsOverlap` y `hasScheduleOverlap` para:

- Solapamiento parcial por el inicio.
- Solapamiento parcial por el final.
- Intervalo totalmente contenido.
- Intervalo que contiene por completo a otro.
- Intervalos idénticos.
- Horarios adyacentes permitidos.
- Mismas horas en días distintos permitidas.
- Exclusión de la propia clase al moverla.
- Conflicto contra una clase que ya tiene override.
- Colección vacía.
- Hora con formato inválido.
- Inicio igual o posterior al fin.

Las pruebas deben ser deterministas y no depender de zona horaria ni navegador.

### 10.2 React Testing Library — componentes

Probar:

- Render de los siete días y las franjas ordenadas.
- Render de grupo, materia e institución en cada tarjeta.
- Estado vacío.
- Estado de almacenamiento local bloqueado.
- Estado de carga y error.
- Diálogo de restauración: abrir, cancelar y confirmar.
- Movimiento válido y llamada correcta al caso de uso.
- Movimiento bloqueado, mensaje accesible y posición original.
- Persistencia del override reflejada en un nuevo render.
- Navegación y arrastre por teclado.
- Foco devuelto a un lugar predecible después del diálogo.

No probar detalles internos de dnd-kit. Simular el contrato de interacción y comprobar resultados observables.

### 10.3 Playwright — E2E

Configurar proyectos para Chromium y, al menos en CI, Firefox o WebKit. Los datos de cada prueba deben ser aislados.

Flujos obligatorios:

1. Crear instituciones, materias, grupos y franjas.
2. Crear horario base y comprobarlo en la grilla.
3. Arrastrar una tarjeta a una franja libre.
4. Recargar y comprobar que el cambio semanal persiste.
5. Intentar mover una clase sobre un horario ocupado.
6. Verificar que aparece el bloqueo, no se escribe un override inválido y la tarjeta permanece en origen.
7. Crear varios overrides en una semana.
8. Pulsar **Restaurar semana**, cancelar y comprobar que nada cambió.
9. Confirmar la restauración y comprobar que desaparecen todos los overrides y vuelve el horario base.
10. Ejecutar los flujos en modo local.
11. Ejecutar los flujos de nube con autenticación y un proyecto Supabase de pruebas.
12. Comprobar mediante dos usuarios que RLS impide acceso cruzado.

### 10.4 Puerta de calidad

Antes de integrar o desplegar:

```bash
npm ci
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run build
```

No desplegar si falla cualquiera de estos comandos.

## 11. Despliegue principal en Vercel Hobby + Supabase Free

Vercel Hobby + Supabase Free es el destino principal de producción. No se
requiere una VM, PM2, Nginx, puertos públicos ni Certbot para este camino:
Vercel construye y sirve Next.js por HTTPS y Supabase aloja Auth y Postgres.

### 11.1 Preparar Supabase

1. Crear el proyecto de producción de Supabase en la región más cercana a las
   personas usuarias.
2. Aplicar las migraciones versionadas de `supabase/migrations/` en orden; no
   editar migraciones ya aplicadas.
3. Configurar Supabase Auth con la URL de producción de Vercel como **Site URL**
   y agregar las URL exactas de producción y preview permitidas en **Redirect
   URLs**.
4. Mantener RLS habilitado en todas las tablas propietarias de usuario. El
   navegador usa exclusivamente la URL pública del proyecto y la clave anónima
   pública; la clave de servicio nunca se expone ni se carga en Vercel como
   variable `NEXT_PUBLIC_*`.

### 11.2 Configurar Vercel

1. Importar el repositorio Git y definir `main` como rama de producción.
2. Confirmar que Vercel detecte Next.js y conserve los comandos del
   `package.json`; no se necesita adaptar `next dev` ni publicar el puerto
   3000.
3. En **Project Settings → Environment Variables**, cargar para los ámbitos
   **Production** y **Preview**:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=CLAVE_PUBLICA_ANON
```

4. No definir `SUPABASE_SERVICE_ROLE_KEY` en el frontend, en variables
   `NEXT_PUBLIC_*`, ni en el repositorio.
5. Desplegar desde `main` o ejecutar un despliegue de producción desde la CLI
   autenticada. Cada push validado a la rama de producción debe producir un
   despliegue HTTPS nuevo.

### 11.3 Verificación y operación

Antes de promover un cambio, ejecutar desde un checkout limpio:

```bash
npm ci
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run build
```

Después del despliegue, comprobar en la URL HTTPS de Vercel:

- consulta pública del horario desde una sesión sin autenticar;
- inicio de sesión de la persona propietaria y edición protegida;
- persistencia en Supabase tras recargar y desde otro dispositivo;
- aislamiento RLS entre dos cuentas de prueba;
- ausencia de secretos en el bundle y en las variables públicas.

Para recuperar una versión anterior, promover desde Vercel el despliegue
previamente sano. Las migraciones de Supabase son progresivas: no se revierten
eliminando SQL ya aplicado; se publica una nueva migración correctiva.

La cuota y las políticas de Vercel Hobby y Supabase Free pueden cambiar. Se
deben revisar sus límites de uso, suspensión por inactividad y restricciones
comerciales antes de un uso masivo o de pago.

## 12. Alternativa opcional: Oracle Cloud Free

Los ejemplos usan:

- Dominio: `planificador.example.com`
- Usuario del servicio: `deploy`
- Directorio: `/var/www/planificador-docente`
- Puerto interno: `3000`
- Rama: `main`

Reemplazar el dominio y la URL Git por valores reales.

### 12.1 Crear la VM y abrir puertos

1. En Oracle Cloud, crear una instancia Ubuntu Always Free/Free Tier, preferentemente Ampere A1 si está disponible.
2. Asociar una IP pública reservada.
3. En la VCN, agregar reglas de ingreso TCP:
   - Puerto 22 desde las IP administrativas permitidas.
   - Puerto 80 desde `0.0.0.0/0` y `::/0`.
   - Puerto 443 desde `0.0.0.0/0` y `::/0`.
4. Crear un registro DNS `A` del dominio hacia la IP pública.
5. Conectarse inicialmente:

```bash
ssh -i /ruta/a/la/clave.key ubuntu@IP_PUBLICA
```

### 12.2 Preparar Ubuntu y Node.js 24 LTS

```bash
sudo apt update
sudo apt full-upgrade -y
sudo apt install -y ca-certificates curl git nginx ufw build-essential

curl -fsSL https://deb.nodesource.com/setup_24.x -o /tmp/nodesource_setup.sh
sudo -E bash /tmp/nodesource_setup.sh
sudo apt install -y nodejs

node --version
npm --version
```

Crear un usuario sin acceso administrativo para ejecutar la aplicación:

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo mkdir -p /var/www/planificador-docente
sudo chown -R deploy:deploy /var/www/planificador-docente
```

### 12.3 Clonar y configurar

```bash
sudo -u deploy git clone https://github.com/ORGANIZACION/REPOSITORIO.git /var/www/planificador-docente
cd /var/www/planificador-docente
sudo -u deploy git checkout main
```

Crear `/var/www/planificador-docente/.env.production` con permisos restrictivos:

```bash
sudo -u deploy touch /var/www/planificador-docente/.env.production
sudo chmod 600 /var/www/planificador-docente/.env.production
sudo -u deploy nano /var/www/planificador-docente/.env.production
```

Contenido mínimo:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=CLAVE_PUBLICA_ANON
```

No guardar `SUPABASE_SERVICE_ROLE_KEY` en variables públicas ni en el bundle.

### 12.4 Generar el artefacto standalone

En `next.config.ts`:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Accel-Buffering", value: "no" }],
      },
    ];
  },
};

export default nextConfig;
```

Instalar, validar y compilar:

```bash
sudo -u deploy bash -lc '
  cd /var/www/planificador-docente &&
  npm ci &&
  npm run lint &&
  npm run typecheck &&
  npm run test:run &&
  npm run test:e2e &&
  npm run build
'
```

Copiar los archivos estáticos que Next.js no incluye automáticamente en la carpeta standalone:

```bash
sudo -u deploy mkdir -p /var/www/planificador-docente/.next/standalone/public
sudo -u deploy cp -a /var/www/planificador-docente/public/. /var/www/planificador-docente/.next/standalone/public/
sudo -u deploy mkdir -p /var/www/planificador-docente/.next/standalone/.next
sudo -u deploy cp -a /var/www/planificador-docente/.next/static /var/www/planificador-docente/.next/standalone/.next/
```

Si el proyecto todavía no tiene `public/`, omitir únicamente el primer `cp`.

### 12.5 PM2 y systemd

Instalar PM2:

```bash
sudo npm install -g pm2
pm2 --version
```

Crear `ecosystem.config.cjs` en el repositorio:

```js
module.exports = {
  apps: [
    {
      name: "planificador-docente",
      cwd: "/var/www/planificador-docente/.next/standalone",
      script: "server.js",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        HOSTNAME: "127.0.0.1",
        PORT: "3000",
      },
      time: true,
      max_memory_restart: "700M",
    },
  ],
};
```

Iniciar y guardar el proceso como `deploy`:

```bash
sudo -u deploy pm2 start /var/www/planificador-docente/ecosystem.config.cjs
sudo -u deploy pm2 save
sudo env PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin pm2 startup systemd -u deploy --hp /home/deploy
sudo systemctl daemon-reload
sudo systemctl enable pm2-deploy
sudo systemctl restart pm2-deploy
```

Verificar:

```bash
sudo -u deploy pm2 status
sudo systemctl status pm2-deploy --no-pager
curl -I http://127.0.0.1:3000
```

### 12.6 Nginx

Crear `/etc/nginx/sites-available/planificador-docente`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name planificador.example.com;

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_buffering off;
        proxy_read_timeout 60s;
    }
}
```

Activar el sitio:

```bash
sudo ln -s /etc/nginx/sites-available/planificador-docente /etc/nginx/sites-enabled/planificador-docente
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl reload nginx
curl -I http://planificador.example.com
```

### 12.7 Firewall y HTTPS con Certbot

Abrir SSH antes de habilitar UFW:

```bash
sudo ufw allow OpenSSH
sudo ufw allow "Nginx Full"
sudo ufw enable
sudo ufw status verbose
```

Instalar Certbot y emitir el certificado:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d planificador.example.com
sudo certbot renew --dry-run
sudo systemctl status certbot.timer --no-pager
```

Verificación final:

```bash
sudo nginx -t
sudo systemctl status nginx --no-pager
sudo systemctl status pm2-deploy --no-pager
sudo -u deploy pm2 status
curl -I https://planificador.example.com
```

Abrir la URL en un navegador y comprobar inicio de sesión, modo local, carga de la grilla, arrastre válido, bloqueo por solapamiento y restauración.

### 12.8 Actualización de producción

Antes de actualizar, comprobar que el árbol de trabajo del servidor esté limpio. Luego:

```bash
sudo -u deploy bash -lc '
  cd /var/www/planificador-docente &&
  git fetch origin &&
  git checkout main &&
  git pull --ff-only origin main &&
  npm ci &&
  npm run lint &&
  npm run typecheck &&
  npm run test:run &&
  npm run test:e2e &&
  npm run build &&
  mkdir -p .next/standalone/public .next/standalone/.next &&
  if [ -d public ]; then cp -a public/. .next/standalone/public/; fi &&
  cp -a .next/static .next/standalone/.next/
'

sudo -u deploy pm2 restart planificador-docente --update-env
sudo -u deploy pm2 save
curl -I http://127.0.0.1:3000
curl -I https://planificador.example.com
```

Si la compilación o las pruebas fallan, no reiniciar PM2. Conservar el proceso anterior y revisar logs:

```bash
sudo -u deploy pm2 logs planificador-docente --lines 200
journalctl -u pm2-deploy -n 200 --no-pager
sudo tail -n 200 /var/log/nginx/error.log
```

## 13. Definición de terminado

Una funcionalidad solo está terminada cuando:

- Respeta la regla única de no solapamiento.
- Funciona con el contrato repository sin acoplarse a la implementación.
- Tiene estados de carga, vacío, error y accesibilidad.
- Tiene pruebas proporcionales en Vitest, Testing Library o Playwright.
- Pasa lint, typecheck, pruebas y build.
- No incorpora traslados, distancias ni fechas de vigencia.
- No expone secretos ni permite acceso entre usuarios en Supabase.

Para el producto completo, deben estar comprobados los dos modos de persistencia, el bloqueo por solapamiento, la restauración de semana y el despliegue HTTPS en Vercel Hobby con Supabase Free y RLS. Oracle Cloud Free queda como alternativa opcional de autohospedaje.
