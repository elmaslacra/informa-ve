# Manual de base de datos

## Modelo

PostgreSQL conserva datos, reglas y transacciones. Supabase aloja PostgreSQL y publica una API. La tabla public.reports usa UUID, municipio y sector como texto, servicio restringido a luz, agua o aseo, latitud y longitud, descripción opcional y marcas de tiempo con zona. status admite activo y resuelto. closed_at conserva el cierre, confirmation_count guarda entre cero y tres confirmaciones y hidden_at controla la visibilidad tras moderar.

informa_private.participation guarda la representación derivada del navegador, la acción, el reporte y la fecha. Su clave compuesta impide duplicar un voto. informa_private.moderation_log guarda el identificador de incidencia, la acción, el motivo y la fecha. El esquema privado y sus tablas quedan fuera de las consultas públicas. Los reportes ocultos se excluyen por RLS.

## Escritura y concurrencia

submit_incidence serializa solicitudes del mismo identificador derivado, detecta el reintento con el mismo UUID y aplica un máximo de cinco publicaciones por hora. confirm_restoration bloquea la fila del reporte, comprueba el voto compuesto y registra el cierre en la tercera confirmación. Los identificadores adicionales no incrementan el contador de una incidencia resuelta. El reloj de PostgreSQL registra el momento. moderate_incidence registra la acción y su auditoría en una transacción. Estas funciones requieren service_role.

```mermaid
flowchart TD
  S["Recibir confirmación"] --> A["Bloquear fila"]
  A --> R{"¿Cerrada, oculta o repetida?"}
  R -->|Sí| N["Conservar estado"]
  R -->|No| V["Insertar voto e incrementar"]
  V --> T{"¿Tercer voto?"}
  T -->|Sí| C["Guardar cierre"]
  T -->|No| M["Mantener abierta"]
```

## Instalación, consultas y recuperación

En una base vacía, aplica primero supabase/bootstrap/reports_baseline.sql y después las migraciones ordenadas por fecha. En una existente, revisa el historial y aplica solo las que falten. Las dos ampliaciones están aplicadas en Informa VE Pruebas; en la base principal se aplicó anteriormente la del ciclo de vida.

```sql
select service, status, count(*) from public.reports
group by service, status order by service, status;

select id, created_at, closed_at, closed_at - created_at as duration
from public.reports where closed_at is not null;
```

Antes de una migración en producción, verifica las copias disponibles en el plan. Si necesitas una exportación lógica, usa pg_dump con conexión segura desde un entorno autorizado y protégela como datos de la plataforma. Prueba la restauración en otra base con pg_restore. Evita poner la cadena de conexión en Git o en capturas. Guarda esquema e historial de migraciones junto con la copia y registra cuándo se verificó la restauración.
