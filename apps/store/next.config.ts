import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Los paquetes del workspace se publican como TypeScript sin compilar:
     Next los transpila junto con la app. */
  transpilePackages: ["@nicore/data", "@nicore/ui"],
};

export default nextConfig;
