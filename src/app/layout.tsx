import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stay support · Courtyard apartment",
  description: "Short, step-by-step help for your stay. Fictional apartment demo.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
