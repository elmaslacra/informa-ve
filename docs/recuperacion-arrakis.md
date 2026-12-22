# Copia y recuperación de Arrakis

## Alcance

La copia lógica cubre los esquemas `public` e `informa_private` de la base de Informa VE. Conserva incidencias, configuración, auditoría y sanciones, así como las definiciones y permisos de PostgreSQL. Excluye los datos del registro de operadores y los digests temporales de Turnstile. Los operadores se vuelven a autorizar con las cuentas de la instalación recuperada.

La automatización protege el volcado con **age**, mediante un archivo de destinatarios públicos. Solo la persona que conserva una identidad privada correspondiente puede descifrarlo. La copia se escribe primero con un nombre temporal y se publica en el destino cuando tanto el volcado como el cifrado finalizan. El destino debe admitir enlaces duros en el mismo sistema de archivos. Usa NTFS para Windows o un volumen local equivalente y sincroniza únicamente las copias finales cifradas a un segundo destino privado.

El archivo no incluye las imágenes de Storage, usuarios y sesiones de Supabase Auth, claves de proveedores, configuración de Vercel o zonas DNS. Antes de usar este procedimiento para una recuperación completa, exporta por separado los objetos privados mediante una sesión autorizada de Storage y conserva su nombre y contenido cifrado. Reaplica el bucket y la política de Storage desde la migración de Arrakis en el entorno recuperado, revisa los roles de Supabase y provisiona de nuevo los operadores. El manual de Arrakis describe las credenciales de despliegue. [Documentación de copias de Supabase](https://supabase.com/docs/guides/platform/backups)

## Preparación y ejecución diaria

1. Instala el cliente PostgreSQL de una versión igual o superior a la del servidor y el ejecutable oficial `age`. Guarda la identidad privada fuera del equipo que realiza las copias si es viable y conserva una segunda copia protegida. En el equipo de copia basta el archivo con la clave pública.
2. Crea un perfil `informa_pruebas` en el archivo de servicios de PostgreSQL. Usa las coordenadas del servidor o del pooler en modo sesión que muestre **Supabase → Informa VE Pruebas → Connect**, con base y usuario explícitos, TLS verificado y el certificado recomendado por Supabase. Introduce la contraseña en el archivo de contraseña de PostgreSQL, con permisos restringidos a la cuenta que ejecuta la tarea. Guarda esos archivos fuera del repositorio. Usa inicialmente solo el perfil de pruebas.
3. Programa el comando de copia cada día en el Programador de tareas de Windows o en cron. Ejecuta con la cuenta del servicio, una carpeta de trabajo fija y las tres variables de entorno. Vigila el código de salida, la existencia de una copia reciente y el espacio disponible. Envía alertas sin incluir contraseñas, cadenas de conexión o contenido de la base. No se instaló una tarea programada ni se configuró un destino remoto en este cambio.
4. Conserva al menos un segundo juego de copias protegido y comprueba periódicamente su integridad con `verify`. Establece la retención antes de automatizar la retirada de archivos. Con copias diarias, el objetivo operativo inicial es perder como máximo 24 horas desde la última copia válida. Mide el tiempo real de recuperación en cada simulacro.

Ejemplo para Windows CMD con rutas locales de prueba.

```cmd
set PGSERVICE=informa_pruebas
set "PGSERVICEFILE=C:\InformaPrivado\pg_service.conf"
set "PGPASSFILE=C:\InformaPrivado\pgpass.conf"
age-keygen -o C:\InformaPrivado\identidad-pruebas.txt
age-keygen -y C:\InformaPrivado\identidad-pruebas.txt > C:\InformaPrivado\destinatarios-pruebas.txt
node scripts\arrakis-backup.mjs backup C:\InformaPrivado\Copias C:\InformaPrivado\destinatarios-pruebas.txt
```

`age-keygen` se ejecuta una sola vez por identidad y fuera de la tarea de copia diaria. El script conserva las ACL incorporadas al volcado. Ejecuta la restauración como el propietario local que deba administrar los objetos recuperados.

## Ensayo aislado

1. Prepara una instancia local en `127.0.0.1` con los roles de Supabase y las dependencias de Auth y Storage. Crea una base vacía con prefijo `arrakis_restore_`. Usa un directorio temporal privado sobre un volumen cifrado. Allí se descifra el volcado antes de restaurar, y el script retira su archivo temporal al terminar.
2. Comprueba el archivo con `verify`. El comando verifica el descifrado y el índice del archivo. El ensayo de restauración verifica además los datos.
3. Ejecuta `restore-local` con la base y puerto explícitos. El script rechaza un destino que ya tenga tablas en `public` o un esquema `informa_private`. La restauración aplica el volcado en una transacción.
4. Compara los recuentos, verifica una incidencia, una entrada de auditoría y los permisos de lectura y escritura. Ejecuta `supabase/tests/arrakis.sql` únicamente contra la instancia aislada y registra el resultado. Prueba después las dependencias gestionadas de Supabase, el repositorio de imágenes y el acceso de un operador real antes de cualquier cambio de servicio.

```cmd
node scripts\arrakis-backup.mjs verify C:\InformaPrivado\Copias\ARCHIVO.dump.age C:\InformaPrivado\identidad-pruebas.txt C:\InformaPrivado\Temporal
node scripts\arrakis-backup.mjs restore-local C:\InformaPrivado\Copias\ARCHIVO.dump.age C:\InformaPrivado\identidad-pruebas.txt C:\InformaPrivado\Temporal arrakis_restore_ensayo 5432 postgres
```

Fuentes de operación. [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html), [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) y [age](https://github.com/FiloSottile/age).

## Resultado verificable

El ensayo local con PostgreSQL 17.12 y age 1.2.1 restauró una incidencia y una entrada de auditoría sintéticas. La base recuperada conservó las restricciones de la API y pasó las pruebas SQL de Arrakis. El ensayo rechazó un archivo truncado y una segunda restauración en la base ocupada. Las dependencias locales de Auth y Storage eran estructuras de prueba. Esto deja pendiente un ensayo del ciclo completo con cuentas, objetos y servicios gestionados de Supabase.

Para repetirlo en Linux o WSL, con los ejecutables de PostgreSQL, age y Node.js en PATH, usa `bash scripts/verify-arrakis-restore.sh`. El ensayo inicia un clúster temporal de PostgreSQL en loopback con datos sintéticos y lo retira al terminar.
