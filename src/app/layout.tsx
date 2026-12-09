import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { UIProvider } from "@/components/ui/UIProvider";
import { PrivacidadProvider } from "@/components/ui/MontoPrivado";
import { SplashScreen } from "@/components/ui/SplashScreen";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FinanPy - Cobranza Digital",
  description: "Sistema de gestion de creditos, ventas y cobranzas",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/logo-finanpy.png?v=3", type: "image/png" }],
    shortcut: ["/logo-finanpy.png?v=3"],
    apple: [
      { url: "/logo-finanpy.png?v=3", sizes: "500x500", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FinanPy",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#061B49",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${inter.className} bg-[#F4F7FC] text-slate-900 antialiased min-h-screen flex flex-col`}
      >
        <SplashScreen />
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
      </body>
    </html>
  );
}