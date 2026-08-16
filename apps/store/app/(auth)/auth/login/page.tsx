import type { Metadata } from "next";

import LoginForm from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Entrar · Nicore",
  description: "Entrá a tu tienda: ventas, inventario, caja y fiado.",
};

const LoginPage = () => {
  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold tracking-tight text-texto">
          Entrá a tu tienda
        </h1>
        <p className="text-[15px] text-tenue">
          Con el correo y la contraseña que usás todos los días.
        </p>
      </header>

      <LoginForm />

      <p className="border-t border-borde pt-6 text-sm text-tenue">
        ¿Trabajás en Nicore? El personal de plataforma entra por el console.
      </p>
    </div>
  );
};

export default LoginPage;
