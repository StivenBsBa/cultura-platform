import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // Mantiene la comprobación de tipos, evitando el parser de `tsc --showConfig`
  // que falla bajo la combinación actual de Next.js y Node 24.
  experimental: { useTypeScriptCli: false, proxyClientMaxBodySize: "1mb" },
};
export default nextConfig;
