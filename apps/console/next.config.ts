import type { NextConfig } from "next";

// Origen del backend. Solo lo lee el servidor de Next: el navegador nunca habla
// con él directamente (ver `rewrites`).
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  /* Los paquetes del workspace se publican como TypeScript sin compilar:
     Next los transpila junto con la app. */
  transpilePackages: ["@nicore/data", "@nicore/ui"],
  /* El navegador llama a /graphql en este mismo origen y Next lo reenvía al
     backend. Así la cookie httpOnly del refresh (SameSite=Strict) es del mismo
     sitio aunque el backend viva en otro dominio. */
  async rewrites() {
    return [{ source: "/graphql", destination: `${BACKEND_URL}/graphql` }];
  },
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
