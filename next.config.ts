import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: the site is plain files, ready for a free static host later.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
};

export default nextConfig;
