# Hoja de ruta

## Estado de la beta interna

La rama feature/beta-interna contiene persistencia y cierre colaborativo, reloj de Caracas, mapa vectorial con agrupación y alternativa ligera, interfaz responsive, historial reciente, manifiesto PWA y panel de moderación. La base gratuita Informa VE Pruebas separa los datos ficticios de la base principal. El sitio principal sigue sirviendo el prototipo. Las decisiones de diseño y el estilo Liberty se pueden ajustar con el fundador después de probar la vista interna.

## Prioridad 1 · Validación previa a la beta pública

1. Comprueba en Vercel que la credencial de servidor del proyecto aislado está aplicada a la rama interna. Configura la contraseña del panel y vuelve a desplegar.
2. Publica pruebas identificadas de los tres servicios, recarga y abre la vista en otro contexto autorizado. Confirma la permanencia y comprueba que el mismo navegador no suma dos votos.
3. Completa el cierre con tres perfiles y verifica el reloj al cambiar de minuto, duración, filtros, agrupación, reversión de moderación y acceso administrativo.
4. Haz pruebas reales en Android y iOS y en conexión lenta. Comprueba el mapa ligero y la opción de instalación. El manifiesto no incluye sincronización ni un modo sin conexión.
5. Actualiza el lockfile, añade paginación al historial y valida los permisos y la política de privacidad en el entorno que se vaya a publicar.

## Prioridad 2 · Preparación del lanzamiento

Elimina los ejemplos del prototipo cuando apruebes la actualización del sitio público. Aplica la migración de moderación en producción tras revisar el plan de recuperación. Define quién modera, cómo se atienden reportes sensibles y cómo se documentan correcciones. Mantén visibles los límites de las confirmaciones comunitarias. Revisa la privacidad del fundador, los correos, Vercel, GitHub y su historial antes del anuncio. El canal inicial acordado es web y PWA.

## Prioridad 3 · Expansión y sostenibilidad

Antes de salir de Carabobo, incorpora límites geográficos municipales, paginación por fecha y área, índices para consultas espaciales si el tráfico lo pide y criterios de calidad para cada nuevo estado. Evalúa cartografía propia con PMTiles u OpenMapTiles si los requisitos de privacidad o rendimiento cambian. Después, considera transporte colaborativo, estadísticas, tarjetas compartibles y encuestas voluntarias. Cualquier estudio destinado a terceros debe evaluarse como agregado, con controles contra reidentificación.

Los costes actuales usan recursos gratuitos. El almacenamiento, las copias, el ancho de banda y la cartografía propia son los principales costes potenciales. Contratar servicios y lanzar al público requieren aprobación del fundador.
