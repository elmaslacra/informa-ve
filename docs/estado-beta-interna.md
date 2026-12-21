# Estado y verificación de la beta interna

Vista previa probada: [Vercel](https://informa-qq80km4wf-informa-ve.vercel.app/). Rama: `feature/beta-interna`. Commit de la vista previa: `c4660aa19db057b2efc815da754c725e38b07443`. La protección de Vercel sigue activa. La vista previa usa el proyecto aislado Supabase Informa VE Pruebas. El dominio principal sigue sirviendo el prototipo.

| Comprobación | Resultado |
| --- | --- |
| Compilación y endpoints | Vercel READY; HTML, API GET, manifiesto e icono HTTP 200. |
| Cartografía | MapLibre y atribuciones visibles en el navegador; se pudo seleccionar un punto y cambiar a Leaflet. |
| Móvil | Vista de 390 × 844 simulada; ficha de historial visible. Pendientes equipos y redes reales. |
| Reloj | Mostró fecha de Caracas y pasó de 21:31 a 21:32 sin segundos. |
| Filtros e historial | El navegador mostró los cuatro fixtures tras recargar. Agua y Aseo devolvieron una tarjeta cada uno. Se vieron apertura, cierre, duración y 3/3. |
| Persistencia SQL | Los tres servicios se insertaron y sobrevivieron consultas separadas; el mismo UUID devolvió la misma incidencia. |
| Cierre y concurrencia | Se probaron tres identificadores y cinco llamadas lanzadas en paralelo, incluida una repetida. Quedaron tres votos y un cierre. |
| RLS y moderación | El rol anónimo no insertó ni ejecutó funciones de escritura. Se comprobó ocultación, restauración y sus dos entradas de auditoría en Supabase aislado. |
| Envío desde navegador | El formulario de electricidad llegó a la API, que respondió que la participación aún no estaba habilitada. La variable de servidor no figura en la configuración efectiva. |
| Panel | /admin respondió 503 a falta de INFORMA_ADMIN_PASSWORD. El flujo autenticado de navegador está pendiente. |

La prueba de duplicados cubre reintentos con el mismo UUID y votos repetidos. Un nuevo formulario con otro UUID puede describir la misma incidencia; el panel incluye indicios de duplicado por municipio, sector y servicio. Las pruebas de navegador con otros perfiles, la instalación en Android y iOS y la agrupación con un conjunto grande de marcadores siguen pendientes.

[Manual de mantenimiento](05-mantenimiento.md) · [Hoja de ruta](07-hoja-de-ruta.md)
