"use client";

import { useEffect, useState } from "react";

const dateFormat = new Intl.DateTimeFormat("es-VE", {
  timeZone: "America/Caracas",
  dateStyle: "full",
});

const timeFormat = new Intl.DateTimeFormat("es-VE", {
  timeZone: "America/Caracas",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export default function VenezuelaClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, 60_000 - (current.getTime() % 60_000));
    }
    function refresh() {
      clearTimeout(timer);
      tick();
    }

    tick();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return (
    <aside className="venezuela-clock" aria-label="Hora de Venezuela">
      <strong><span aria-hidden="true">🇻🇪</span> Hora de Venezuela</strong>
      {now && (
        <time dateTime={now.toISOString()}>
          <span>{dateFormat.format(now)}</span>
          <b>{timeFormat.format(now)}</b>
        </time>
      )}
    </aside>
  );
}
