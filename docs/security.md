# Seguridad y datos

## Dos modos separados

Planificador Docente permite elegir **local** o **cloud** al iniciar. La
eleccion determina el repository activo; no copia, fusiona ni sincroniza datos
entre los modos.

## Modo local

- La contraseña se usa para derivar una clave con PBKDF2 y SHA-256; no se
  almacena de manera reversible.
- Los registros de negocio se guardan como envelopes cifrados con AES-GCM de
  256 bits, IV aleatorio por escritura y contexto autenticado por tabla, ID y
  version.
- La `CryptoKey` vive solamente en memoria. Recargar, bloquear la sesion o
  cerrar la pestaña vuelve a exigir la contraseña.
- La contraseña perdida no se puede recuperar. No existe una puerta trasera ni
  una copia cloud implicita de los datos locales.
- Un envelope manipulado, con identidad inconsistente o que no pueda
  descifrarse se rechaza completo; la aplicacion no presenta colecciones ni
  snapshots parciales.

## Vista pública de consulta

La portada muestra una proyección local de solo lectura del horario efectivo
sin pedir contraseña ni cargar la sesión de edición. Para poder consultarla
después de cerrar la aplicación, esa proyección se conserva deliberadamente en
el almacenamiento local del navegador y no contiene contraseña, claves ni
envelopes cifrados.

La proyección se actualiza al desbloquear y guardar cambios. Por la misma
razón, un horario local ya existente debe desbloquearse una vez después de esta
actualización para publicar su vista de consulta actual. Borrar los datos del
navegador elimina también esa vista. No confunda esta modalidad de consulta
con una protección de confidencialidad del horario: la edición, los catálogos y
los datos cifrados siguen exigiendo la contraseña local.

## Modo cloud

- El navegador utiliza solo `NEXT_PUBLIC_SUPABASE_URL` y
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, que son valores publicos del proyecto
  Supabase.
- La identidad proviene de Supabase Auth. El cliente no elige el `userId` que
  autoriza la operacion.
- Postgres aplica Row Level Security (RLS) por lectura, insercion,
  actualizacion y borrado. Las claves foraneas y las restricciones de la base
  protegen la integridad entre catalogos, clases y cambios semanales.
- `SUPABASE_SERVICE_ROLE_KEY`, contraseñas, JWT de administracion y tokens no
  deben llegar al frontend, a `.env.example` ni al control de versiones.

## Variables de entorno

Copie `.env.example` a `.env.local` para desarrollo y complete solo las
variables publicas necesarias para cloud. `.env*` esta ignorado por Git. Para
produccion, configure esas mismas variables mediante el mecanismo seguro del
host, con permisos restrictivos para el archivo de entorno si se usa uno.

## Respuesta ante problemas

- Si olvido la contraseña local, los datos cifrados no son recuperables:
  exporte los datos antes de restablecer el almacenamiento del navegador.
- Si la sesion cloud expira, inicie sesion nuevamente. No borre datos locales
  para resolverlo.
- Si el navegador borra IndexedDB, los datos exclusivamente locales se pierden;
  la exportacion/restauracion es una mejora futura y no se realiza en silencio.
- No pegue claves, passwords ni capturas de tokens en incidencias, commits o
  chats.
