import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SociaFlow AI — One Platform. Every Social.",
  description:
    "An AI-powered social media management workforce with specialist agents and human approval.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
