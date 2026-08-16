import { ApolloWrapper } from "@nicore/data";

import ConsoleShell from "@/components/layout/console-shell";

interface Props {
  children: React.ReactNode;
}

/**
 * Shell del console. Apollo se monta aquí y no en el layout raíz, para que
 * `/login` no arrastre el cliente al navegador.
 */
const ConsoleLayout = ({ children }: Props) => {
  return (
    <ApolloWrapper loginPath="/login">
      <ConsoleShell>{children}</ConsoleShell>
    </ApolloWrapper>
  );
};

export default ConsoleLayout;
