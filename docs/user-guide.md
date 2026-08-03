# Guia de uso

## Elegir donde guardar

Al abrir la aplicacion seleccione **Local** o **Cloud**.

- **Local:** cree una contraseña la primera vez. Sirve para cifrar los datos de
  ese navegador y se solicita de nuevo tras recargar o bloquear. No hay forma
  de recuperarla si se olvida.
- **Cloud:** registrese o inicie sesion con una cuenta Supabase. Los datos se
  aislan por usuario mediante RLS.

Cambiar de modo no transfiere datos. Use el mismo modo con el que los creo.

## Consulta inicial

La portada abre directamente el **Horario planificado** de la semana, sin
menú lateral ni contraseña. Es una consulta de solo lectura: no ofrece arrastre,
formularios ni acciones de tarjeta. Los controles de semana permiten recorrer
la planificación sin modificarla.

Al pasar el puntero por la esquina inferior derecha aparece **Editar**. En un
dispositivo táctil también se puede activar esa zona; con teclado el control
recibe foco normalmente. Al elegirlo se abre la edición protegida y se solicita
la contraseña local. Después del primer desbloqueo, la portada conserva una
proyección de consulta actualizada del horario.

### Consulta desde otro equipo de la red local

La portada muestra la dirección de red local, por ejemplo
`http://192.168.68.51:3000`. Abrila desde un celular u otra computadora
conectada a la misma Wi-Fi. Mientras el servidor local esté iniciado, la
notebook que lo ejecuta comparte su proyección actual de consulta con esos
dispositivos; esta vista sigue siendo de solo lectura.

Después de iniciar o reiniciar `npm run dev`, abrí una vez la portada desde la
notebook mediante `http://localhost:3000` para publicar su última proyección
local hacia los demás dispositivos.

## Configurar catalogos y grilla

Desde la navegacion lateral administre años lectivos, localidades,
instituciones, materias, grupos y **Franjas horarias**. Los formularios
validan los datos obligatorios y permiten elegir un color propio o volver al
color heredado.

En la configuracion de franjas puede agregar, editar, reordenar, reemplazar o
restaurar la plantilla inicial. Tambien puede activar sabado y domingo; las
columnas visibles se redistribuyen en Horario base y Planificador. Ocultar un
dia no elimina sus clases.

## Horario base

Abra **Horario base** para crear una tarjeta estable. Seleccione dia, franja,
grupo, materia e institucion. Puede editar, duplicar o eliminar la tarjeta
desde sus acciones. El horario base es la fuente permanente: los cambios de
una semana nunca lo modifican.

Las tarjetas muestran grupo, materia e institucion. El color puede venir de la
clase, grupo, materia o institucion; el texto se ajusta automaticamente para
mantener contraste. Use el asa de puntos para arrastrar, o el teclado con foco
en el asa para mover una tarjeta.

## Planificador semanal

Use los botones de semana para consultar otra fecha. Para reorganizar solo esa
semana:

- Arrastre una clase hacia una celda libre o use el teclado en el asa.
- Cancele una clase desde sus acciones si no se dictara esa semana.
- Cree una **clase extraordinaria** desde el panel y edítela o elimínela desde
  el mismo panel o tarjeta.
- Puede volver a mover una tarjeta temporal o una extraordinaria; conserva su
  identidad de cambio semanal.

La aplicación bloquea cualquier solapamiento. Los intervalos son semiabiertos:
una clase que termina exactamente cuando otra comienza está permitida.

## Restaurar una semana

El boton **Restaurar semana** abre una confirmacion. Al aceptarla, elimina en
una operacion todos los movimientos, cancelaciones y extraordinarias de la
semana seleccionada. No borra clases base ni catalogos. Si no existen cambios,
el boton permanece deshabilitado.

## Ayuda ante errores

- Un mensaje de solapamiento indica el grupo, materia, dia y rango que entra
  en conflicto; el dato anterior se conserva.
- Si una operacion de guardado falla, el formulario mantiene los valores para
  reintentar.
- Si la pantalla local aparece bloqueada, introduzca la contraseña original.
- Si cloud pide credenciales, use el correo y contraseña registrados en el
  proyecto Supabase configurado; no es la contraseña local.
