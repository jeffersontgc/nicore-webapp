import CollectionsView from "@/components/cobranza/collections-view";

const RecaudacionPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Recaudación
        </h1>
        <p className="text-sm text-tenue">
          Cuánto entró en el rango y con qué formas de cobro.
        </p>
      </header>

      <CollectionsView />
    </div>
  );
};

export default RecaudacionPage;
