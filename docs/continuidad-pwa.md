# Borradores sin conexión

El mapa y la lista de incidencias activas se consultan en línea. Las versiones anteriores que guardaban una consulta local eliminan su caché al actualizarse. La consulta guardada también se limpia al abrir el mapa en línea.

## Borrador local

En un formulario abierto con un punto marcado, pulsa **Guardar borrador en este navegador**. Guarda una sola incidencia por origen, con ubicación, campos de texto y, para electricidad, la hora del corte si se indicó. Las fotos y los tokens de seguridad quedan fuera del borrador. El borrador puede guardarse si se pierde la conexión mientras el formulario está abierto. Al volver, pulsa **Reportar → Continuar borrador**. Revisa los datos y la fecha, adjunta la imagen de nuevo si procede y confirma explícitamente que quieres publicar. El servidor aplica la validación de ubicación, Turnstile y las reglas de Arrakis al envío.

El borrador se descarta al consultar después de 48 horas, al borrarlo explícitamente o tras un envío confirmado desde ese formulario. Guardar otro borrador reemplaza el anterior. El envío es manual y la fecha de publicación corresponde al momento en que el servidor lo recibe. Si anotaste la hora del corte en un reporte de electricidad, se envía por separado.

## Alcance del almacenamiento

Los borradores viven en el navegador y están separados por dominio. En un dispositivo compartido, quienes tengan acceso al mismo perfil pueden verlos. Los navegadores también pueden retirar el almacenamiento local por sus propias políticas.

La prueba comprueba la limpieza de la caché antigua y la conservación del borrador.

```cmd
node --test scripts/verify-continuity.mjs
```
