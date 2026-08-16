import { redirect } from "next/navigation";

/** La raíz no tiene pantalla propia: entra directo a la aplicación. */
const ConsoleHome = () => {
  redirect("/dashboard");
};

export default ConsoleHome;
