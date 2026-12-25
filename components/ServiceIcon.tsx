"use client";

import { useEffect, useRef } from "react";
import { paintServiceIcon } from "../lib/serviceIcons";
import type { Service } from "../types/report";

export default function ServiceIcon({ service }: { service: Service }) {
  const icon = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (icon.current) paintServiceIcon(icon.current, service, 19, true);
  }, [service]);

  return <canvas ref={icon} width={38} height={38} className="service-icon" aria-hidden="true" />;
}
