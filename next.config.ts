import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OpenTTS is a fully static, frontend-only app: no API routes, no server data.
  output: "export",
  trailingSlash: true,
  // Set NEXT_PUBLIC_BASE_PATH=/open-tts only for sub-path hosting
  // (e.g. a GitHub Pages project site). Empty/unset = serve from root
  // (local dev, Cloudflare Workers, custom domain).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  assetPrefix: process.env.NEXT_PUBLIC_BASE_PATH || "",
  images: { unoptimized: true },
};

export default nextConfig;
