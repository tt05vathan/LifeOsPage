"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "../../services/api";
import { useAuthStore } from "../../stores/auth";
import { Lock, ShieldCheck, AlertCircle, User } from "lucide-react";

export default function LoginPage() {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { token, role: userRole, setAuth } = useAuthStore();

  useEffect(() => {
    if (token) {
      if (userRole === "user") {
        router.push("/expenses");
      } else {
        router.push("/dashboard");
      }
    }
  }, [token, userRole, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await authApi.login(name, password);
      setAuth(data.access_token, data.role, data.name);
      if (data.role === "user") {
        router.push("/expenses");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      if (err.response) {
        // The server responded with an error status code
        const status = err.response.status;
        const detail = err.response.data?.detail;
        if (status === 401) {
          setError(detail || "Invalid username or password.");
        } else if (status === 500) {
          setError(detail || "Internal Server Error. The server encountered an issue.");
        } else {
          setError(detail || `Server error (${status}). Please try again.`);
        }
      } else if (err.request) {
        // The request was made but no response was received (network timeout, CORS block, or server down)
        setError("Network error. Could not connect to the backend server. Please verify the backend is running and accessible.");
      } else {
        // Error setting up the request
        setError(err.message || "An unexpected error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#04050e] text-slate-100 flex items-center justify-center px-4 overflow-hidden">
      {/* Dynamic Background Aura Lights */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-emerald-500/10 blur-[80px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-80 h-80 rounded-full bg-indigo-500/10 blur-[80px] pointer-events-none"></div>

      {/* Main glass card container */}
      <div className="relative w-full max-w-md glass-card p-8 md:p-10 rounded-3xl border border-slate-800/80 shadow-2xl shadow-black/80 animate-fade-in-up">
        
        {/* Animated Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative group">
            <div className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-500 blur-md opacity-40 group-hover:opacity-70 transition-all duration-500 animate-pulse"></div>
            <div className="relative bg-slate-950 p-4 rounded-2xl border border-emerald-500/30 flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-105">
              <Lock className="h-7 w-7 text-emerald-400" />
            </div>
          </div>
          
          <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-slate-200 to-slate-400 bg-clip-text text-transparent">
            Personal Life OS
          </h1>
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mt-1.5 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500/80" />
            <span>Secure Vault Access</span>
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Username / Name
            </label>
            <div className="relative">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alice"
                className="w-full glass-input pr-10 focus:border-emerald-500/50"
                required
              />
              <div className="absolute right-3.5 top-3 text-slate-500">
                <User className="h-4.5 w-4.5" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Access Password
            </label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full glass-input pr-10 focus:border-emerald-500/50"
                required
              />
              <div className="absolute right-3.5 top-3 text-slate-500">
                <Lock className="h-4.5 w-4.5" />
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs p-4 rounded-xl flex items-start gap-2.5 animate-fade-in-up">
              <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full relative group overflow-hidden bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-[#05060f] font-bold py-3.5 px-4 rounded-xl transition-all duration-300 shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-[0.98] disabled:opacity-50"
          >
            {/* Hover sheen effect */}
            <span className="absolute inset-0 w-full h-full bg-white/20 transform -skew-x-12 -translate-x-full group-hover:animate-shine"></span>
            <span className="relative flex items-center justify-center gap-2 text-sm tracking-wide">
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-[#05060f] border-t-transparent"></div>
                  <span>Authenticating Vault...</span>
                </>
              ) : (
                <span>Unlock Life OS</span>
              )}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
