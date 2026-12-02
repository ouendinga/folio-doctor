import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

// next/font descarga Outfit al compilar y la sirve desde nuestro dominio: pedirla a
// fonts.googleapis.com en cada visita le pasaría a Google la IP del visitante sin
// consentimiento (LG München, 20.01.2022, 3 O 17493/20).
const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-outfit",
});

const title = "FolioDoctor · Portafolio, perfil y lugar en el mercado";
const description = "Abre un portafolio en un navegador de verdad, valora sus proyectos y su GitHub, y calcula cuánto cobra su rol y cómo está frente a las ofertas tech en España.";

// La tarjeta social (src/app/opengraph-image.png y twitter-image.png) la pone Next.js;
// metadataBase hace absoluta su URL, que es lo que exigen WhatsApp y Meta.
// Se regenera con `node scripts/tarjeta-social.mjs`.
export const metadata: Metadata = {
  metadataBase: new URL("https://foliodoctor.alvarosolis.dev"),
  title,
  description,
  openGraph: {
    type: "website",
    url: "/",
    siteName: "FolioDoctor",
    locale: "es_ES",
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={outfit.variable} suppressHydrationWarning>
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

