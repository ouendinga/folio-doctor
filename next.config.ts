import type { NextConfig } from "next";

// CSP (custos F2, hallazgo 2). Todo sale de nuestro origen: las fuentes las sirve
// next/font, las capturas del informe llegan como data:image/jpeg y las descargas son
// blob:. Next mete scripts en línea para hidratar, de ahí 'unsafe-inline'; lo que
// cierra de verdad es object-src, base-uri, form-action y frame-ancestors. En
// desarrollo, Next necesita eval para recargar en caliente: solo entonces.
const dev = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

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
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
