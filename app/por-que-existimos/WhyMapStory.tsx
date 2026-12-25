"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { FilterSpecification, Map as LibreMap, Marker as LibreMarker, SymbolLayerSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { caracasMapCenter, libertyMapStyle } from "../../lib/mapStyle";
import { nationalMapView, outsideVenezuela } from "../../lib/venezuelaBoundary";
import { paintServiceIcon } from "../../lib/serviceIcons";
import type { Service } from "../../types/report";
import styles from "./story.module.css";

type Point = [number, number];
type Scene = { center: Point; zoom: number; pitch: number; shade: number; report: number };

// Illustrative geometry. The story neither reads nor publishes real reports.
const affectedPoint: Point = [-66.86545, 10.49328];
const radiusInLatitude = 0.0025;
const radiusInLongitude = radiusInLatitude / Math.cos(affectedPoint[1] * Math.PI / 180);
const circleRing: Point[] = Array.from({ length: 64 }, (_, index) => {
  const angle = 2 * Math.PI * index / 64;
  return [
    affectedPoint[0] + Math.cos(angle) * radiusInLongitude,
    affectedPoint[1] + Math.sin(angle) * radiusInLatitude,
  ];
});
const affectedArea: Feature<Polygon> = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [[...circleRing, circleRing[0]]],
  },
};
const corroborationPoints: Point[] = [
  [-66.86656, 10.49413], [-66.86435, 10.49422], [-66.86501, 10.49204],
];
const closingCenter: Point = [-66.7, 8.75];
const closingLongitudeSpan = 23.25;
const closingServicesCenter: Point = [-66.5, 7.2];
const closingServices: Service[] = ["luz", "agua", "aseo"];
const venezuela: MultiPolygon = {
  type: "MultiPolygon",
  coordinates: outsideVenezuela.geometry.coordinates.slice(1).map(ring => [ring]),
};
const opening: Scene = { center: caracasMapCenter, zoom: 12.35, pitch: 0, shade: 0, report: 0 };
const blackout: Scene = { center: affectedPoint, zoom: 15.05, pitch: 13, shade: 0.28, report: 0 };
const report: Scene = { ...blackout, zoom: 15.45, pitch: 16, report: 1 };
const corroborated: Scene = { ...report, zoom: 15.65 };
const restored: Scene = { ...corroborated, pitch: 12, shade: 0, report: 0 };

const shadeLayer = "story-outage";
const edgeLayer = "story-outage-edge";
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

function installOutageLayer(map: LibreMap) {
  const firstLabel = map.getStyle().layers.find(layer => layer.type === "symbol")?.id;
  map.addSource(shadeLayer, { type: "geojson", data: affectedArea });
  map.addLayer({
    id: shadeLayer, source: shadeLayer, type: "fill",
    paint: {
      "fill-color": "#425862", "fill-opacity": 0,
      "fill-opacity-transition": { duration: 0, delay: 0 },
    },
  }, firstLabel);
  map.addLayer({
    id: edgeLayer, source: shadeLayer, type: "line",
    paint: {
      "line-color": "#425862", "line-opacity": 0, "line-width": 1.5,
      "line-opacity-transition": { duration: 0, delay: 0 },
    },
  }, firstLabel);
}

function installMobileClosingStyle(map: LibreMap) {
  const layers = map.getStyle().layers;
  const borders = layers.filter(layer => layer.type === "line" && layer["source-layer"] === "boundary");
  // The closing view stays below street zooms, so only change the labels it can show.
  const labels = layers.filter((layer): layer is SymbolLayerSpecification =>
    layer.type === "symbol" && layer.layout?.["text-field"] != null && (layer.minzoom ?? 0) <= 6,
  );
  const insideVenezuela: FilterSpecification = ["within", venezuela];
  const outlineId = "story-venezuela-outline";

  map.addSource(outlineId, { type: "geojson", data: venezuela });
  map.addLayer({
    id: outlineId, source: outlineId, type: "line",
    layout: { visibility: "none", "line-join": "round" },
    paint: { "line-color": "#55706a", "line-width": 0.9 },
  }, layers.find(layer => layer.type === "symbol")?.id);

  let visible = false;
  return (focused: boolean) => {
    if (focused === visible) return;
    for (const layer of borders) {
      map.setLayoutProperty(layer.id, "visibility", focused ? "none" : layer.layout?.visibility ?? "visible");
    }
    for (const layer of labels) {
      const filter = layer.filter;
      // Liberty's overview labels use expression filters.
      const localFilter = filter === undefined ? insideVenezuela : ["all", filter, insideVenezuela] as FilterSpecification;
      map.setFilter(layer.id, focused ? localFilter : filter);
      if (layer.id.startsWith("label_country_")) {
        // Keep the country name clear of the row of icons on short screens.
        map.setPaintProperty(layer.id, "text-translate", focused ? [0, -13] : layer.paint?.["text-translate"]);
      }
    }
    map.setLayoutProperty(outlineId, "visibility", focused ? "visible" : "none");
    visible = focused;
  };
}

function serviceCanvas(service: Service, size: number) {
  const element = document.createElement("canvas");
  paintServiceIcon(element, service, size, true);
  element.setAttribute("aria-hidden", "true");
  return element;
}

export default function WhyMapStory({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [mapState, setMapState] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    const story = track?.parentElement;
    if (!container || !track || !story) return;
    const page = story.closest("main");

    const chapters = [...track.querySelectorAll<HTMLElement>("[data-story-step]")];
    const copyBlocks = chapters.map(chapter => chapter.querySelector<HTMLElement>("[data-story-copy]"));
    const closingChapter = chapters.at(-1);
    const closingCopy = copyBlocks.at(-1);
    const mobileLayout = window.matchMedia("(max-width: 759px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active = true;
    let map: LibreMap | undefined;
    let focusOnVenezuela: ((focused: boolean) => void) | undefined;
    let reportMarker: LibreMarker | undefined;
    let closingMarker: LibreMarker | undefined;
    const corroborationMarkers: LibreMarker[] = [];
    let animationFrame = 0;
    let ready = false;
    let lastProgress = Number.NaN;
    let lastWidth = 0;
    let lastHeight = 0;
    let lastClosingMapHeight = 0;

    function renderFrame() {
      animationFrame = 0;
      if (!container || !track || !story || !map || !ready) return;
      const { width, height, top } = container.getBoundingClientRect();
      if (!width || !height) return;

      const mobile = mobileLayout.matches;
      // On phones, fit the country in the portion of the map above the closing text.
      const closingMapHeight = mobile && closingCopy
        ? Math.max(1, Math.min(height, closingCopy.offsetTop))
        : height;
      const focus = top + height / 2 - track.getBoundingClientRect().top;
      const centers = chapters.map(chapter => {
        const chapterHeight = mobile && chapter === closingChapter ? Math.min(chapter.offsetHeight, height) : chapter.offsetHeight;
        return chapter.offsetTop + chapterHeight / 2;
      });
      const next = centers.findIndex(center => center > focus);
      const previous = next < 0 ? centers.length - 1 : Math.max(0, next - 1);
      const fraction = next > 0 ? clamp((focus - centers[previous]) / (centers[next] - centers[previous])) : 0;
      const progress = reducedMotion.matches ? 0 : previous + fraction;
      const resized = width !== lastWidth || height !== lastHeight;
      if (progress === lastProgress && !resized && closingMapHeight === lastClosingMapHeight) return;
      lastProgress = progress;
      lastWidth = width;
      lastHeight = height;
      lastClosingMapHeight = closingMapHeight;

      const closingProgress = ease(clamp(progress - (chapters.length - 2)));
      focusOnVenezuela?.(mobile && closingProgress >= 0.97);
      const padding = {
        left: mobile ? 0 : Math.round(width * 0.32), right: 0, top: 0,
        bottom: mobile ? Math.round(lerp(height * 0.34, height - closingMapHeight, closingProgress)) : 0,
      };
      const mobileOverview = mobile ? nationalMapView(width, closingMapHeight, 512) : null;
      const closing: Scene = {
        ...opening,
        center: mobileOverview ? [mobileOverview.lon, mobileOverview.lat] : closingCenter,
        zoom: mobileOverview?.zoom ?? Math.log2(width * 360 / (512 * closingLongitudeSpan)),
      };
      const localScenes = [blackout, report, corroborated, restored];
      const scenes = [
        { ...opening, zoom: mobile ? 11.6 : opening.zoom },
        ...(mobile ? localScenes.map(scene => ({ ...scene, zoom: scene.zoom - 0.3 })) : localScenes),
        closing,
      ];
      const step = Math.floor(progress);
      const current = scenes[step];
      const followingStep = Math.min(step + 1, scenes.length - 1);
      const following = scenes[followingStep];
      const blend = ease(progress - step);

      // The copy reaches its reading position while the corresponding map view is in focus.
      copyBlocks.forEach((element, index) => {
        const distance = index - progress;
        const visibility = 1 - ease(clamp((Math.abs(distance) - 0.19) / 0.30));
        element?.style.setProperty("--copy-opacity", visibility.toFixed(3));
        element?.style.setProperty("--copy-shift", `${Math.round(Math.max(-1, Math.min(1, distance)) * 30)}px`);
      });
      const night = ease(clamp((progress - 0.22) / 0.56)) * (1 - ease(clamp((progress - 3.22) / 0.56)));
      story.style.setProperty("--night", `${(night * 100).toFixed(1)}%`);
      page?.classList.toggle(styles.night, night >= 0.5);
      story.style.setProperty("--map-brightness", lerp(1, 0.46, night).toFixed(3));
      story.style.setProperty("--map-saturation", lerp(1, 0.68, night).toFixed(3));
      story.style.setProperty("--closing", `${(closingProgress * 100).toFixed(1)}%`);
      if (mobile) {
        const copyTop = lerp(copyBlocks[step]?.offsetTop ?? height, copyBlocks[followingStep]?.offsetTop ?? height, blend);
        story.style.setProperty("--copy-start", `${(clamp(copyTop / height) * 100).toFixed(1)}%`);
      }

      const atOverview = step === scenes.length - 2;
      // Pull back from Caracas before panning across the country.
      const pan = atOverview ? ease(clamp((progress - step - 0.32) / 0.68)) : blend;

      if (resized) map.resize();
      map.jumpTo({
        center: [lerp(current.center[0], following.center[0], pan), lerp(current.center[1], following.center[1], pan)],
        zoom: lerp(current.zoom, following.zoom, blend),
        pitch: lerp(current.pitch, following.pitch, blend),
        padding,
      });
      const shade = lerp(current.shade, following.shade, blend);
      map.setPaintProperty(shadeLayer, "fill-opacity", shade);
      map.setPaintProperty(edgeLayer, "line-opacity", shade * 1.55);
      reportMarker?.setOpacity(lerp(current.report, following.report, blend), 0);
      const corroborationFade = 1 - ease(clamp((progress - 3.28) / 0.72));
      corroborationMarkers.forEach((marker, index) => {
        const reveal = ease(clamp((progress - 2.45 - index * 0.15) / 0.22));
        marker.setOpacity(reveal * corroborationFade, 0);
      });
      closingMarker?.setOpacity(ease(clamp((progress - 4.82) / 0.18)), 0);
    }

    function scheduleFrame() {
      if (!animationFrame && ready) animationFrame = window.requestAnimationFrame(renderFrame);
    }

    function releaseMap() {
      ready = false;
      page?.classList.remove(styles.night);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      reportMarker?.remove();
      closingMarker?.remove();
      for (const marker of corroborationMarkers) marker.remove();
      map?.remove();
      map = undefined;
    }

    function showTextFallback() {
      if (!active) return;
      active = false;
      setMapState("unavailable");
      releaseMap();
    }

    const timeout = window.setTimeout(showTextFallback, 16000);
    const observer = new ResizeObserver(scheduleFrame);
    observer.observe(container);
    observer.observe(track);
    if (closingCopy) observer.observe(closingCopy);
    window.addEventListener("scroll", scheduleFrame, { passive: true });
    reducedMotion.addEventListener("change", scheduleFrame);

    void import("maplibre-gl").then(({ Map, Marker }) => {
      if (!active) return;
      try {
        const instance = new Map({
          container,
          style: libertyMapStyle,
          center: opening.center,
          zoom: opening.zoom,
          interactive: false,
          attributionControl: { compact: true },
          renderWorldCopies: false,
          maxPitch: 18,
          transformRequest: url => ({ url, referrerPolicy: "no-referrer" }),
        });
        map = instance;
        instance.once("load", () => {
          window.clearTimeout(timeout);
          try {
            focusOnVenezuela = installMobileClosingStyle(instance);
            installOutageLayer(instance);
            function mountMarker(service: Service, point: Point, large = false) {
              const element = serviceCanvas(service, large ? 38 : 27);
              element.className = large ? `${styles.marker} ${styles.largeMarker}` : styles.marker;
              return new Marker({ element, opacity: 0, opacityWhenCovered: 0 })
                .setLngLat(point).addTo(instance);
            }
            reportMarker = mountMarker("luz", affectedPoint, true);
            for (const point of corroborationPoints) {
              corroborationMarkers.push(mountMarker("luz", point));
            }
            // Anchor the entire row inland so its center stays on Venezuela as the map fits the screen.
            const element = document.createElement("div");
            element.className = styles.closingMarkers;
            element.setAttribute("aria-hidden", "true");
            element.append(...closingServices.map(service => serviceCanvas(service, 42)));
            closingMarker = new Marker({ element, opacity: 0, opacityWhenCovered: 0 })
              .setLngLat(closingServicesCenter).addTo(instance);
            ready = true;
            renderFrame();
            setMapState("ready");
          } catch {
            showTextFallback();
          }
        });
        instance.on("webglcontextlost", showTextFallback);
      } catch {
        window.clearTimeout(timeout);
        showTextFallback();
      }
    }).catch(() => {
      window.clearTimeout(timeout);
      showTextFallback();
    });

    return () => {
      active = false;
      window.clearTimeout(timeout);
      observer.disconnect();
      window.removeEventListener("scroll", scheduleFrame);
      reducedMotion.removeEventListener("change", scheduleFrame);
      releaseMap();
    };
  }, []);

  return (
    <div className={styles.story} data-map-state={mapState}>
      <div className={styles.stage}>
        <div ref={containerRef} className={styles.canvas} aria-label="Mapa ilustrativo de Venezuela" />
        <span className={styles.demo}>Demostración</span>
      </div>
      <div ref={trackRef} className={styles.track}>{children}</div>
    </div>
  );
}
