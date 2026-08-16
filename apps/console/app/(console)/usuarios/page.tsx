import UsersView from "@/components/plataforma/users-view";

const UsuariosPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-texto">
          Usuarios de plataforma
        </h1>
        <p className="text-sm text-tenue">
          Personal de Nicore con acceso al console.
        </p>
      </header>

      <UsersView />
    </div>
  );
};

export default UsuariosPage;
