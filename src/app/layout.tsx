import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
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
export const viewport: Viewport = { themeColor: "#faf8f1", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        {children}
        <Toaster position="top-center" toastOptions={{ style: { background: "#23352a", color: "#faf8f1", border: 0, fontFamily: "var(--font-sans)", fontWeight: 600, fontSize: "0.9375rem" } }} />
        <InstallWorker />
      </body>
    </html>
  );
}
