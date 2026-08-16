import DemoContent from "@/components/lab/demo-content";
import ShellLauncher from "@/components/lab/shell-launcher";
import ShellRail from "@/components/lab/shell-rail";
import ShellSidebar from "@/components/lab/shell-sidebar";

interface Props {
  searchParams: Promise<{ shell?: string }>;
}

/**
 * Una propuesta de armazón, sola en la página.
 *
 * Existe para cargarse dentro de un `<iframe>` desde el comparador. Un iframe
 * y no un `<div>` estrecho porque **las media queries de Tailwind miran el
 * viewport**: dentro de un div de 400 px seguiría aplicándose el diseño de
 * escritorio, y la comparación en tableta o teléfono sería falsa.
 */
const LayoutPreviewPage = async ({ searchParams }: Props) => {
  const { shell } = await searchParams;

  const content = <DemoContent />;

  if (shell === "launcher") return <ShellLauncher>{content}</ShellLauncher>;
  if (shell === "rail") return <ShellRail>{content}</ShellRail>;
  return <ShellSidebar>{content}</ShellSidebar>;
};

export default LayoutPreviewPage;
