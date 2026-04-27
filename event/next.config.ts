import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/bloom-evolve",
  assetPrefix: "/bloom-evolve",
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**.supabase.co" }],
  },
};

export default nextConfig;
