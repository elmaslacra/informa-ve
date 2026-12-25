import type { Service } from "../types/report";

type ServiceArtwork = {
  silhouette: string;
  tones: [string, string];
  edge: string;
  seams?: string;
  shine: string;
};

// Original map symbols drawn on a common 24 px grid.
const artwork: Record<Service, ServiceArtwork> = {
  luz: {
    silhouette: "M12.5 2.3h6.4L14.2 9h5.2L8.7 21.7l2-8H4.9z",
    tones: ["#ffe27c", "#ef981f"],
    edge: "#854410",
    shine: "m13.3 4.8-4.5 6.4m6.8.1-3.8 4.9",
  },
  agua: {
    silhouette: "M12 2.6c-2.2 3.8-7.9 7.5-7.9 12a7.9 7.9 0 0 0 15.8 0c0-4.5-5.7-8.2-7.9-12z",
    tones: ["#8ce9fa", "#3489d7"],
    edge: "#235688",
    shine: "M10 8.9c-1.6 1.6-3 3.3-3 5.4 0 .6.2 1.4.6 1.9",
  },
  aseo: {
    silhouette: "M4.2 6.1h4.2l.8-2.7h5.6l.8 2.7h4.2v3.2h-1.5l-1 9.5a2.1 2.1 0 0 1-2.1 1.9H8.8a2.1 2.1 0 0 1-2.1-1.9l-1-9.5H4.2z",
    tones: ["#abe37c", "#43a65d"],
    edge: "#295c3d",
    seams: "M5.7 9.3h12.6m-4.2 3.2-.3 5.4",
    shine: "M6.5 7h10.8m-7.8 5.5.3 5.4",
  },
  gas: {
    silhouette: "M8 3h8v4a5 5 0 0 1 3.4 4.7v6.6a2.6 2.6 0 0 1-2.6 2.6H7.2a2.6 2.6 0 0 1-2.6-2.6v-6.6A5 5 0 0 1 8 7z",
    tones: ["#ffa7a0", "#dc6577"],
    edge: "#793d51",
    seams: "M8 7h8m-9.8 9.2h11.6",
    shine: "M10.3 4.9h3.4M9 9.6a2.6 2.6 0 0 0-1.9 2.5v1.5",
  },
  otra: {
    silhouette: "M6.2 3.9h11.6a3 3 0 0 1 3 3v7.4a3 3 0 0 1-3 3h-5.6l-4.3 3.5v-3.5H6.2a3 3 0 0 1-3-3V6.9a3 3 0 0 1 3-3z",
    tones: ["#c5acff", "#8c66ca"],
    edge: "#523e80",
    shine: "M12 7.3v3.9m0 2.7h.01",
  },
};

export function drawServiceIcon(
  context: CanvasRenderingContext2D,
  service: Service,
  x: number,
  y: number,
  size: number,
  halo = false,
) {
  const { silhouette, tones, edge, seams, shine } = artwork[service];
  const path = new Path2D(silhouette);
  context.save();
  context.translate(x, y);
  context.scale(size / 24, size / 24);
  context.lineCap = "round";
  context.lineJoin = "round";
  if (halo) {
    context.lineWidth = 3.6;
    context.strokeStyle = "#fffdf1";
    context.stroke(path);
  }
  const fill = context.createLinearGradient(0, 3, 0, 21);
  fill.addColorStop(0, tones[0]);
  fill.addColorStop(1, tones[1]);
  context.fillStyle = fill;
  context.fill(path);
  context.lineWidth = 1.35;
  context.strokeStyle = edge;
  context.stroke(path);
  if (seams) {
    context.lineWidth = 1.05;
    context.stroke(new Path2D(seams));
  }
  context.lineWidth = service === "otra" ? 2 : 1.4;
  context.strokeStyle = "#fff9e6";
  context.stroke(new Path2D(shine));
  context.restore();
}

export function paintServiceIcon(canvas: HTMLCanvasElement, service: Service, size: number, halo = false) {
  canvas.width = size * 2;
  canvas.height = size * 2;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.scale(2, 2);
  drawServiceIcon(context, service, 0, 0, size, halo);
}
