import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The floating dev badge sits on top of the full-screen timer.
  devIndicators: false,
  partialPrefetching: true,
};

export default nextConfig;
