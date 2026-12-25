# Consulta y publicación en línea

El mapa y la lista de incidencias activas se consultan en línea. Las versiones anteriores que guardaban una consulta local eliminan su caché al actualizarse. La consulta guardada también se limpia al abrir el mapa en línea.

Para publicar, marca el punto afectado en el mapa y completa el formulario con conexión. Si se interrumpe la conexión, puedes mantener abierto el formulario y publicarlo cuando vuelva. La aplicación conserva los campos mientras el formulario sigue abierto.

La prueba comprueba que la limpieza se limita a la caché y los datos de consultas de versiones anteriores.

```cmd
node --test scripts/verify-continuity.mjs
```
