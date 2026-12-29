import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { UIProvider } from "@/components/ui/UIProvider";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { PrivacidadProvider } from "@/components/ui/MontoPrivado";
import { SplashScreen } from "@/components/ui/SplashScreen";
import { OrientationLock } from "@/components/ui/OrientationLock";
import { NavigationLoader } from "@/components/ui/NavigationLoader";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Agrofinanzas - Gestión y Cobranzas",
  description: "Sistema de gestión de créditos, ventas y cobranzas",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/agrofinanzasicon.jpeg?v=1", type: "image/jpeg" }],
    shortcut: ["/agrofinanzasicon.jpeg?v=1"],
    apple: [
      { url: "/agrofinanzasicon.jpeg?v=1", sizes: "500x500", type: "image/jpeg" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Agrofinanzas",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#003B73",
  width: "device-width",
  initialScale: 1,
};

const scriptTemaInicial = `(function(){try{var t=localStorage.getItem('agrofinanzas_tema');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: scriptTemaInicial }}
        />
      </head>
      <body
        className={`${inter.className} bg-[#F4F8FB] text-slate-900 antialiased min-h-screen flex flex-col`}
      >
        <Suspense fallback={null}>
          <NavigationLoader />
        </Suspense>
        <OrientationLock />
        <SplashScreen />
        <ThemeProvider>
          <UIProvider>
            <PrivacidadProvider>
              <Sidebar />
              <div className="md:pl-64 flex-1 flex flex-col min-w-0">
                <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-8">
                  {children}
                </main>
              </div>
            </PrivacidadProvider>
          </UIProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}