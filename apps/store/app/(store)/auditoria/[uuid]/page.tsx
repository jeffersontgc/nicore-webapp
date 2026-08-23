import AuditLogDetailView from "@/components/auditoria/audit-log-detail-view";

interface Props {
  params: Promise<{ uuid: string }>;
}

/**
 * El detalle de un registro de auditoría.
 *
 * Página propia y no un diálogo: un registro de auditoría se mira para
 * enseñárselo a alguien —«mirá quién cambió esto»— y con su propia dirección
 * se puede abrir aparte, marcar y pegar en un mensaje. Un modal no se puede
 * enlazar, y al recargar desaparece.
 */
const Page = async ({ params }: Props) => {
  const { uuid } = await params;
  return <AuditLogDetailView uuid={uuid} />;
};

export default Page;
