import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Por qué existimos · Informa VE" };

export default function WhyPage() {
  return (
    <main className="history-page">
      <Link href="/" className="history-back">← Volver al mapa</Link>
      <header className="history-header">
        <h1>Por qué existimos</h1>
        <p><strong>Informa VE: para darte voz, no necesitamos saber tu nombre.</strong></p>
      </header>
      <article className="history-card">
        <h2>Información de la comunidad</h2>
        <p>Informa VE es un proyecto ciudadano independiente. Queremos que cualquier persona en Venezuela pueda informar sobre sus servicios públicos y consultar qué ha pasado en su zona, independientemente de su ideología política.</p>
        <h2>Cómo se construye el historial</h2>
        <p>Las personas reportan y marcan el lugar de la incidencia en el mapa. El autor puede comunicar el regreso del servicio. El cierre comunitario requiere tres navegadores elegibles. Los votos y los tiempos son aportes ciudadanos. Tres identificadores distintos pueden pertenecer a la misma persona.</p>
        <p>Limitamos la participación repetida, separamos los cierres breves para revisión y moderamos las denuncias de otras incidencias. Una interrupción breve puede ser real y recuperarse en el historial tras revisión.</p>
        <h2>Privacidad</h2>
        <p>Puedes participar sin cuenta, nombre, correo, teléfono, documento o permiso de GPS personal. Guardamos en el navegador un identificador aleatorio y registramos en el servidor una representación seudónima, la primera participación y las acciones asociadas. Borrar los datos del navegador o cambiar de dominio cambia el identificador.</p>
        <p>No vendemos datos personales ni almacenamos las IP de los ciudadanos en la base de Informa VE. El punto marcado, el sector, el texto y las horas pueden verse públicamente cuando el reporte es visible. Evita incluir direcciones personales o información identificativa en el texto.</p>
        <p>Vercel aloja la web, Supabase opera la base de datos y OpenFreeMap y OpenStreetMap suministran cartografía. Al proteger una operación con Turnstile, el navegador también se conecta a Cloudflare. Estos proveedores pueden tratar metadatos de conexión y servicio. Las peticiones de teselas reflejan el área del mapa que estás consultando. El servidor de Informa VE no envía voluntariamente la IP a Siteverify.</p>
        <h2>Financiación y direcciones oficiales</h2>
        <p>Aún no hay un desglose de financiación publicado. Publicaremos aquí cualquier cambio que corresponda comunicar.</p>
        <p><Link href="/dominios-oficiales">Consultar la lista de dominios oficiales</Link></p>
      </article>
    </main>
  );
}
