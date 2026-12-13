import type { NextConfig } from "next";
import { getSecurityHeaders } from "./src/lib/security-headers";

const noIndex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      { source: "/:path*", headers: getSecurityHeaders() },
      ...["/admin/:path*", "/login", "/no-autorizado", "/cancelar/:path*", "/reservar/exito/:path*"]
        .map((source) => ({ source, headers: noIndex })),
    ];
  },
};

export default nextConfig;
