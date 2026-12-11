import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VELORA | Seu tempo. Seu dinheiro. Sua vida.",
  description:
    "Organize suas finanças, planeje seus dias e conquiste seus objetivos em um único lugar.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}