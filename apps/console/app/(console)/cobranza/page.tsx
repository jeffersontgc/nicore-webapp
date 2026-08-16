import ChargesView from "@/components/cobranza/charges-view";

const CobranzaPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Cargos y pagos
        </h1>
        <p className="text-sm text-tenue">
          Cargos del período, su estado y el registro de los cobros.
        </p>
      </header>

      <ChargesView />
    </div>
  );
};

export default CobranzaPage;
