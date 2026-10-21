import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Los paquetes del workspace se publican como TypeScript sin compilar:
     Next los transpila junto con la app. */
  transpilePackages: ["@nicore/data", "@nicore/ui"],
  async redirects() {
    return [
      { source: "/auditoria/:path*", destination: "/audit/:path*", permanent: true },
      { source: "/caja/:path*", destination: "/cash/:path*", permanent: true },
      { source: "/catalogo/:path*", destination: "/catalog/:path*", permanent: true },
      { source: "/clientes/:path*", destination: "/customers/:path*", permanent: true },
      { source: "/comisiones/:path*", destination: "/commissions/:path*", permanent: true },
      { source: "/compras/:path*", destination: "/purchases/:path*", permanent: true },
      { source: "/config/:path*", destination: "/settings/:path*", permanent: true },
      { source: "/contabilidad/:path*", destination: "/accounting/:path*", permanent: true },
      { source: "/devoluciones/:path*", destination: "/returns/:path*", permanent: true },
      { source: "/empleados/:path*", destination: "/staff/:path*", permanent: true },
      { source: "/entregas/:path*", destination: "/deliveries/:path*", permanent: true },
      { source: "/fiado/:path*", destination: "/store-credit/:path*", permanent: true },
      { source: "/gastos/:path*", destination: "/expenses/:path*", permanent: true },
      { source: "/inventario/:path*", destination: "/inventory/:path*", permanent: true },
      { source: "/mi-plan/:path*", destination: "/billing/:path*", permanent: true },
      { source: "/proveedores/:path*", destination: "/suppliers/:path*", permanent: true },
      { source: "/reportes/:path*", destination: "/reports/:path*", permanent: true },
      { source: "/tipo-de-cambio/:path*", destination: "/exchange-rates/:path*", permanent: true },
      { source: "/suspendida/:path*", destination: "/suspended/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
