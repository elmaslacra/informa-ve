
import type { Report } from "../types/report";

const services = {
  luz: "⚡ Electricidad",
  agua: "💧 Agua",
  aseo: "🗑️ Aseo urbano",
};

export default function ReportCard({
  report,
}: {
  report: Report;
}) {
  return (
    <article>
      <h3>{report.sector}</h3>
      <p>{report.municipality}</p>
      <p>{services[report.service]}</p>
      <p>Hora: {report.hour}</p>

      {report.description && (
        <p>{report.description}</p>
      )}
    </article>
  );
}
