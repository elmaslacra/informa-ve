import { serviceDetails, type Service } from "../types/report";

// Draw every symbol on the same 24 px grid so labels, markers and clusters agree.
const paths: Record<Service, string> = {
  luz: "M13 2.8 5.8 13h5.3l-.9 8.2L18.7 11h-5.5z",
  agua: "M12 3.2c-2.8 3.8-6 7.3-6 11a6 6 0 0 0 12 0c0-3.7-3.2-7.2-6-11z",
  aseo: "M4.6 6.4h14.8M9 6.4V3.9h6v2.5M6.5 6.4l1 13.7h9l1-13.7M10 10v6.2M14 10v6.2",
  gas: "M10 6.1V3.5h4v2.6M9 3.5h6M10 6.1h4a3.1 3.1 0 0 1 3.1 3.1v9.7c0 .9-.7 1.6-1.6 1.6h-7c-.9 0-1.6-.7-1.6-1.6V9.2A3.1 3.1 0 0 1 10 6.1zM7 10.3h10",
  otra: "M5.1 4.7h13.8c1 0 1.6.7 1.6 1.6v9.5c0 .9-.6 1.6-1.6 1.6h-7.5l-4.1 3v-3H5.1c-1 0-1.6-.7-1.6-1.6V6.3c0-.9.6-1.6 1.6-1.6zM12 8.1v3.6m0 2.6h.01",
};

export function drawServiceIcon(
  context: CanvasRenderingContext2D,
  service: Service,
  x: number,
  y: number,
  size: number,
  halo = false,
) {
  const path = new Path2D(paths[service]);
  context.save();
  context.translate(x, y);
  context.scale(size / 24, size / 24);
  context.lineCap = "round";
  context.lineJoin = "round";
  if (halo) {
    context.lineWidth = 4;
    context.strokeStyle = "#fffdf3e8";
    context.stroke(path);
  }
  context.lineWidth = 1.9;
  context.strokeStyle = serviceDetails[service].color;
  context.stroke(path);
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
