# Manual de base de datos

## Modelo

PostgreSQL conserva datos, reglas y transacciones. Supabase aloja PostgreSQL y publica una API. La tabla `public.reports` usa UUID, ubicación, texto de la incidencia y un servicio entre electricidad, agua, aseo urbano, gas y otras incidencias. `status` admite activo y resuelto. `closed_at` conserva el momento en que se confirmó el cierre, `confirmation_count` guarda hasta tres confirmaciones de restablecimiento y `hidden_at` controla la visibilidad tras moderar.

Para electricidad, `outage_at` guarda la hora aportada por quien reportó el corte y `restored_at` registra la estimación de regreso. `outage_corroborations` cuenta navegadores distintos que corroboraron el corte que reportó otro navegador. Las incidencias que ya estaban archivadas al añadir esas columnas conservan el recuento vacío. La política `reports_public_active_only` restringe las lecturas con los roles públicos a incidencias activas y se aplica junto con la política de moderación existente. Las horas de regreso y las corroboraciones de los reportes cerrados permanecen disponibles para operadores autorizados.

informa_private.participation guarda la representación derivada del navegador, la acción, el reporte y la fecha. Su clave compuesta impide duplicar un voto. informa_private.moderation_log guarda el identificador de incidencia, la acción, el motivo y la fecha. El esquema privado y sus tablas quedan fuera de las consultas públicas. Los reportes ocultos se excluyen por RLS.

## Escritura y concurrencia

`submit_national_incidence` serializa solicitudes del mismo identificador derivado, detecta el reintento con el mismo UUID y aplica un máximo de cinco publicaciones por hora. `corroborate_outage` bloquea la fila del corte y registra una corroboración por navegador mientras siga abierto. `confirm_restoration` bloquea la fila, comprueba el voto compuesto y registra el cierre en la tercera confirmación. Los identificadores adicionales no incrementan el contador de una incidencia resuelta. Las horas aportadas se interpretan en `America/Caracas`. `moderate_incidence` registra la acción y su auditoría en una transacción. Estas funciones requieren `service_role`.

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

En una base vacía, aplica primero `supabase/bootstrap/reports_baseline.sql` y después las migraciones ordenadas por fecha. En una existente, revisa el historial y aplica solo las que falten.

```sql
select service, status, count(*) from public.reports
group by service, status order by service, status;

select id, created_at, closed_at, closed_at - created_at as duration
from public.reports where closed_at is not null;
```

Antes de una migración en producción, verifica las copias disponibles en el plan. Si necesitas una exportación lógica, usa pg_dump con conexión segura desde un entorno autorizado y protégela como datos de la plataforma. Prueba la restauración en otra base con pg_restore. Evita poner la cadena de conexión en Git o en capturas. Guarda esquema e historial de migraciones junto con la copia y registra cuándo se verificó la restauración.
