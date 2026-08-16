import { ApolloWrapper } from "@nicore/data";

import AppShell from "@/components/layout/app-shell";

interface Props {
  children: React.ReactNode;
}

/**
 * Envoltura de la aplicación de tienda.
 *
 * `AppShell` decide qué pantallas llevan barra y cabecera y cuáles no —el punto
 * de venta va a pantalla completa—, así que el layout se limita a montarlo.
 */
const StoreLayout = ({ children }: Props) => {
  return (
    <ApolloWrapper>
      <AppShell>{children}</AppShell>
    </ApolloWrapper>
  );
};

export default StoreLayout;
