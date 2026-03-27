import type { NextConfig } from "next";

const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatars.steamstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "avatars.akamai.steamstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "steamcdn-a.akamaihd.net", pathname: "/**" },
      { protocol: "https", hostname: "steamlessblob.blob.core.windows.net", pathname: "/**" },
      { protocol: "https", hostname: "cdn.cloudflare.steamstatic.com", pathname: "/**" },
      { protocol: "http", hostname: "127.0.0.1", pathname: "/**" },
      { protocol: "https", hostname: "example.com", pathname: "/**" },
      { protocol: "https", hostname: "i.pravatar.cc", pathname: "/**" },
      { protocol: "https", hostname: "api.rawg.io", pathname: "/**" },
    ],
  },
  // Use /tmp for cache on Azure App Service (wwwroot can have permission issues)
  cacheMaxMemorySize: 0, // Disable in-memory caching, use disk
  ...(process.env.AZURE_WEBAPP_NAME && {
    distDir: ".next",
    experimental: {
      // Use a writable directory for ISR/fetch cache on Azure
      isrMemoryCacheSize: 0,
    },
  }),
} as NextConfig;

export default nextConfig;
