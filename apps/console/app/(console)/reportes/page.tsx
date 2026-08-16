import ReportsView from "@/components/plataforma/reports-view";

const ReportesPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Reportes
        </h1>
        <p className="text-sm text-tenue">
          Cartera por estado, plan y giro, y la evolución del negocio.
        </p>
      </header>

      <ReportsView />
    </div>
  );
};

export default ReportesPage;
