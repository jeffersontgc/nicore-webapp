import type { Metadata } from "next";

import ForgotPasswordForm from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Recuperar contraseña · Nicore",
  description: "Te enviamos un enlace para elegir una contraseña nueva.",
};

const ForgotPasswordPage = () => {
  return <ForgotPasswordForm />;
};

export default ForgotPasswordPage;
