import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Los paquetes del workspace se publican como TypeScript sin compilar:
     Next los transpila junto con la app. */
  transpilePackages: ["@nicore/data", "@nicore/ui"],
  async redirects() {
    return [
      { source: "/auditoria/:path*", destination: "/audit/:path*", permanent: true },
      { source: "/catalogos/:path*", destination: "/catalogs/:path*", permanent: true },
      { source: "/cobranza/:path*", destination: "/billing/:path*", permanent: true },
      { source: "/dispositivos/:path*", destination: "/devices/:path*", permanent: true },
      { source: "/mora/:path*", destination: "/overdue/:path*", permanent: true },
      { source: "/planes/:path*", destination: "/plans/:path*", permanent: true },
      { source: "/recaudacion/:path*", destination: "/revenue/:path*", permanent: true },
      { source: "/reportes/:path*", destination: "/reports/:path*", permanent: true },
      { source: "/tiendas/:path*", destination: "/stores/:path*", permanent: true },
      { source: "/usuarios/:path*", destination: "/users/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
