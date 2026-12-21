# Manual de privacidad y seguridad

## Datos de la beta

La consulta pública incluye servicio, estado, municipio, sector, punto aproximado, texto y fechas. El historial de cortes de luz muestra las horas aportadas de corte y de regreso, junto con el total de corroboraciones por navegador una vez cerrada la incidencia. No pide identidad, correo, teléfono, ubicación automática ni registro ciudadano. No incorpora código de fingerprinting, analítica comercial ni captura propia de IP. La descripción libre puede contener accidentalmente nombres o detalles sensibles; la moderación permite ocultarla o corregirla. Redondear el punto a tres decimales limita su precisión, pero el sector, el texto y la hora pueden revelar información por combinación.

El UUID aleatorio se genera al participar. La API calcula HMAC-SHA-256 con un secreto de servidor y almacena la derivación en el esquema privado. El dato es seudónimo. Una persona puede regenerar el identificador o usar varios perfiles, y varias personas pueden compartir un navegador. Los límites reducen reiteración por identificador y no impiden abuso coordinado. Cambiar el secreto cambia el resultado para el mismo navegador. Conserva la clave de manera segura y evalúa retención y rotación antes del lanzamiento.

## Terceros

Vercel recibe la conexión del navegador y opera el alojamiento, la autenticación de la vista previa y los logs de ejecución. Supabase opera PostgreSQL, la pasarela y sus registros técnicos. La beta lee incidencias por Next.js, que hace la consulta a Supabase sin reenviar cabeceras del visitante. Los dos proveedores pueden tratar metadatos de red y operativos según el servicio y el plan. Verifica los campos, accesos, retención y contratos del proyecto antes de publicar.

OpenFreeMap entrega el estilo y las teselas al navegador. Indica registros de acceso sin IP por defecto, con tipo de navegador, sistema operativo y horarios. Un error puede registrar IP y URL hasta siete días. Durante incidentes de seguridad puede registrar IP temporalmente hasta 30 días. Puede usar Cloudflare. El mapa ligero también realiza solicitudes de teselas directamente a OpenStreetMap. Las solicitudes de mapa revelan al proveedor las zonas consultadas y el contexto técnico de la conexión.

## Controles y límites

RLS protege la lectura pública y excluye reportes ocultos cuando la migración de moderación está aplicada. Las escrituras pasan por funciones restringidas. La API valida tamaño, campos y zona aproximada de Carabobo. El acceso administrativo requiere una contraseña de servidor y la vista previa usa autenticación de Vercel. No hay auditoría por operador ni verificación de identidad ciudadana. Revisa retención de participaciones, proceso de retirada de datos, exposición de identidad del fundador e implicaciones de la jurisdicción antes de abrir la beta.

- https://openfreemap.org/privacy/
- https://operations.osmfoundation.org/policies/tiles/
- https://supabase.com/docs/guides/platform/manage-your-usage/logs
- https://vercel.com/docs/logs/runtime
