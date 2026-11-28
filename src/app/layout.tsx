import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My stay · Arbio-inspired guest portal",
  description: "Your stay, apartment guide and step-by-step support. An independent fictional demo.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
