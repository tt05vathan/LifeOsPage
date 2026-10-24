"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "../../stores/auth";
import Sidebar from "../../components/layout/sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const token = useAuthStore((state) => state.token);
  const role = useAuthStore((state) => state.role);
  const [mounted, setMounted] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem("sidebar_collapsed");
    if (stored === "true") {
      setIsSidebarCollapsed(true);
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      if (!token) {
        router.push("/login");
      } else if (role === "user" && (pathname.startsWith("/expenses") || pathname.startsWith("/calculations"))) {
        router.push("/dashboard");
      }
    }
  }, [mounted, token, role, pathname, router]);

  const handleToggleSidebar = () => {
    const nextVal = !isSidebarCollapsed;
    setIsSidebarCollapsed(nextVal);
    localStorage.setItem("sidebar_collapsed", String(nextVal));
  };

  if (!mounted || !token) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#05060f] text-slate-100">
        <div className="relative">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-slate-800 border-t-emerald-400"></div>
          <div className="absolute inset-0 m-auto h-2 w-2 rounded-full bg-emerald-400 animate-ping"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#05060f] text-slate-100 flex flex-col md:flex-row">
      <Sidebar isCollapsed={isSidebarCollapsed} onToggle={handleToggleSidebar} />
      <main 
        className={`ml-0 ${isSidebarCollapsed ? 'md:ml-16' : 'md:ml-64'} flex-1 p-[35px] pt-20 md:pt-[35px] overflow-y-auto min-h-screen transition-all duration-300 w-full`}
      >
        <div className="w-full animate-fade-in-up">
          {children}
        </div>
      </main>
    </div>
  );
}
