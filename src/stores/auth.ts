import { create } from "zustand";

interface AuthState {
  token: string | null;
  role: string | null;
  name: string | null;
  setAuth: (token: string, role: string, name: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: typeof window !== "undefined" ? localStorage.getItem("lifeos_token") : null,
  role: typeof window !== "undefined" ? localStorage.getItem("lifeos_role") : null,
  name: typeof window !== "undefined" ? localStorage.getItem("lifeos_name") : null,
  setAuth: (token: string, role: string, name: string) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("lifeos_token", token);
      localStorage.setItem("lifeos_role", role);
      localStorage.setItem("lifeos_name", name);
    }
    set({ token, role, name });
  },
  logout: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("lifeos_token");
      localStorage.removeItem("lifeos_role");
      localStorage.removeItem("lifeos_name");
    }
    set({ token: null, role: null, name: null });
  },
}));
