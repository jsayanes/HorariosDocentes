# Supabase local — Fase 12

La infraestructura de nube se valida localmente con Rancher Desktop o Docker
compatible y la CLI invocada siempre con `npx supabase`; no hace falta instalar
un comando global.

## Variables de desarrollo

Copiar `.env.example` a `.env.local` y usar solamente la URL local y la clave
anónima que muestra `npx supabase status`. `.env.local` está ignorado por Git.
No incluir `SERVICE_ROLE_KEY`, `JWT_SECRET`, contraseñas ni tokens en la
aplicación ni en archivos versionados.

## Base reproducible

```powershell
npx supabase db reset
npx supabase test db
```

La migración crea catálogos, franjas, clases base, cambios semanales tipados y
configuración de días. El seed añade dos usuarios de prueba aislados. Las
pruebas pgTAP usan `role authenticated` y `request.jwt.claim.sub` para probar
RLS real, CRUD propio, rechazo de referencias cruzadas, `restore_week` y el
restablecimiento atómico completo de un snapshot cloud.

## Auth de navegador

El cliente se crea de forma perezosa solamente al solicitar el modo cloud. Usa
la URL y clave anónima públicas; la protección efectiva corresponde a RLS. La
clave de servicio no se importa ni se expone en el frontend. `CloudAuthForm`
se integra con la composición cloud: una sesión expirada o un error cloud se
mantiene dentro del flujo de autenticación cloud y nunca solicita la contraseña
del almacenamiento local.

## Riesgo operativo

Los proyectos gratuitos de Supabase pueden pausarse por inactividad. Antes de
usar una instancia remota, repetir las migraciones, el seed y las pruebas RLS
contra un proyecto de pruebas separado.
