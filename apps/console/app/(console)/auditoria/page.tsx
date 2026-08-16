import AuditView from "@/components/plataforma/audit-view";

const AuditoriaPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Auditoría
        </h1>
        <p className="text-sm text-tenue">
          Quién suspendió qué, quién cambió un plan, quién registró un pago.
        </p>
      </header>

      <AuditView />
    </div>
  );
};

export default AuditoriaPage;
