import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "../components/ui/feedback";

export const metadata: Metadata = {
  title: "Personal Life OS - Interactive Productivity Hub",
  description: "An elegant, secure, and glassmorphic single-user workspace to track notes, habits, tasks, target goals, schedule, and daily reflections.",
  icons: {
    icon: "/favicon.ico",
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-[#05060f] text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-300">
        <ToastProvider>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
