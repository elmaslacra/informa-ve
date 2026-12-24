# Informa VE

Mapa ciudadano independiente para reportar incidencias de electricidad, agua, aseo urbano y gas en Venezuela. Las denuncias de otras incidencias pasan por revisión.

El mapa y la API pública muestran las incidencias abiertas. Los registros de incidencias resueltas se conservan para consulta autorizada.

- [Sitio oficial](https://informa-ve.vercel.app/)
- Rama principal `main`

## Desarrollo en Windows CMD

```cmd
git clone https://github.com/elmaslacra/informa-ve.git
cd informa-ve
npm install
npm run dev
npm run build
```

La instalación necesita la configuración de Supabase que describe el manual de mantenimiento. Usa el proyecto aislado Informa VE Pruebas para datos ficticios. Vercel protege las vistas previas con autenticación. La activación de escritura y del panel depende de credenciales de servidor. No guardes valores de credenciales en el repositorio.

## Manuales

- [Manual de usuario](docs/01-usuario.md)
- [Manual de administración](docs/02-administracion.md)
- [Manual de desarrollo y arquitectura](docs/03-desarrollo.md)
- [Manual de base de datos](docs/04-base-de-datos.md)
- [Manual de mantenimiento y despliegue](docs/05-mantenimiento.md)
- [Manual de privacidad y seguridad](docs/06-privacidad.md)
- [Hoja de ruta](docs/07-hoja-de-ruta.md)
- [Cartografía municipal](docs/cartografia-municipal.md)

## Verificación

Las pruebas SQL en Supabase aislado cubrieron publicación en los tres servicios, reintento con el mismo UUID, voto duplicado, cierre con tres identificadores, cinco confirmaciones lanzadas en paralelo, conservación del historial, duración y ocultar/restaurar mediante la política pública. Vercel compiló y sirvió HTML, API de lectura y manifiesto. La escritura desde un navegador, la interacción visual y la administración autenticada requieren la configuración y las pruebas descritas en la hoja de ruta.

## Seguridad y operaciones

Consulta el [manual de Proyecto Arrakis](docs/arrakis.md) para el flujo de la beta, la moderación y los requisitos de activación.
