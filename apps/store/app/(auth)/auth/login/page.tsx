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
          Ventas, inventario, caja y fiado.
        </p>
      </header>

      <LoginForm />
    </div>
  );
};

export default LoginPage;
