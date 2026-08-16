import StoresView from "@/components/tiendas/stores-view";

const TiendasPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Tiendas
        </h1>
        <p className="text-sm text-tenue">
          Todas las tiendas de la plataforma, su plan y su estado.
        </p>
      </header>

      <StoresView />
    </div>
  );
};

export default TiendasPage;
