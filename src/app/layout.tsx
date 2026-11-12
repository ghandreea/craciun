import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dragă Moșule",
  description: "Scrisori către Moș Crăciun, cadouri rezervate în secret și Secret Santa pentru familie.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
