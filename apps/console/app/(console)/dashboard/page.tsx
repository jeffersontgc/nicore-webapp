import DashboardView from "@/components/dashboard/dashboard-view";

const ConsoleDashboardPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">Inicio</h1>
        <p className="text-sm text-tenue">
          Cartera, recaudación del período y tiendas en mora.
        </p>
      </header>

      <DashboardView />
    </div>
  );
};

export default ConsoleDashboardPage;
