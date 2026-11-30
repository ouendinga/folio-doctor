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
  title: "FolioDoctor · Tu portafolio, tu perfil y tu lugar en el mercado",
  description: "Abre tu portafolio en un navegador de verdad, valora tus proyectos y tu GitHub, y te dice cuánto cobra tu rol y cómo estás frente a las ofertas tech en España.",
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

