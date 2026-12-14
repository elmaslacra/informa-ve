# Manual de mantenimiento y despliegue

## Preparar el equipo

Instala Git, Node.js y VS Code. El entorno de Vercel tiene Node 26.x configurado. Abre Windows CMD y descarga la rama interna. Si el repositorio ya existe, haz git status antes de actualizar la rama para conservar tus cambios.

```cmd
git clone --branch feature/beta-interna https://github.com/elmaslacra/informa-ve.git
cd informa-ve
npm install
npm run dev
npm run build
git status
```

La dependencia de MapLibre se fijó en package.json y falta sincronizar el lockfile desde un entorno con acceso al registro. Una vez actualizado y revisado, usa npm ci en instalaciones reproducibles. Para abrir el proyecto con el comando de VS Code, usa code . desde el directorio si el comando está instalado.

## Variables y aislamiento

En local, añade la configuración a .env.local y comprueba que Git la ignore. En Vercel, entra en Project Settings, Environment Variables. Las variables de la beta se limitan a Preview y a la rama feature/beta-interna. NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY identifican el proyecto aislado. INFORMA_SUPABASE_SERVICE_KEY, INFORMA_ACTOR_SECRET e INFORMA_ADMIN_PASSWORD pertenecen únicamente al servidor y deben guardarse como sensibles. No uses las claves de la base principal con datos ficticios. Al cambiar una variable, crea un despliegue nuevo y confirma qué commit estás probando.

## Probar, diagnosticar y revertir

Abre Deployments en Vercel, selecciona el commit y revisa Build Logs. Una compilación correcta confirma que el proyecto se construyó. Prueba después GET /api/incidencias, el mapa, el formulario, el cierre y /admin. Si la API devuelve 503, revisa variables y ámbito. Un 502 apunta a fallo de conexión, permisos, función inexistente o error de Supabase. Revisa la migración y el proyecto vinculado. Evita imprimir cuerpos, cabeceras o valores secretos en los logs.

Para volver a un estado anterior en Preview, abre un despliegue anterior protegido o revierte el commit en la rama. El rollback de código no cambia la base de datos. Para modificar el esquema, usa una migración revisada y prueba primero en el proyecto aislado. Las funciones usadas para moderación no se han aplicado en producción. La URL principal sigue en el prototipo.

## Costes

No se contrataron servicios. La organización Supabase está en Free y el segundo proyecto usa la capacidad gratuita disponible. Supervisa las cuotas de Vercel y Supabase. El alojamiento cartográfico propio, las copias avanzadas o el aumento de tráfico pueden exigir presupuesto y aprobación.
