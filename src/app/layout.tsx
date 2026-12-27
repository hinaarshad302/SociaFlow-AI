import type { Metadata } from "next";
import "./globals.css";
import { WorkspaceProvider } from "@/components/workspace-context";
import ActiveWorkspaceBar from "@/components/active-workspace-bar";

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
      <body>
        <WorkspaceProvider>
          <ActiveWorkspaceBar />
          {children}
        </WorkspaceProvider>
      </body>
    </html>
  );
}
