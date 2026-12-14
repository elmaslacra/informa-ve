"use client";

import { useEffect, useRef, useState } from "react";
import { Map as LibreMap, NavigationControl, Popup, Marker, type GeoJSONSource, type MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Report } from "../types/report";
import RasterMap from "./Map";

type Location = { lat: number; lon: number };
type Props = {
  reports: Report[];
  location: Location | null;
  onLocationSelect: (location: Location) => void;
};

const source = "incidencias";

export default function VectorMap(props: Props) {
  const { reports, location, onLocationSelect } = props;
  const container = useRef<HTMLDivElement>(null);
  const marker = useRef<Marker | null>(null);
  const [map, setMap] = useState<LibreMap | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!container.current || fallback) return;
    let instance: LibreMap;
    try {
      instance = new LibreMap({
        container: container.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [-68.005, 10.235],
        zoom: 11,
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
        renderWorldCopies: false,
        cooperativeGestures: true,
        transformRequest: (url) => ({ url, referrerPolicy: "no-referrer" }),
      });
    } catch {
      const timer = setTimeout(() => setFallback(true), 0);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setFallback(true), 20000);
    instance.addControl(new NavigationControl({ showCompass: false }), "top-left");
    instance.once("load", () => {
      clearTimeout(timer);
      instance.addSource(source, {
        type: "geojson", data: { type: "FeatureCollection", features: [] },
        cluster: true, clusterRadius: 42, clusterMaxZoom: 15,
      });
      instance.addLayer({
        id: "report-clusters", source, type: "circle",
        filter: ["has", "point_count"],
        paint: { "circle-color": "#163f43", "circle-radius": 18, "circle-stroke-width": 2, "circle-stroke-color": "#fff" },
      });
      instance.addLayer({
        id: "cluster-count", source, type: "symbol",
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13 },
        paint: { "text-color": "#fff" },
      });
      instance.addLayer({
        id: "report-points", source, type: "circle",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["match", ["get", "service"], "luz", "#ae5805", "agua", "#1266c5", "#19754e"],
          "circle-opacity": ["case", ["==", ["get", "status"], "resuelto"], 0.45, 1],
          "circle-radius": 8, "circle-stroke-width": 2, "circle-stroke-color": "#fff",
        },
      });
      setMap(instance);
    });
    instance.on("webglcontextlost", () => setFallback(true));
    return () => {
      clearTimeout(timer);
      marker.current?.remove();
      marker.current = null;
      instance.remove();
    };
  }, [fallback]);

  useEffect(() => {
    if (!map || fallback) return;
    const reportsSource = map.getSource<GeoJSONSource>(source);
    reportsSource?.setData({
      type: "FeatureCollection",
      features: reports.map((report) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [report.lon, report.lat] },
        properties: { id: report.id, service: report.service, status: report.status ?? "activo" },
      })),
    });
    const handleClick = (event: MapMouseEvent) => {
      const [hit] = map.queryRenderedFeatures(event.point, {
        layers: ["report-points", "report-clusters"],
      });
      if (hit && hit.geometry.type === "Point") {
        const [lng, lat] = hit.geometry.coordinates;
        if (hit.layer.id === "report-clusters") {
          void reportsSource?.getClusterExpansionZoom(hit.properties.cluster_id).then((zoom) => {
            if (map.getContainer().isConnected) map.easeTo({ center: [lng, lat], zoom });
          }).catch(() => undefined);
        } else {
          const report = reports.find((item) => item.id === hit.properties.id);
          if (report) {
            new Popup().setLngLat([lng, lat])
              .setText(`${report.sector} · ${report.municipality} · ${report.status === "resuelto" ? "Resuelta" : "Abierta"}`)
              .addTo(map);
          }
        }
        return;
      }
      const coordinates = event.lngLat;
      onLocationSelect({ lat: Number(coordinates.lat.toFixed(3)), lon: Number(coordinates.lng.toFixed(3)) });
    };
    map.on("click", handleClick);
    return () => { map.off("click", handleClick); };
  }, [map, reports, onLocationSelect, fallback]);

  useEffect(() => {
    if (!map || fallback) return;
    marker.current?.remove();
    marker.current = location
      ? new Marker({ color: "#163f43" }).setLngLat([location.lon, location.lat]).addTo(map)
      : null;
  }, [map, location, fallback]);

  if (fallback) return <RasterMap {...props} />;
  return (
    <>
      <div ref={container} className="vector-map" aria-label="Mapa de incidencias de Carabobo" />
      <button className="light-map-toggle" type="button" onClick={() => setFallback(true)}>Mapa ligero</button>
    </>
  );
}
