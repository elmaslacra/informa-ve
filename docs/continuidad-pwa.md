# Consulta y borradores sin conexión

## Consulta guardada

Desde el mapa, abre **Incidencias → Guardar lista sin conexión**. El navegador guarda hasta 100 incidencias activas de la última consulta completada y su fecha en hora de Venezuela. Incluye servicio, sector, municipio, estado y hora del reporte. La vista **Ver consulta guardada** identifica los datos como una copia que puede haber cambiado y permite borrarla. A partir de 24 horas se descarta al volver a consultarla.

El primer acceso necesita conexión. Tras instalarse el service worker, las navegaciones al mapa y al historial muestran la consulta guardada si falla la red. Una respuesta HTTP de Vercel o de Informa VE se respeta, incluidas las páginas de autenticación o de error. Las teselas, el mapa interactivo y el historial en vivo necesitan conexión.

## Borrador local

En un formulario abierto con un punto marcado, pulsa **Guardar borrador en este navegador**. Guarda una sola incidencia por origen, con ubicación, campos de texto y, para electricidad, la hora del corte si se indicó. Las fotos y los tokens de seguridad quedan fuera del borrador. El borrador puede guardarse si se pierde la conexión mientras el formulario está abierto. Al volver, pulsa **Reportar → Continuar borrador**. Revisa los datos y la fecha, adjunta la imagen de nuevo si procede y confirma explícitamente que quieres publicar. El servidor aplica la validación de ubicación, Turnstile y las reglas de Arrakis al envío.

El borrador se descarta al consultar después de 48 horas, al borrarlo explícitamente o tras un envío confirmado desde ese formulario. Guardar otro borrador reemplaza el anterior. El envío es manual y la fecha de publicación corresponde al momento en que el servidor lo recibe. Si anotaste la hora del corte en un reporte de electricidad, se envía por separado.

## Alcance del almacenamiento

Los datos guardados viven en el navegador y están separados por dominio. En un dispositivo compartido, quienes tengan acceso al mismo perfil pueden verlos. El service worker almacena únicamente dos archivos estáticos de consulta desconectada. Las rutas administrativas, las sesiones, las respuestas de las API, las imágenes privadas y los envíos quedan fuera de esa caché. Los navegadores también pueden retirar el almacenamiento local por sus propias políticas.

Prueba reproducible del alcance de caché y de las rutas que pueden mostrar la vista desconectada.

```cmd
node --test scripts/verify-continuity.mjs
```
