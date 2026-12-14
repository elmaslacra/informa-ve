import { ImageResponse } from "next/og";

export function GET(request: Request) {
  const size = new URL(request.url).searchParams.get("size") === "192" ? 192 : 512;
  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", alignItems: "center",
      justifyContent: "center", background: "#174e50", color: "#fff",
      fontSize: size * 0.41, fontWeight: 700, letterSpacing: "-0.08em",
    }}>VE</div>,
    { width: size, height: size },
  );
}
