import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { Feel } from "@/components/feel";
import { InstallWorker } from "@/components/install-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Phool Power", template: "%s | Phool Power" },
  description: "The working book for Phool Power, florist.",
  applicationName: "Phool Power",
  appleWebApp: { capable: true, title: "Phool Power", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        {children}
        <Toaster position="top-center" offset={{ top: "calc(var(--top) + 16px)" }} mobileOffset={{ top: "calc(var(--top) + 10px)", left: 12, right: 12 }} toastOptions={{ style: { background: "#25151d", color: "#ffffff", border: 0, fontFamily: "var(--font-sans)", fontWeight: 600, fontSize: "1rem" } }} />
        <InstallWorker />
        <Feel />
      </body>
    </html>
  );
}
