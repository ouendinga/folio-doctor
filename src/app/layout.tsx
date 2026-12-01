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

export const metadata: Metadata = {
  title: "FolioDoctor · Portafolio, perfil y lugar en el mercado",
  description: "Abre un portafolio en un navegador de verdad, valora sus proyectos y su GitHub, y calcula cuánto cobra su rol y cómo está frente a las ofertas tech en España.",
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

