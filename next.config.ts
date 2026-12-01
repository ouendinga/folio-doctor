import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El indicador de desarrollo de Next sale en las capturas del e2e y tapa contenido.
  devIndicators: false,
  // La imagen del VPS (Dockerfile) se construye en modo standalone; en local y en
  // la CI, como siempre.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  // Vercel ponía HSTS solo; en el VPS lo pone la app (norma: HSTS con preload).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }],
      },
    ];
  },
};

export default nextConfig;
