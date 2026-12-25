import type { Metadata } from "next";
import Link from "next/link";
import WhyMapStory from "./WhyMapStory";
import styles from "./story.module.css";

export const metadata: Metadata = {
  title: "La idea detrás del mapa · Informa VE",
  description: "Cómo las comunidades de Venezuela reportan fallas en sus servicios y comparten lo que ocurre en su zona.",
};

export default function WhyPage() {
  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link href="/" className={styles.brand}>Informa VE</Link>
        <Link href="/" className={styles.back}>Volver al mapa <span aria-hidden="true">↗</span></Link>
      </header>
      <WhyMapStory>
        <section className={styles.chapter} data-story-step>
          <div className={`${styles.copy} ${styles.hero}`} data-story-copy>
            <p className={styles.eyebrow}>La idea detrás del mapa</p>
            <h1>¿Se fue la luz solo en tu calle?</h1>
            <p>A veces esa es la primera pregunta. Desliza para ver cómo una comunidad puede responderla.</p>
            <a className={styles.textLink} href="#quienes-somos">Conocer el proyecto</a>
          </div>
        </section>
        <section id="el-corte" className={styles.chapter} data-story-step data-tone="night">
          <div className={styles.copy} data-story-copy>
            <h2>Unas manzanas se quedan sin luz.</h2>
            <p>Desde casa es difícil saber si el corte afecta a tu calle o a todo el sector.</p>
          </div>
        </section>
        <section id="el-reporte" className={styles.chapter} data-story-step data-tone="night">
          <div className={styles.copy} data-story-copy>
            <h2>Alguien marca el lugar.</h2>
            <p>Elige el servicio y toca el punto afectado. Puedes reportar sin crear una cuenta ni dar acceso a tu GPS.</p>
          </div>
        </section>
        <section id="la-comunidad" className={styles.chapter} data-story-step data-tone="night">
          <div className={styles.copy} data-story-copy>
            <h2>La comunidad aporta lo que observa.</h2>
            <p>Tu reporte ayuda a que otras personas ubiquen el corte. Si siguen sin luz, pueden corroborarlo.</p>
          </div>
        </section>
        <section id="el-restablecimiento" className={styles.chapter} data-story-step>
          <div className={styles.copy} data-story-copy>
            <h2>Vuelve el servicio.</h2>
            <p>El autor puede comunicar el regreso. La comunidad también puede cerrar el reporte con tres confirmaciones de navegadores elegibles. Al resolverse, el reporte sale del mapa público.</p>
          </div>
        </section>
        <section id="quienes-somos" className={`${styles.chapter} ${styles.closingChapter}`} data-story-step>
          <div className={`${styles.copy} ${styles.hero}`} data-story-copy>
            <p className={styles.eyebrow}>Un proyecto ciudadano</p>
            <h2>Para darte voz, no necesitamos saber tu nombre.</h2>
            <p>Informa VE es un proyecto ciudadano independiente. Cualquier comunidad de Venezuela puede informar sobre electricidad, agua, aseo urbano y gas, sea cual sea su ideología política.</p>
            <Link href="/" className={styles.primary}>Abrir el mapa en vivo <span aria-hidden="true">↗</span></Link>
          </div>
        </section>
      </WhyMapStory>
      <section className={styles.details} aria-labelledby="sobre-la-plataforma">
        <h2 id="sobre-la-plataforma">Cómo funciona Informa VE</h2>
        <div className={styles.disclosures}>
          <details>
            <summary>Cómo revisamos los reportes</summary>
            <p>Las horas y confirmaciones vienen de la comunidad. Tres identificadores pueden pertenecer a la misma persona. Limitamos la participación repetida, revisamos cierres breves y moderamos las denuncias de otras incidencias. Los reportes cerrados se conservan para consulta autorizada.</p>
          </details>
          <details>
            <summary>Qué datos usamos</summary>
            <p>Para participar, tu navegador guarda un identificador aleatorio. El servidor registra una representación seudónima, su primera participación y las acciones asociadas. Borrar los datos del navegador o cambiar de dominio cambia el identificador.</p>
            <p>El punto que marcas, el sector, el texto y la hora de apertura pueden verse mientras el reporte está visible. Evita incluir direcciones personales o datos que identifiquen a alguien. Informa VE no vende datos personales ni almacena las IP de los ciudadanos en su base de datos.</p>
          </details>
          <details>
            <summary>Qué servicios hacen funcionar la web</summary>
            <p>Vercel aloja el sitio y Supabase opera la base de datos. OpenFreeMap y OpenStreetMap suministran la cartografía. Al verificar una participación con Turnstile, el navegador se conecta a Cloudflare. Los proveedores pueden tratar metadatos de conexión y las peticiones del mapa reflejan la zona consultada. Informa VE no envía voluntariamente la IP a Siteverify.</p>
          </details>
          <details>
            <summary>Financiación y direcciones oficiales</summary>
            <p>Aún no hay un desglose de financiación publicado. La lista de direcciones oficiales te permite comprobar qué dominios están autorizados por Informa VE.</p>
            <p><Link href="/dominios-oficiales" className={styles.textLink}>Consultar los dominios oficiales</Link></p>
          </details>
        </div>
      </section>
    </main>
  );
}
