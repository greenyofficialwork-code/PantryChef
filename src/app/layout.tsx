import type { Metadata, Viewport } from "next";
import "@fontsource/young-serif";
import "@fontsource-variable/figtree";
import "./globals.css";
import { ClientSetup } from "@/components/client-setup";
import { I18nProvider } from "@/components/i18n";
import { languageOf } from "@/lib/i18n/languages";
import { getLang, getMessages } from "@/lib/i18n/server";
import { ToastProvider } from "@/components/toast";

export const metadata: Metadata = {
  title: { default: "PantryChef", template: "%s · PantryChef" },
  description: "Know what you have. Discover what you can cook. Let PantryChef guide you every step of the way.",
  applicationName: "PantryChef",
  appleWebApp: { capable: true, title: "PantryChef", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#f5efe3", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, messages] = await Promise.all([getLang(), getMessages()]);
  return (
    <html lang={lang === "taglish" ? "fil" : lang} dir={languageOf(lang).rtl ? "rtl" : "ltr"}>
      <body className="min-h-dvh antialiased">
        <I18nProvider lang={lang} messages={messages}><ToastProvider>{children}</ToastProvider></I18nProvider>
        <ClientSetup />
      </body>
    </html>
  );
}
