import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return {
      // "/" is the static EriksVoice landing page (public/landing, see scripts/import-landing.mjs).
      // "/home" is the same page with the service-and-operations positioning (public/landing/home.html),
      // kept beside "/" until it replaces it. It must come before the client portal's "/[slug]".
      beforeFiles: [
        { source: "/", destination: "/landing/index.html" },
        { source: "/home", destination: "/landing/home.html" },
      ],
    };
  },
};

export default nextConfig;
