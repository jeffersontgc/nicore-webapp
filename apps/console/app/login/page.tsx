import LoginForm from "@/components/auth/login-form";
import Logo from "@/components/layout/logo";

const ConsoleLoginPage = () => {
  return (
    <div className="px-8 py-8 max-w-[1540px] mx-auto space-y-6">
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <div className="w-full max-w-sm space-y-8">
          <header className="space-y-3">
            <Logo tone="light" />

            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-texto">
                Iniciar sesión
              </h1>
              <p className="text-sm text-tenue">
                Acceso del personal de plataforma.
              </p>
            </div>
          </header>

          <LoginForm />
        </div>
      </div>
    </div>
  );
};

export default ConsoleLoginPage;
