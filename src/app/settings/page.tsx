"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { userApi, UserProfile } from "../../services/api";
import { useAuthStore } from "../../stores/auth";
import { 
  User, 
  Settings, 
  LogOut, 
  Save, 
  ShieldCheck, 
  Database,
  Monitor,
  ArrowLeft
} from "lucide-react";

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const data = await userApi.getProfile();
      setProfile(data);
      setName(data.name || "");
      setEmail(data.email || "");
      setAvatarUrl(data.avatar_url || "");
    } catch (err) {
      setError("Failed to load user profile.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    setSaveLoading(true);

    try {
      const updated = await userApi.updateProfile({
        name,
        email,
        avatar_url: avatarUrl,
      });
      setProfile(updated);
      setMessage("Profile updated successfully!");
    } catch (err) {
      setError("Failed to update profile.");
    } finally {
      setSaveLoading(false);
    }
  }

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="relative">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-800 border-t-emerald-400"></div>
          <div className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/dashboard"
            className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-emerald-500/30 text-slate-400 hover:text-emerald-450 rounded-xl transition-all shadow-inner shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span>System Settings</span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Configure profile details, secure keys, and explore database connections.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column Profile Form */}
        <div className="glass-card p-6 rounded-2xl lg:col-span-2 border border-slate-800/80 shadow-2xl">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200 mb-5 flex items-center gap-2">
            <User className="h-4.5 w-4.5 text-emerald-450" />
            <span>Profile Configuration</span>
          </h2>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-2">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Display Name"
                className="w-full glass-input text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-2">Contact Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full glass-input text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-2">Avatar URL (Optional)</label>
              <input
                type="text"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/avatar.png"
                className="w-full glass-input text-xs"
              />
            </div>

            {message && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider p-3.5 rounded-xl">
                {message}
              </div>
            )}
            {error && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-bold uppercase tracking-wider p-3.5 rounded-xl">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saveLoading}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-[0.98] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saveLoading ? "Saving" : "Save Settings"}</span>
            </button>
          </form>
        </div>

        {/* Right Column Auth & Info */}
        <div className="space-y-6">
          
          {/* Security Gate Info */}
          <div className="glass-card p-6 rounded-2xl border border-slate-800/80 shadow-2xl space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-rose-455" />
              <span>Auth Shield Status</span>
            </h2>
            <div className="space-y-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 leading-relaxed">
              <p>Type: <span className="text-emerald-400 font-extrabold">Single User</span></p>
              <p>Token: <span className="text-slate-350">Stateless JWT</span></p>
              <p>Secrets: <span className="text-slate-350">Encrypted AES</span></p>
            </div>
            <button
              onClick={handleLogout}
              className="w-full py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout Session</span>
            </button>
          </div>

          {/* Database Info */}
          <div className="glass-card p-6 rounded-2xl border border-slate-800/80 shadow-2xl space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Database className="h-4.5 w-4.5 text-cyan-455" />
              <span>Runtime Engine</span>
            </h2>
            <div className="space-y-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 leading-relaxed">
              <p>Stack: <span className="text-slate-350">FastAPI + Next.js</span></p>
              <p>Database: <span className="text-slate-350">PostgreSQL (Supabase)</span></p>
              <p>State: <span className="text-slate-350">Zustand Store</span></p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
