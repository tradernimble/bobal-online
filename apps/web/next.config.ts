import type { NextConfig } from "next";

function apiOrigin() {
  const raw = process.env.API_ORIGIN ?? process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001/api/v1";
  try {
    const url = new URL(raw);
    return `${url.protocol}//${url.host}`;
  } catch {
    return "http://127.0.0.1:3001";
  }
}

const nextConfig: NextConfig = {
  transpilePackages: ["@bobal/shared"],
  async rewrites() {
    const origin = apiOrigin();
    return [{ source: "/uploads/:path*", destination: `${origin}/uploads/:path*` }];
  },
};

export default nextConfig;
