import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CSV imports are up to 5 MB (the default action body limit is 1 MB)
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
