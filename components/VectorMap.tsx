"use client";

import { useEffect, useRef, useState } from "react";
import { Map as LibreMap, NavigationControl, Marker, LngLat, type GeoJSONSource, type MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { services, serviceDetails, type Report } from "../types/report";
import type { Zone } from "./ZoneSearch";
import { constrainMapCenter, nationalMapView, outsideVenezuela } from "../lib/venezuelaBoundary";
import { caracasMapCenter, libertyMapStyle } from "../lib/mapStyle";
import { drawServiceIcon } from "../lib/serviceIcons";
import RasterMap from "./Map";

type Location = { lat: number; lon: number };
type Props = {
  reports: Report[];
  zone: Zone | null;
  onCenterChange: (center: Location) => void;
  location: Location | null;
  onLocationSelect?: (location: Location) => void;
  onReportSelect: (report: Report) => void;
};

const source = "incidencias";

function mapFeatures(reports: Report[]) {
  const groups = new Map<string, Report[]>();
  for (const report of reports) {
    const key = `${report.lon},${report.lat}`;
    const group = groups.get(key);
    if (group) group.push(report);
    else groups.set(key, [report]);
  }
  return [...groups.values()].flatMap((group) => group.map((report, index) => {
    // Separate coincident markers in screen pixels and keep their stored coordinates.
    const angle = 2 * Math.PI * index / group.length;
    const radius = group.length > 1 ? Math.max(19, group.length * 3.2) : 0;
    return {
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [report.lon, report.lat] },
      properties: {
        id: report.id, service: report.service, status: report.status ?? "activo",
        offset: [Math.cos(angle) * radius, Math.sin(angle) * radius],
      },
    };
  }));
}

function addReportIcons(map: LibreMap) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return false;

  for (let mask = 1; mask < (1 << services.length); mask += 1) {
    const icons = services.filter((_, index) => mask & (1 << index));
    canvas.width = (icons.length * 24 + 8) * 2;
    canvas.height = 64;
    context.scale(2, 2);
    icons.forEach((service, index) => drawServiceIcon(context, service, 4 + index * 24, 4, 24, true));
    map.addImage(`cluster-services-${mask}`, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: 2 });
  }
  for (const service of services) {
    canvas.width = 56;
    canvas.height = 56;
    context.scale(2, 2);
    drawServiceIcon(context, service, 2, 2, 24, true);
    map.addImage(`report-service-${service}`, context.getImageData(0, 0, 56, 56), { pixelRatio: 2 });

    canvas.width = 36;
    canvas.height = 36;
    context.beginPath();
    context.arc(18, 18, 15, 0, 2 * Math.PI);
    context.fillStyle = serviceDetails[service].color;
    context.fill();
    context.lineWidth = 3;
    context.strokeStyle = "#fff";
    context.stroke();
    map.addImage(`report-point-${service}`, context.getImageData(0, 0, 36, 36), { pixelRatio: 2 });
  }
  return true;
}

export default function VectorMap(props: Props) {
  const { reports, location, onLocationSelect, onReportSelect, zone, onCenterChange } = props;
  const container = useRef<HTMLDivElement>(null);
  const marker = useRef<Marker | null>(null);
  const [map, setMap] = useState<LibreMap | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const element = container.current;
    if (!element || fallback) return;

    const getOverview = () => nationalMapView(element.clientWidth, element.clientHeight, 512);
    let overview = getOverview();
    let instance: LibreMap;
    try {
      instance = new LibreMap({
        container: element,
        style: libertyMapStyle,
        center: caracasMapCenter,
        zoom: 12,
        minZoom: overview.zoom,
        maxZoom: 22,
        transformConstrain(center, zoom) {
          const nextZoom = Math.max(overview.zoom, Math.min(zoom, 22));
          const { lat, lon } = constrainMapCenter(center.lat, center.lng, nextZoom, overview.zoom);
          return { center: new LngLat(lon, lat), zoom: nextZoom };
        },
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
        renderWorldCopies: false,
        transformRequest: (url) => ({ url, referrerPolicy: "no-referrer" }),
      });
    } catch {
      const timer = setTimeout(() => setFallback(true), 0);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setFallback(true), 20000);
    const updateOverview = () => {
      if (!element.clientWidth || !element.clientHeight) return;
      const previousMinZoom = overview.zoom;
      const wasOverview = instance.getZoom() <= previousMinZoom + 0.001;
      overview = getOverview();
      instance.setMinZoom(overview.zoom);
      if (wasOverview) instance.jumpTo({ center: [overview.lon, overview.lat], zoom: overview.zoom });
    };
    instance.on("resize", updateOverview);
    instance.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    instance.once("load", () => {
      clearTimeout(timer);
      if (!addReportIcons(instance)) {
        setFallback(true);
        return;
      }
      instance.addSource("outside-venezuela", { type: "geojson", data: outsideVenezuela });
      instance.addLayer({
        id: "outside-venezuela", source: "outside-venezuela", type: "fill",
        paint: { "fill-color": "#172b43", "fill-opacity": 0.07 },
      });
      instance.addSource(source, {
        type: "geojson", data: { type: "FeatureCollection", features: [] },
        cluster: true, clusterRadius: 42, clusterMaxZoom: 15,
        clusterProperties: {
          electricity: ["max", ["case", ["==", ["get", "service"], "luz"], 1, 0]],
          water: ["max", ["case", ["==", ["get", "service"], "agua"], 2, 0]],
          sanitation: ["max", ["case", ["==", ["get", "service"], "aseo"], 4, 0]],
          gas: ["max", ["case", ["==", ["get", "service"], "gas"], 8, 0]],
          other: ["max", ["case", ["==", ["get", "service"], "otra"], 16, 0]],
        },
      });
      instance.addLayer({
        id: "report-clusters", source, type: "symbol",
        filter: ["has", "point_count"],
        layout: {
          "icon-image": ["concat", "cluster-services-", ["to-string",
            ["+", ["get", "electricity"], ["get", "water"], ["get", "sanitation"], ["get", "gas"], ["get", "other"]]]],
          "icon-allow-overlap": true,
        },
      });
      instance.addLayer({
        id: "report-points", source, type: "symbol",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["step", ["zoom"], ["concat", "report-service-", ["get", "service"]],
            16, ["concat", "report-point-", ["get", "service"]]],
          "icon-offset": ["array", "number", 2, ["get", "offset"]],
          "icon-allow-overlap": true,
        },
        paint: { "icon-opacity": ["case", ["==", ["get", "status"], "resuelto"], 0.6, 1] },
      });
      setMap(instance);
    });
    instance.on("webglcontextlost", () => setFallback(true));
    return () => {
      clearTimeout(timer);
      marker.current?.remove();
      marker.current = null;
      instance.off("resize", updateOverview);
      instance.remove();
    };
  }, [fallback]);

  useEffect(() => {
    if (!map || fallback) return;
    const reportsSource = map.getSource<GeoJSONSource>(source);
    reportsSource?.setData({
      type: "FeatureCollection",
      features: mapFeatures(reports),
    });
    const handleClick = (event: MapMouseEvent) => {
      if (onLocationSelect) {
        const { lat, lng } = event.lngLat;
        onLocationSelect({ lat: Number(lat.toFixed(3)), lon: Number(lng.toFixed(3)) });
        return;
      }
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
          if (report) onReportSelect(report);
        }
        return;
      }
    };
    map.on("click", handleClick);
    return () => { map.off("click", handleClick); };
  }, [map, reports, onLocationSelect, onReportSelect, fallback]);

  useEffect(() => {
    if (!map || fallback) return;
    marker.current?.remove();
    marker.current = location
      ? new Marker({ color: "#163f43" }).setLngLat([location.lon, location.lat]).addTo(map)
      : null;
  }, [map, location, fallback]);

  useEffect(() => {
    if (!map || !zone || fallback) return;
    map.easeTo({ center: [zone.lon, zone.lat], zoom: zone.state ? zone.zoom : map.getMinZoom() });
  }, [map, zone, fallback]);

  useEffect(() => {
    if (!map || fallback) return;
    function updateCenter() {
      if (!map) return;
      const { lat, lng } = map.getCenter();
      onCenterChange({ lat, lon: lng });
    }
    updateCenter();
    map.on("moveend", updateCenter);
    return () => { map.off("moveend", updateCenter); };
  }, [map, fallback, onCenterChange]);

  if (fallback) return <RasterMap {...props} />;
  return (
        <div ref={container} className="vector-map" aria-label="Mapa de incidencias de Venezuela" />
  );
}
