import type { Metadata } from "next";

import ResetPasswordForm from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Nueva contraseña · Nicore",
  description: "Elegí la contraseña con la que vas a entrar a tu tienda.",
  // El enlace lleva el token en la query: que no lo indexe nadie.
  robots: { index: false, follow: false },
};

const ResetPasswordPage = () => {
  return <ResetPasswordForm />;
};

export default ResetPasswordPage;
