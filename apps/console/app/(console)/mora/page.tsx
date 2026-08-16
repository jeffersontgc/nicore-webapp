import OverdueView from "@/components/cobranza/overdue-view";

const MoraPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">Mora</h1>
        <p className="text-sm text-tenue">
          Quién debe, cuánto y desde cuándo. Desde aquí se suspende.
        </p>
      </header>

      <OverdueView />
    </div>
  );
};

export default MoraPage;
