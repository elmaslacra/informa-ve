# Manual de desarrollo y arquitectura

## Capas y decisiones

Next.js App Router aloja la interfaz y las rutas de servidor en Vercel. React mantiene el filtro, la selección y el estado del formulario. TypeScript define los contratos que comparten tarjetas, formulario y mapa. PostgreSQL decide el estado final de una incidencia para que dos solicitudes simultáneas no dependan del orden de llegada al navegador. Supabase expone la API de PostgreSQL y aplica las políticas de fila. Esta arquitectura mantiene la interfaz y el backend en un repositorio pequeño y permite separar la base de pruebas.

```mermaid
flowchart TD
  Navegador["Navegador"] --> UI["React en app/page.tsx"]
  UI --> API["API de incidencias en Next.js"]
  API --> RPC["Funciones en Supabase"]
  RPC --> Datos["PostgreSQL y auditoría"]
  UI --> Mapa["MapLibre y OpenFreeMap"]
  Admin["Panel protegido"] --> RPC
```

## Estructura que debes conocer

- app/page.tsx coordina la pantalla, los estados Abiertas e Historial y los filtros por servicio.
- app/api/incidencias/route.ts valida escrituras, genera el HMAC y consulta reportes desde el servidor.
- app/admin/route.ts protege y entrega el panel, filtros y operaciones de moderación.
- app/manifest.ts y app/pwa-icon/route.tsx entregan la configuración instalable y los iconos.
- components/VectorMap.tsx usa MapLibre con estilo Liberty y agrupa incidencias. components/Map.tsx conserva Leaflet como mapa ligero.
- components/ReportForm.tsx controla el envío. components/ReportCard.tsx muestra votos, estado, fechas y duración.
- components/VenezuelaClock.tsx actualiza el reloj al minuto y al volver a la pestaña.
- lib/browserId.ts crea y guarda el UUID de participación. lib/supabase.ts adapta filas y llama a la API de esta web.
- supabase/bootstrap contiene el esquema inicial. supabase/migrations contiene las ampliaciones de ciclo de vida y moderación.
- app/globals.css reúne estilos responsive. types/report.ts mantiene tipos compartidos.

## Cómo modificar la aplicación

Para cambiar los colores del mapa, edita la capa report-points de VectorMap. Para cambiar el diseño de controles, usa globals.css. Para añadir un servicio, actualiza los tipos, etiquetas, formulario, validación de servidor, colores y restricción PostgreSQL en una migración nueva. Para cambiar el requisito de votos, modifica la función transaccional y las restricciones y actualiza la tarjeta y las pruebas.

La primera versión empleaba Leaflet con teselas ráster. MapLibre aporta cartografía vectorial y agrupación. OpenFreeMap permite empezar sin clave cartográfica. Como alternativas, considera OpenMapTiles o PMTiles alojados por el proyecto si necesitas controlar la entrega de mapas. Conserva una vía ligera en dispositivos sin WebGL y comprueba mapas en conexiones reales antes del lanzamiento.
