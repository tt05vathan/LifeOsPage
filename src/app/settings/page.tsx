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
  ArrowLeft,
  Loader2,
  UserPlus,
  Users,
  Trash2,
  X,
  Eye,
  EyeOff
} from "lucide-react";
import { 
  PageLoading, 
  ErrorState, 
  toast, 
  getErrorMessage, 
  confirmAction 
} from "../../components/ui/feedback";

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { role, name: currentAuthName, logout } = useAuthStore();
  const isAdmin = role?.toLowerCase() === "admin";
  const router = useRouter();

  // Admin User Management State
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState("user");
  const [createUserLoading, setCreateUserLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    loadProfile();
    if (isAdmin) {
      loadUsers();
    }
  }, [isAdmin]);

  async function loadUsers() {
    setUsersLoading(true);
    try {
      const data = await userApi.listUsers();
      setUsersList(data || []);
    } catch (err) {
      console.warn("Failed to load users", err);
    } finally {
      setUsersLoading(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newUserName.trim()) {
      toast.error("Please enter a username");
      return;
    }
    if (!newUserPassword) {
      toast.error("Please enter a password");
      return;
    }

    setCreateUserLoading(true);
    try {
      const created = await userApi.createUser({
        name: newUserName.trim(),
        password: newUserPassword,
        email: newUserEmail.trim() || undefined,
        role: newUserRole,
      });
      toast.success(`User "${created.name}" created successfully!`);
      setNewUserName("");
      setNewUserPassword("");
      setNewUserEmail("");
      setNewUserRole("user");
      setShowAddUserModal(false);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create user."));
    } finally {
      setCreateUserLoading(false);
    }
  }

  async function handleDeleteUser(user: UserProfile) {
    const ok = await confirmAction({
      title: `Delete user "${user.name}"?`,
      message: `This action will permanently delete user account "${user.name}". Are you sure?`,
      confirmLabel: "Delete User",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await userApi.deleteUser(user.id);
      toast.success(`User "${user.name}" deleted.`);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete user."));
    }
  }

  async function loadProfile() {
    setLoading(true);
    setError(null);
    try {
      const data = await userApi.getProfile();
      setProfile(data);
      setName(data.name || "");
      setEmail(data.email || "");
      setAvatarUrl(data.avatar_url || "");
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to load user profile.");
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaveLoading(true);

    try {
      const updated = await userApi.updateProfile({
        name: name.trim(),
        email: email.trim(),
        avatar_url: avatarUrl.trim() || undefined,
      });
      setProfile(updated);
      toast.success("Profile updated successfully!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update profile."));
    } finally {
      setSaveLoading(false);
    }
  }

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: "Logout Session",
      message: "Are you sure you want to end your current session and return to the login screen?",
      confirmLabel: "Logout",
      variant: "danger",
    });
    if (!ok) return;

    logout();
    toast.info("Logged out successfully");
    router.push("/login");
  };

  if (loading) {
    return <PageLoading message="Loading system settings..." />;
  }

  if (error && !profile) {
    return (
      <ErrorState 
        title="Could not load settings" 
        message={error} 
        onRetry={loadProfile} 
      />
    );
  }

  return (
    <div className="space-y-6 w-full animate-fade-in-up">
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

            <button
              type="submit"
              disabled={saveLoading}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              {saveLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Settings</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Admin User Management Section */}
        {isAdmin && (
          <div className="glass-card p-6 rounded-2xl lg:col-span-2 border border-slate-800/80 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <span>User Management</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-300 border border-violet-500/30">
                      Admin Panel
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Create and manage accounts for your team members.
                  </p>
                </div>
              </div>

              {/* Add User Button */}
              <button
                type="button"
                onClick={() => {
                  setNewUserName("");
                  setNewUserPassword("");
                  setNewUserEmail("");
                  setNewUserRole("user");
                  setShowAddUserModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(16,185,129,0.2)] active:scale-[0.98] cursor-pointer self-start sm:self-auto shrink-0"
              >
                <UserPlus className="h-4 w-4 stroke-[2.5]" />
                <span>Add User</span>
              </button>
            </div>

            {/* Users Table / List */}
            {usersLoading ? (
              <div className="py-8 flex items-center justify-center text-slate-400 text-xs gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                <span>Loading users...</span>
              </div>
            ) : usersList.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No users found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {usersList.map((u) => {
                      const isCurrentUser = u.name?.toLowerCase() === (profile?.name || currentAuthName || "").toLowerCase();
                      return (
                        <tr key={u.id} className="hover:bg-slate-900/40 transition-colors">
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-emerald-400 shrink-0">
                                {(u.name || "U").slice(0, 1).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-200">
                                  {u.name}
                                </span>
                                {isCurrentUser && (
                                  <span className="ml-1.5 text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                                    You
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                u.role === "admin"
                                  ? "bg-violet-500/15 text-violet-300 border border-violet-500/30"
                                  : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              }`}
                            >
                              {u.role || "user"}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-400 text-[11px]">
                            {u.email || "—"}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {!isCurrentUser && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg hover:bg-rose-950/30 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                                title={`Delete ${u.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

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
              className="w-full py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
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

      {/* Add User Modal Dialog */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
          <div className="relative w-full max-w-md glass-card border border-slate-800 p-6 rounded-2xl shadow-2xl space-y-5 animate-scale-in bg-[#0c101d]">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Add New User</h3>
                  <p className="text-[10px] text-slate-400">Provision a new account with credentials.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Username *
                </label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g. alex"
                  required
                  autoFocus
                  className="w-full glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    placeholder="Set login password"
                    required
                    className="w-full glass-input text-xs pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="alex@lifeos.local"
                  className="w-full glass-input text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Role
                </label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="w-full glass-input text-xs bg-[#161a29] cursor-pointer"
                >
                  <option value="user" className="bg-[#161a29] text-slate-200">
                    User (Standard Access)
                  </option>
                  <option value="admin" className="bg-[#161a29] text-slate-200">
                    Admin (Full System Access)
                  </option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800/60">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createUserLoading}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  {createUserLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>Create User</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
