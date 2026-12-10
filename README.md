# Informa VE

Prototipo del piloto de Carabobo. Muestra tres reportes ficticios de cortes de luz. Al seleccionar un sector, el mapa se centra en su ubicación aproximada.

## Ejecutar en VS Code

Abre una terminal en la carpeta del repositorio y ejecuta:

```sh
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). El mapa requiere conexión con OpenStreetMap.

## Archivos principales

- `app/page.tsx` contiene la pantalla, los reportes de prueba y la selección del mapa.
- `app/globals.css` contiene los estilos y el ajuste para móvil.
- `app/layout.tsx` define el idioma y los metadatos de la página.

Ejecuta `npm run build` para comprobar la compilación de producción.
