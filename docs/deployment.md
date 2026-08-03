# Despliegue principal: Vercel Hobby + Supabase Free

Planificador Docente se publica principalmente como una aplicación Next.js en
**Vercel Hobby**, con autenticación y datos cloud en **Supabase Free**. Este
camino entrega HTTPS administrado por la plataforma: no requiere una VM,
puertos abiertos, PM2, Nginx ni Certbot.

Oracle Cloud Free sigue siendo una alternativa de autohospedaje para un caso
futuro; no es necesario para publicar ni operar la versión principal.

## Antes de publicar

- Node.js 24 LTS, según `.nvmrc` y `package.json`.
- Un repositorio Git con la rama `main` publicada.
- Un proyecto Supabase de producción.
- Una cuenta de Vercel conectada al repositorio.

La base de datos local cifrada no se copia automáticamente a cloud. En cloud,
los datos pertenecen a la cuenta autenticada y las políticas RLS de Supabase
impiden el acceso cruzado entre personas usuarias.

## 1. Preparar Supabase

1. Crear el proyecto en la región más cercana a las personas usuarias.
2. Aplicar, en orden, las migraciones de `supabase/migrations/`. Nunca editar
   una migración ya aplicada: toda corrección de datos o esquema se agrega en
   una migración nueva.
3. En **Authentication → URL Configuration**, definir la URL HTTPS de
   producción de Vercel como **Site URL** y agregar las URL de producción y
   preview necesarias en **Redirect URLs**. Para los accesos compartidos por
   correo, incluir también `https://TU_DOMINIO/acceso**`: el enlace de un solo
   uso conserva su token seguro durante la autenticación.
4. Mantener Row Level Security habilitado para las tablas que contienen datos
   de usuario.
5. Copiar solo estos valores para el cliente web:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=CLAVE_PUBLICA_ANON
```

`SUPABASE_SERVICE_ROLE_KEY` es un secreto de servidor. No debe aparecer en
Vercel como variable pública, en el navegador ni en el repositorio.

## 2. Configurar Vercel

1. En Vercel, elegir **Add New → Project** e importar el repositorio
   `jsayanes/HorariosDocentes`.
2. Confirmar que el framework detectado sea **Next.js** y que la rama de
   producción sea `main`.
3. En **Project Settings → Environment Variables**, agregar
   `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` para
   **Production** y **Preview**.
4. Ejecutar el primer despliegue. Cada push posterior a `main` crea el
   despliegue de producción correspondiente.

Vercel asigna una URL HTTPS automáticamente. Si se añade un dominio propio,
agregar también esa URL al listado de redirecciones permitidas de Supabase
Auth.

## 3. Validar antes de promover

Desde un checkout limpio, ejecutar:

```bash
npm ci
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run build
```

No promover un cambio si alguna validación falla. Para pruebas E2E cloud se
necesita una instancia Supabase de prueba, iniciada y reiniciada con:

```bash
npx supabase start
npx supabase db reset
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e
```

## 4. Verificación posterior

En la URL HTTPS de Vercel comprobar:

- el horario público de solo lectura desde una ventana privada y otro
  dispositivo;
- inicio de sesión de la persona propietaria y acceso a edición protegida;
- creación, edición y eliminación de datos cloud;
- persistencia después de recargar y volver a iniciar sesión;
- aislamiento entre dos cuentas de prueba;
- bloqueo de movimientos que producen solapamiento y restauración de semana.

La información que se consulta públicamente procede de Supabase. Vercel no
persiste archivos ni una base de datos propia para el horario.

## 5. Actualización y rollback

1. Validar el cambio localmente con la puerta de calidad.
2. Publicar la rama `main` y esperar que Vercel complete el despliegue.
3. Verificar la URL de producción.
4. Ante un problema de aplicación, promover desde el panel de Vercel el último
   despliegue sano. No modificar datos cloud para deshacer un cambio de
   interfaz.
5. Ante un problema de esquema, crear una migración correctiva de Supabase.
   No borrar ni reescribir migraciones ya aplicadas.

## Límites del plan gratuito

Vercel Hobby y Supabase Free tienen cuotas, políticas de inactividad y
restricciones de uso que pueden cambiar. Son apropiados para este despliegue
personal/prototipo; antes de un servicio comercial o de alto volumen deben
revisarse los límites vigentes de ambos proveedores.

## Alternativa opcional: autohospedaje

El proyecto conserva `output: "standalone"`, `ecosystem.config.cjs`, la
configuración de Nginx y los scripts de operación para un despliegue opcional
en una VM Ubuntu. Ese camino requiere administrar el servidor, actualizaciones,
firewall, proxy y certificados, y no forma parte del despliegue principal.
