import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El indicador de desarrollo de Next sale en las capturas del e2e y tapa contenido.
  devIndicators: false,
  // La imagen del VPS (Dockerfile) se construye en modo standalone; en local y en
  // la CI, como siempre.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
};

export default nextConfig;
