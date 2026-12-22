type Widget = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  execute: (container: HTMLElement) => void;
  remove: (widget: string) => void;
};
type TurnstileWindow = Window & { turnstile?: Widget };
let pendingScript: Promise<Widget> | undefined;

function widgetApi(): Promise<Widget> {
  const page = window as TurnstileWindow;
  if (page.turnstile) return Promise.resolve(page.turnstile);
  pendingScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    const failure = () => {
      clearTimeout(timer);
      script.remove();
      pendingScript = undefined;
      reject(new Error("No se pudo cargar la verificación de participación."));
    };
    const timer = window.setTimeout(failure, 12000);
    script.onerror = failure;
    script.onload = () => {
      if (!page.turnstile) return failure();
      clearTimeout(timer);
      resolve(page.turnstile);
    };
    document.head.append(script);
  });
  return pendingScript;
}

export async function challenge(container: HTMLElement | null, action: string): Promise<string> {
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!container || !sitekey) throw new Error("La verificación de participación aún no está configurada.");
  const api = await widgetApi();
  let widget: string | undefined;
  let timer: number | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error("La verificación caducó o falló. Intenta de nuevo."));
      timer = window.setTimeout(fail, 150000);
      widget = api.render(container, {
        sitekey, action, execution: "execute", appearance: "interaction-only",
        size: "flexible", retry: "never", "refresh-expired": "manual",
        callback: resolve, "expired-callback": fail, "error-callback": fail, "timeout-callback": fail,
      });
      api.execute(container);
    });
  } finally {
    clearTimeout(timer);
    if (widget !== undefined) api.remove(widget);
  }
}
