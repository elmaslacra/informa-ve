# Estado de la beta interna de Informa VE

La rama `feature/beta-interna` parte de `feature/supabase-read`. La URL principal sigue sirviendo el prototipo. Vercel protege las vistas previas con inicio de sesión.

## Cómo funciona el reporte

El ciudadano elige manualmente la zona afectada, el servicio y el municipio. El navegador genera un UUID aleatorio al participar y lo guarda en su almacenamiento local. La API deriva un HMAC con un secreto de servidor y PostgreSQL conserva esa representación en un esquema privado. El formulario usa un identificador de solicitud para que un reintento pueda devolver el reporte previo. Las coordenadas se redondean a tres decimales. El usuario debe evitar nombres, direcciones exactas y otros datos personales en la descripción.

```mermaid
flowchart TD
    Form["Formulario y mapa"] --> API["Validación y HMAC en Next.js"]
    API --> RPC["Función PostgreSQL"]
    RPC --> Report["Incidencia pública"]
    RPC --> Vote["Participación privada"]
    Report --> Read["Consulta pública de solo lectura"]
```

La función de confirmación bloquea la fila de la incidencia durante la transacción. La clave primaria de participación admite una confirmación por identificador derivado e incidencia. La tercera confirmación registra el cierre con la hora de PostgreSQL y mantiene el registro. Cualquier navegador puede generar un identificador nuevo. El recuento refleja confirmaciones comunitarias, con límites por identificador, y no verifica personas.

## Configuración y pruebas

En Windows CMD, desde una copia del repositorio con Node y npm disponibles:

```cmd
git fetch origin
git switch --track origin/feature/beta-interna
npm ci
npm run dev
npm run build
```

Configurar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` para lectura. El entorno de pruebas de escritura requiere `INFORMA_SUPABASE_SERVICE_KEY` y `INFORMA_ACTOR_SECRET` solo en servidor. Mantener el secreto estable durante la vida del entorno: cambiarlo altera el reconocimiento de navegadores que ya participaron. No usar la base de producción para crear fixtures.

La migración incorpora `closed_at`, `confirmation_count`, el esquema privado de participación y dos funciones restringidas a `service_role`. Se comprobó en Supabase que el rol anónimo carece de INSERT y del permiso de ejecución para confirmar. La compilación de Vercel y el HTML autenticado de la vista previa se comprobaron. Falta ejecutar la escritura aislada de los tres servicios, la lectura desde otra sesión, reintentos, concurrencia, reloj hidratado, interacción en móvil y permisos de administración. La selección de municipio y la zona rectangular del servidor no comprueban todavía los límites municipales geográficos.

## Pendiente antes de una beta pública

Preparar un entorno aislado, configurar credenciales de servidor en su vista previa y ejecutar el ciclo completo. Desarrollar moderación autenticada y su auditoría, renovación cartográfica, historial paginado, instalación PWA, revisión de metadatos de proveedores y los siete manuales finales, cada uno en versión editable y PDF. La consulta inicial muestra hasta 500 incidencias; la base conserva el historial. No se contrató infraestructura nueva.
