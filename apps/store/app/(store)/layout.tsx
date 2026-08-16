import { ApolloWrapper } from "@nicore/data";

interface Props {
  children: React.ReactNode;
}

/**
 * Shell de la aplicación de tienda.
 *
 * Pendiente: `AppShell` con la navegación por módulo, el selector de tienda y
 * sucursal, y el estado de la caja en la cabecera. Ver docs/components.md.
 */
const StoreLayout = ({ children }: Props) => {
  return (
    <ApolloWrapper>
      <div className="min-h-screen">{children}</div>
    </ApolloWrapper>
  );
};

export default StoreLayout;
