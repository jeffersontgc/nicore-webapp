import type { Metadata } from "next";

import StoreUsersScreen from "@/components/settings/store-users-view";

export const metadata: Metadata = { title: "Usuarios · Nicore" };

const UsuariosPage = () => {
  return <StoreUsersScreen />;
};

export default UsuariosPage;
