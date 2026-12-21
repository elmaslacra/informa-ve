# Cartografía municipal

El servidor identifica el estado y el municipio al marcar un punto. Consulta los contornos municipales guardados en `lib/venezuelaMunicipalities.json` y calcula si el punto está dentro del polígono. Repite el cálculo al publicar con la precisión de tres decimales que usa la base de datos. El formulario envía el punto elegido a Informa VE para identificar la zona. La consulta de ubicación prescinde del identificador del navegador y no crea registros en Supabase.

La fuente es *Venezuela (Bolivarian Republic of) – Subnational Administrative Boundaries*, datos de OCHA Venezuela distribuidos por Humanitarian Data Exchange bajo [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Capa `ven_admin2.geojson`, versión 1 con fecha de actualización del 18 de diciembre de 2026. La adaptación conserva las 335 entidades municipales y la geometría de Dependencias Federales. Simplifica los contornos con un intervalo de 40 m y guarda el nombre y la extensión de cada polígono. Las islas de Dependencias Federales que figuran en la capa se muestran como **Sin municipio**. Los puntos fuera de la cobertura deben recolocarse. Los límites son aproximados y sirven para clasificar reportes. [Fuente de datos](https://data.humdata.org/dataset/cod-ab-ven)

Para regenerar los datos desde Windows CMD, descarga el paquete GeoJSON de la fuente y extrae `ven_admin2.geojson`. Desde la raíz del repositorio, con el archivo descargado en la carpeta superior, ejecuta:

```cmd
npx --yes --package mapshaper@0.8.25 mapshaper ..\ven_admin2.geojson -filter-fields adm1_name,adm2_name -simplify dp interval=40m keep-shapes -o format=geojson precision=0.00001 ..\ven_admin2_simplified.geojson
node scripts\prepare-municipalities.mjs ..\ven_admin2_simplified.geojson
npm run build
```
