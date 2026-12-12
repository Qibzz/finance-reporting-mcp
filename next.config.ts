import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@modelcontextprotocol/sdk"],
  turbopack: {
    // Paksa root ke folder finance-app (hindari deteksi root ke parent monorepo)
    root: process.cwd(),
  },
};

export default nextConfig;
