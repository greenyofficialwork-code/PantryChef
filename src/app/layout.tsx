import type { Metadata, Viewport } from "next";
import "@fontsource/young-serif";
import "@fontsource-variable/figtree";
import "./globals.css";
import { ClientSetup } from "@/components/client-setup";
import { ToastProvider } from "@/components/toast";

export const metadata: Metadata = {
  title: { default: "PantryChef", template: "%s · PantryChef" },
  description: "Know what you have. Discover what you can cook. Let PantryChef guide you every step of the way.",
  applicationName: "PantryChef",
  appleWebApp: { capable: true, title: "PantryChef", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#f5efe3", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <ToastProvider>{children}</ToastProvider>
        <ClientSetup />
      </body>
    </html>
  );
}
