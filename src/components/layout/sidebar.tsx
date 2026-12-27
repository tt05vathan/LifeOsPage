"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "../../stores/auth";
import { useEffect, useState } from "react";
import { userApi, UserProfile } from "../../services/api";
import {
  LayoutDashboard,
  BookOpen,
  CheckSquare,
  Calendar,
  BookMarked,
  Lock,
  Flame,
  Search,
  Settings,
  LogOut,
  User as UserIcon,
  Menu,
  X,
  CreditCard,
  GraduationCap,
  Calculator,
  FlaskConical,
  FolderOpen
} from "lucide-react";

const menuItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, color: "text-emerald-400" },
  { href: "/academy", label: "AI Academy", icon: GraduationCap, color: "text-violet-400" },
  { href: "/calculations", label: "Calculations", icon: Calculator, color: "text-blue-400" },
  { href: "/notes", label: "Notes", icon: BookOpen, color: "text-cyan-400" },
  { href: "/docs", label: "Local Docs", icon: FolderOpen, color: "text-teal-400" },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, color: "text-amber-400" },
  { href: "/testing", label: "Testing", icon: FlaskConical, color: "text-emerald-400" },
  { href: "/calendar", label: "Calendar", icon: Calendar, color: "text-indigo-400" },
  { href: "/journal", label: "Journal", icon: BookMarked, color: "text-pink-400" },
  { href: "/expenses", label: "Room Expenses", icon: CreditCard, color: "text-emerald-400" },
  { href: "/secret-notes", label: "Secret Notes", icon: Lock, color: "text-rose-400" },
  { href: "/habits", label: "Habits", icon: Flame, color: "text-orange-400" },
  { href: "/search", label: "Global Search", icon: Search, color: "text-indigo-400" },
  { href: "/settings", label: "Settings", icon: Settings, color: "text-slate-400" },
];

interface SidebarProps {
  isCollapsed?: boolean;
  onToggle?: () => void;
}

export default function Sidebar({ isCollapsed = false, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { role, logout } = useAuthStore();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isOpen, setIsOpen] = useState(false); // Mobile sidebar toggle

  useEffect(() => {
    async function fetchProfile() {
      try {
        const data = await userApi.getProfile();
        setProfile(data);
      } catch (err) {
        // Silent catch: fallback to default user info if API is not loaded or errors
      }
    }
    fetchProfile();
  }, []);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const toggleSidebar = () => setIsOpen(!isOpen);

  const isReallyCollapsed = isCollapsed && !isOpen;

  const sidebarContent = (
    <div className={`flex flex-col h-full bg-[#090b16]/95 backdrop-blur-xl border-r border-slate-800/80 text-slate-100 shadow-2xl shadow-black/65 transition-all duration-300 ${isReallyCollapsed ? 'w-16' : 'w-64'}`}>
      {/* Brand Header */}
      <div className={`p-6 border-b border-slate-800/60 flex items-center transition-all duration-300 ${isReallyCollapsed ? 'justify-center px-0 py-6' : 'justify-between'}`}>
        {!isReallyCollapsed && (
          <div className="animate-fade-in">
            <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500 bg-clip-text text-transparent flex items-center gap-2">
              <span>Life OS</span>
            </h1>
            <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mt-1">
              {role === "admin" ? "Admin Workspace" : "User Workspace"}
            </p>
          </div>
        )}
        {/* Collapse Toggle Button (Desktop Only) */}
        <button
          onClick={onToggle}
          title={isReallyCollapsed ? "Expand Navigation" : "Collapse Navigation"}
          className="hidden md:flex p-1.5 text-slate-405 hover:text-slate-200 hover:bg-slate-900 border border-slate-800/40 rounded-xl transition-all"
        >
          {isReallyCollapsed ? <Menu className="h-4 w-4" /> : <X className="h-4 w-4" />}
        </button>
        {/* Mobile Close Button */}
        <button onClick={toggleSidebar} className="md:hidden p-1 text-slate-400 hover:text-slate-200">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* User Profile Card */}
      <div className={`py-4 border-b border-slate-800/40 transition-all duration-300 ${isReallyCollapsed ? 'px-2 flex justify-center' : 'px-6'}`}>
        <div className={`flex items-center transition-all duration-300 bg-slate-950/40 border border-slate-800/50 rounded-xl hover:border-emerald-500/20 ${isReallyCollapsed ? 'p-1.5' : 'p-3 gap-3'}`}>
          <div className="relative shrink-0 flex items-center justify-center">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Avatar"
                className="h-8 w-8 rounded-lg object-cover border border-slate-800"
              />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <UserIcon className="h-4 w-4" />
              </div>
            )}
            <div className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-[#090b16] animate-pulse"></div>
          </div>
          {!isReallyCollapsed && (
            <div className="min-w-0 animate-fade-in">
              <h4 className="text-xs font-bold text-slate-200 truncate">{profile?.name || "Life OS Member"}</h4>
              <p className="text-[10px] text-slate-500 truncate mt-0.5">{profile?.email || "online"}</p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Links */}
      <nav className={`flex-1 py-4 space-y-1 overflow-y-auto custom-scrollbar transition-all duration-300 ${isReallyCollapsed ? 'px-1' : 'px-4'}`}>
        {menuItems
          .filter((item) => {
            if (role === "user") {
              return item.href !== "/expenses" && item.href !== "/calculations";
            }
            return true;
          })
          .map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsOpen(false)} // Close sidebar on mobile item click
              title={isReallyCollapsed ? item.label : undefined}
              className={`group flex items-center transition-all duration-200 ${
                isReallyCollapsed
                  ? "justify-center h-10 w-10 mx-auto rounded-xl"
                  : "gap-3 px-4 py-3 rounded-xl"
              } text-xs font-semibold tracking-wide ${
                isActive
                  ? "bg-emerald-500/10 border-l-2 border-emerald-500 text-emerald-400 shadow-md shadow-emerald-500/5"
                  : "text-slate-400 hover:bg-slate-900/60 hover:text-slate-200"
              }`}
            >
              <Icon className={`h-4.5 w-4.5 transition-transform duration-200 group-hover:scale-110 ${isActive ? item.color : "text-slate-500 group-hover:text-slate-300"}`} />
              {!isReallyCollapsed && <span className="animate-fade-in">{item.label}</span>}
              {!isReallyCollapsed && isActive && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-glow shadow-emerald-400"></span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer Logout */}
      <div className={`p-4 border-t border-slate-800/60 bg-slate-950/20 transition-all duration-300 ${isReallyCollapsed ? 'px-1' : ''}`}>
        <button
          onClick={handleLogout}
          title={isReallyCollapsed ? "Logout Session" : undefined}
          className={`flex items-center justify-center text-xs font-bold text-rose-400 rounded-xl bg-rose-950/10 border border-rose-950/20 hover:bg-rose-950/20 hover:border-rose-900/40 transition-all active:scale-[0.98] ${
            isReallyCollapsed
              ? "h-10 w-10 mx-auto"
              : "w-full gap-2.5 px-4 py-3"
          }`}
        >
          <LogOut className="h-4.5 w-4.5" />
          {!isReallyCollapsed && <span className="animate-fade-in">Logout Session</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="md:hidden fixed top-0 left-0 right-0 bg-[#05060f]/80 backdrop-blur-md border-b border-slate-800/50 h-16 flex items-center justify-between px-6 z-40">
        <h1 className="text-base font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-500 bg-clip-text text-transparent">
          Life OS
        </h1>
        <button onClick={toggleSidebar} className="p-2 text-slate-400 hover:text-slate-250 border border-slate-800/80 rounded-xl bg-slate-900/40 hover:bg-slate-900">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Desktop Fixed Aside Sidebar */}
      <aside className={`hidden md:flex flex-col h-screen fixed left-0 top-0 z-30 transition-all duration-300 ${isReallyCollapsed ? 'w-16' : 'w-64'}`}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Slide-over */}
      {isOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div onClick={toggleSidebar} className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" />

          {/* Drawer body */}
          <div className="relative flex flex-col h-full z-10 animate-fade-in-up">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
