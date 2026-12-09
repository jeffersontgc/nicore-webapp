import PageHeader from "@/components/ui/page-header";

const DashboardPage = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Inicio"
        description="Ventas del día, estado de la caja, por cobrar y stock bajo."
      />
    </div>
  );
};

export default DashboardPage;
