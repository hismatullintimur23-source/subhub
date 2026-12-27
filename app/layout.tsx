import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/app";
import "./globals.css";

export const metadata: Metadata = { title: "SubHub — подписки от людей для людей", description: "Маркетплейс подписок с безопасными сделками" };
export const viewport: Viewport = { themeColor: "#101014", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ru"><body><AppProvider>{children}</AppProvider></body></html>;
}
