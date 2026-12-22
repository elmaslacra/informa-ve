# Proyecto Arrakis

## Línea de base

La beta se mantiene en `feature/beta-interna` y la edición pública en `main`. El 22 de diciembre de 2026 la beta estaba siete commits por detrás. Se recuperó la base de código de producción en la rama beta y se sincronizaron allí las migraciones de Gas e Historial. Las vistas previas anteriores conservan la lectura, pero sus funciones de escritura se retiraron en la base de pruebas para que todas las escrituras utilicen la verificación actual. La base **Informa VE Pruebas** tiene su propio proyecto y sus propias claves. La vista previa existente requiere autenticación de Vercel. La API y Arrakis rechazan otra base bajo la configuración Preview de este proyecto. La producción pública queda fuera de esta intervención.

## Acceso de operadores

La beta retira la ruta administrativa anterior. Arrakis se sirve en una dirección variable, sin enlaces públicos, con respuestas 404 para rutas o permisos incorrectos. Su existencia se protege principalmente con autenticación. La página de entrada se abre con `?acceso=1` para el operador que ya entró a la vista previa y conoce la dirección. Vercel puede mostrar primero su propia pantalla de autenticación. La dirección del panel y el tráfico podrían aparecer en los registros de infraestructura del proveedor. Limita quién tiene acceso a ellos.

1. En **Supabase → Informa VE Pruebas → Authentication → Users**, crea la cuenta de operador autorizada. Mantén el correo y la contraseña en el gestor de contraseñas de la persona operadora.
2. En **SQL Editor**, autoriza su UUID de Auth en `informa_private.arrakis_operators`. Puedes revocarlo por SQL cambiando `active` a `false`. Arrakis verifica la autorización y la sesión vigente en la base en cada lectura o acción.
3. En una terminal local, configura la URL y la clave publicable de **Informa VE Pruebas**, y ejecuta el asistente de TOTP. Muestra un QR en un servidor temporal en loopback. Nunca pegues la contraseña, el QR ni sus códigos en un chat.
4. Genera 32 bytes aleatorios en hexadecimal con el gestor de contraseñas o con Node en una terminal privada. Guárdalos como `ARRAKIS_PATH_TOKEN` sensible en **Vercel → informa-ve → Settings → Environment Variables → Preview → feature/beta-interna**. Conserva una copia en el gestor de contraseñas. Redeploy de esa vista previa. La dirección se compone del origen de la vista previa, el prefijo `/proyecto-arrakis-` y el valor. Abre esa dirección con `?acceso=1`. Usa correo, contraseña y el código TOTP.
5. Para rotar la dirección, sustituye el valor y vuelve a desplegar. Las vistas previas anteriores conservan sus variables originales. Si hubo una filtración, retira esos despliegues protegidos cuando proceda y revoca o revisa las sesiones de los operadores.

```sql
insert into informa_private.arrakis_operators(user_id)
values ('UUID_DEL_OPERADOR'::uuid);
```

```cmd
set NEXT_PUBLIC_SUPABASE_URL=https://sycyxsakxmecnsuxdzjk.supabase.co
set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=CLAVE_PUBLICABLE_DE_PRUEBAS
node scripts\arrakis-enroll.mjs
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Arrakis usa cookies Secure, HttpOnly y SameSite=Strict, una sesión operativa de 15 minutos, comprobación del origen en formularios y autorización AAL2 en PostgreSQL. Las operaciones sensibles se auditan. Consideramos preferible un despliegue privado separado con el mismo repositorio y aislamiento de credenciales para operar en producción. La beta aprovecha la vista previa protegida existente. No se contrató otro proyecto ni se habilitó un dominio público para Arrakis.

## Reglas y decisiones

- Un bloqueo transaccional por actor impide abrir dos incidencias activas de la misma categoría. Para otras incidencias se aplica a la denuncia pendiente. Los duplicados geográficos se comprueban dentro del mismo municipio, categoría y sector normalizado, con tolerancia de aproximadamente una cuadra por eje. En el mapa se conservan reportes de sectores con nombres distintos.
- La primera aparición se registra después de haber verificado un intento de participación. Por defecto, un colaborador debe llevar al menos 24 horas desde su primera aparición y haber aparecido antes del reporte. La separación inicial de votos es de 30 segundos. Tres votos distintos cierran el caso comunitario. El autor dispone de su propio cierre, útil para comunidades pequeñas. El historial etiqueta ambos cierres y conserva los registros antiguos con la clasificación disponible.
- El umbral inicial de cinco minutos mide el tiempo transcurrido entre la publicación y el cierre en el servidor. Las horas declaradas por los ciudadanos se muestran por separado. Un cierre breve queda excluido de la lectura pública y se puede validar manualmente. Tres cierres breves realizados por el propio autor en 30 días generan una alerta de revisión. Tres cierres realizados por terceros nunca activan por sí solos esa alerta contra el autor.
- La confianza combina antigüedad y puntos acreditados por el operador tras revisar participaciones legítimas. Se muestran los niveles Inicial, Confiable, Alta confianza, Restringido y Bloqueado. Las corroboraciones recíprocas no conceden puntos automáticamente. El total requerido para cierres y los niveles se pueden ajustar. Un identificador representa un navegador y una persona puede disponer de varios.
- El modo reforzado dura 30 minutos, amplía las esperas, duplica la antigüedad mínima para cierres y retiene reportes de identificadores sin puntos. El modo automático está desactivado por defecto. Cuando se habilita exige un umbral de rechazos de cierre y separación de votos en la misma hora. El volumen general de publicaciones por sí solo no activa el modo. Separar alerta de restricción permite distinguir un apagón de un abuso.
- Las imágenes de denuncias pasan a WebP de tamaño limitado sin metadatos embebidos, en un bucket privado. El panel verifica el permiso de operador antes de servir cada foto. La aplicación no publica esas imágenes. Las propias imágenes pueden contener personas o señales identificativas y deben moderarse.

## Turnstile

La beta usa las claves oficiales de prueba y solo puede aceptarlas si está conectada a Informa VE Pruebas. El modo Managed requiere claves reales, dominios esperados y coincidencia de acción. Los tokens reales se canjean una vez en la base mediante un digest temporal, con una ventana de diez minutos. La purga de digests caducados debe integrarse en el mantenimiento programado. Solo se carga el widget al participar. La lectura del mapa sigue disponible si falla la comprobación.

Cuando autorices la integración real:

1. Crea la cuenta en Cloudflare y entra en **Turnstile → Add widget**. Selecciona **Managed** e incorpora solo los hostnames oficiales autorizados, sin protocolo ni rutas. Turnstile puede usarse aunque el DNS siga en otro proveedor.
2. En **Vercel → informa-ve → Settings → Environment Variables**, añade la clave del sitio como `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, la clave secreta como `TURNSTILE_SECRET_KEY` sensible, `TURNSTILE_MODE=managed` y los hostnames permitidos como `TURNSTILE_HOSTNAMES`, separados por comas. Selecciona exclusivamente el entorno y la rama aprobados. No reutilices secretos entre entornos.
3. Despliega y comprueba reporte, corroboración, cierre, verificación fallida y lectura del mapa. El módulo indica si las claves están configuradas, las claves de prueba no certifican la configuración real.

Cloudflare recibe la solicitud del navegador para mostrar el widget. La llamada de Siteverify desde el servidor no incorpora `remoteip`. Vercel, Cloudflare, Supabase y los proveedores de mapa pueden procesar metadatos en sus propios servicios. Revisa retención y herramientas de registro de cada cuenta antes de ampliar el acceso.

Fuentes de operación: [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [claves de prueba](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) y [MFA de Supabase](https://supabase.com/docs/guides/auth/auth-mfa).

## Continuidad, disponibilidad y copias

- La página de dominios lee una lista cerrada y auditada. Un operador debe verificar control DNS y TLS antes de autorizar un dominio. Los futuros dominios deben servir el mismo código y base mediante aliases o despliegues de respaldo, sin redirección obligatoria. Añádelos a los hostnames de Turnstile cuando existan. La lista no provisiona DNS ni emite certificados.
- El almacenamiento web se separa por origen. No se comparten identificadores automáticamente ni se introducen huellas del dispositivo. Una futura transferencia voluntaria puede usar un comprobante de un solo uso, caducidad breve y revocación del origen anterior. Hay que diseñar la recuperación y los límites antes de activar la transferencia.
- `/api/salud` realiza una consulta mínima a Supabase desde el alojamiento. Arrakis permite registrar mediciones observadas de DNS, alojamiento, Supabase, cartografía y redes, con fuente y fecha. No hay un monitor regional conectado. Para medir desde Venezuela, usa evidencias de [OONI Explorer](https://ooni.org/support/ooni-explorer/) y [VE sin Filtro](https://vesinfiltro.com/), o voluntarios informados desde redes distintas. Distingue anomalía de bloqueo confirmado. Registra fuentes y horas sin identificar a las personas.
- El plan Hobby de Vercel documenta una regla de rate limiting dentro de sus reglas personalizadas. Los criterios IP y JA4 los aplica el proveedor. Antes de activar la regla, revisa el tratamiento de metadatos y comprueba en un proyecto de prueba que un pico legítimo sea tolerado. [Vercel WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)
- Para respaldo independiente, evalúa un alojamiento compatible con Next.js y copia las mismas variables con privilegios equivalentes. Verifica rutas de servidor, límites, región, TLS, acceso a recursos y un plan de retorno. La segunda copia sirve el mismo proyecto y la misma base, con una única fuente pública de datos.
- La PWA mantiene su manifiesto. La próxima ampliación debería mostrar una instantánea con fecha de captura y permitir borradores locales, sin enviar automáticamente. Al recuperar acceso, exige confirmar el borrador y la hora original del hecho, además de Turnstile. Evita cachear Arrakis, las sesiones y las imágenes privadas en un service worker.
- Supabase recomienda copias lógicas fuera de plataforma para Free. Programa una exportación diaria al almacenamiento cifrado bajo tu control y revisa alertas de fallo y retención. Separa esquema, datos, roles y objetos de Storage. Antes de subir datos reales, realiza un ensayo de restauración con datos ficticios en un proyecto autorizado, verifica recuentos, roles, RLS, RPC y objetos. El volcado SQL no incluye el binario de las fotos. No se configuraron destinos privados ni automatizaciones de backup en este cambio. [Copias de Supabase](https://supabase.com/docs/guides/platform/backups)

## Comunicado para redes

> Informa VE publica sus direcciones oficiales en informa-ve.vercel.app/dominios-oficiales. Consulta esa lista antes de abrir enlaces que recibas. Los sitios que no figuren ahí carecen de autorización de Informa VE. Si encuentras una posible suplantación, envíanos el enlace por un canal oficial para revisarlo. Para darte voz, no necesitamos saber tu nombre.

El comunicado queda preparado para revisión. Como ampliación, se puede firmar la lista con una herramienta de firma establecida, custodiar la clave fuera del alojamiento web y publicar la clave de verificación por un canal separado.

## Verificación y límites

`supabase/tests/arrakis.sql` comprueba reglas y permisos con datos temporales. Ejecuta las pruebas únicamente en Informa VE Pruebas. `node scripts/verify-arrakis.mjs` comprueba Siteverify con las claves oficiales de prueba y usa respuestas simuladas para probar las comprobaciones de hostname y acción. También verifica la conversión y retirada de metadatos de imágenes. El estado de construcción de Vercel no sustituye la comprobación de la API. El acceso autenticado real a Arrakis requiere que el operador complete su primer enrolamiento. Las mediciones por operador venezolano, el alojamiento de respaldo y el simulacro automatizado de restauración quedan sujetos a una fuente de mediciones y un destino privado autorizados.

## Ensayo de copias cifradas

El [procedimiento de copia y recuperación](recuperacion-arrakis.md) incluye cifrado, comprobación y restauración en PostgreSQL local. Describe qué datos conserva el volcado, qué dependencias requieren un respaldo separado y cómo programar una tarea diaria.
