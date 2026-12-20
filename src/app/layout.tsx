import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./globals.css";
import { SessionWorkspaceProvider } from "@/lib/workspace/session-store";
import { AppShell } from "@/components/layout/AppShell";
import { BootstrapClient } from "@/components/layout/BootstrapClient";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TEACHER AI — Teaching, Planning & Assessment Assistant",
  description:
    "Create validated question papers, aligned answer keys, and structured lesson plans with teacher review and DOCX/PDF export.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <BootstrapClient />
        <SessionWorkspaceProvider>
          <AppShell>{children}</AppShell>
        </SessionWorkspaceProvider>
      </body>
    </html>
  );
}
