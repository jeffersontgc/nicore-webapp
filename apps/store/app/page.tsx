import { redirect } from "next/navigation";

/** La raíz no tiene pantalla propia: entra directo a la aplicación. */
const Home = () => {
  redirect("/dashboard");
};

export default Home;
