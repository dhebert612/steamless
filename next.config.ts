import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatars.steamstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "avatars.akamai.steamstatic.com", pathname: "/**" },
      { protocol: "https", hostname: "steamcdn-a.akamaihd.net", pathname: "/**" },
      { protocol: "https", hostname: "steamlessblob.blob.core.windows.net", pathname: "/**" },
      { protocol: "http", hostname: "127.0.0.1", pathname: "/**" },
      new URL('https://cdn.cloudflare.steamstatic.com/steam/apps/**')
    ],
  },
};

export default nextConfig;
