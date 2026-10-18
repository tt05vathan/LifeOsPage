"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { secretNotesApi, SecretNote, authApi } from "../../services/api";
import { useAuthStore } from "../../stores/auth";
import { encryptVaultData, decryptVaultData } from "../../utils/vaultCrypto";
import { 
  Lock, 
  Unlock,
  Eye, 
  EyeOff, 
  Copy, 
  Check, 
  Plus, 
  Trash2, 
  Save, 
  Key, 
  AlertTriangle, 
  ArrowLeft, 
  Loader2,
  Search,
  Globe,
  ExternalLink,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  User,
  Hash,
  Edit3,
  X,
  KeyRound,
  FileText,
  Layers
} from "lucide-react";
import { 
  toast, 
  confirmAction, 
  getErrorMessage, 
  LoadingState 
} from "../../components/ui/feedback";

const CATEGORIES = ["All", "Logins", "Financial", "Work", "Servers & API", "Personal", "Other"] as const;
type CategoryType = typeof CATEGORIES[number];

interface CredentialItem {
  id: string;
  title: string;
  username: string;
  password: string;
  url: string;
  category: string;
  notes: string;
  createdAt: string;
}

function generatePassword(
  length = 16,
  useUpper = true,
  useLower = true,
  useNumbers = true,
  useSymbols = true
) {
  let charset = "";
  if (useLower) charset += "abcdefghijklmnopqrstuvwxyz";
  if (useUpper) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (useNumbers) charset += "0123456789";
  if (useSymbols) charset += "!@#$%^&*()_+-=[]{}|;:,.<>?";
  if (!charset) charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

  let result = "";
  const cryptoObj = typeof window !== "undefined" ? window.crypto : null;
  if (cryptoObj && cryptoObj.getRandomValues) {
    const values = new Uint32Array(length);
    cryptoObj.getRandomValues(values);
    for (let i = 0; i < length; i++) {
      result += charset[values[i] % charset.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += charset[Math.floor(Math.random() * charset.length)];
    }
  }
  return result;
}

function getPasswordStrength(pass: string): { score: number; label: string; color: string } {
  if (!pass) return { score: 0, label: "None", color: "bg-slate-800" };
  let score = 0;
  if (pass.length >= 8) score += 1;
  if (pass.length >= 14) score += 1;
  if (/[a-z]/.test(pass) && /[A-Z]/.test(pass)) score += 1;
  if (/\d/.test(pass)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pass)) score += 1;

  if (score <= 2) return { score: 1, label: "Weak", color: "bg-rose-500" };
  if (score === 3) return { score: 2, label: "Fair", color: "bg-amber-500" };
  if (score === 4) return { score: 3, label: "Strong", color: "bg-emerald-400" };
  return { score: 4, label: "Very Strong", color: "bg-emerald-400" };
}

export default function SecretVaultPage() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  // Decoded credentials list
  const [credentials, setCredentials] = useState<CredentialItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadingCredentials, setLoadingCredentials] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>("All");

  // Form Editor State
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [title, setTitle] = useState("");
  const [username, setUsername] = useState("");
  const [credPassword, setCredPassword] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("Logins");
  const [notes, setNotes] = useState("");
  const [isFormDirty, setIsFormDirty] = useState(false);

  // Password Generator State
  const [showGenerator, setShowGenerator] = useState(false);
  const [genLength, setGenLength] = useState(16);
  const [genUpper, setGenUpper] = useState(true);
  const [genLower, setGenLower] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [generatedSample, setGeneratedSample] = useState("");

  // UI state
  const [revealPassword, setRevealPassword] = useState(false);
  const [savingSecretNote, setSavingSecretNote] = useState(false);
  const [deletingSecretNote, setDeletingSecretNote] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Filtered credentials
  const filteredCredentials = useMemo(() => {
    return credentials.filter((cred) => {
      const matchesCategory =
        selectedCategory === "All" ||
        cred.category.toLowerCase() === selectedCategory.toLowerCase();
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        cred.title.toLowerCase().includes(query) ||
        cred.username.toLowerCase().includes(query) ||
        cred.url.toLowerCase().includes(query) ||
        cred.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [credentials, selectedCategory, searchQuery]);

  const selectedCred = useMemo(() => {
    return credentials.find((c) => c.id === selectedId) || null;
  }, [credentials, selectedId]);

  // Load credential into form
  const selectCredential = (cred: CredentialItem) => {
    setIsCreatingNew(false);
    setSelectedId(cred.id);
    setTitle(cred.title);
    setUsername(cred.username);
    setCredPassword(cred.password);
    setUrl(cred.url);
    setCategory(cred.category || "Logins");
    setNotes(cred.notes);
    setIsFormDirty(false);
    setRevealPassword(false);
    setShowGenerator(false);
  };

  const handleCreateNew = () => {
    setIsCreatingNew(true);
    setSelectedId(null);
    setTitle("");
    setUsername("");
    setCredPassword("");
    setUrl("");
    setCategory("Logins");
    setNotes("");
    setIsFormDirty(true);
    setRevealPassword(true);
    setShowGenerator(false);
  };

  // Decode a list of raw notes from the backend using the client-side .env key
  const decodeAllNotes = useCallback(async (notesList: SecretNote[]): Promise<CredentialItem[]> => {
    return Promise.all(
      notesList.map(async (note) => {
        const decoded = await decryptVaultData(note.content);
        return {
          id: note.id,
          title: note.title || "Untitled Credential",
          username: decoded.username,
          password: decoded.password,
          url: decoded.url,
          category: decoded.category || "Logins",
          notes: decoded.notes,
          createdAt: note.created_at,
        };
      })
    );
  }, []);

  // Fetch and decrypt notes
  async function loadSecretNotes() {
    setLoadingCredentials(true);
    try {
      const data = await secretNotesApi.list();
      const decodedList = await decodeAllNotes(data);
      setCredentials(decodedList);

      if (decodedList.length > 0 && !selectedId) {
        selectCredential(decodedList[0]);
      }
    } catch (err) {
      console.error("Failed to load credentials from vault", err);
      toast.error(getErrorMessage(err, "Failed to load credentials from vault"));
    } finally {
      setLoadingCredentials(false);
    }
  }

  // Unlock Vault session
  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPasswordError("");

    const token = useAuthStore.getState().token;
    if (!token) {
      const msg = "Session expired. Please log in again.";
      setPasswordError(msg);
      toast.error(msg);
      return;
    }

    setUnlocking(true);
    try {
      await authApi.verifyVault(password);
      setIsUnlocked(true);
      toast.success("Password vault unlocked");
      await loadSecretNotes();
    } catch (err: any) {
      let errMsg = "An unexpected error occurred. Please try again.";
      if (err.response) {
        const status = err.response.status;
        const detail = err.response.data?.detail;
        if (status === 401) {
          errMsg = detail || "Incorrect master passcode. Access denied.";
        } else if (status === 500) {
          errMsg = detail || "Internal Server Error. The server encountered an issue.";
        } else {
          errMsg = detail || `Server error (${status}). Please try again.`;
        }
      } else if (err.request) {
        errMsg = "Network error. Could not connect to the backend server.";
      } else if (err.message) {
        errMsg = err.message;
      }
      setPasswordError(errMsg);
      toast.error(errMsg);
      setPassword("");
    } finally {
      setUnlocking(false);
    }
  };

  // Save Credential (Encrypt with AES-GCM-256 via .env key before sending)
  async function handleSave() {
    if (!title.trim()) return;
    if (savingSecretNote) return;

    setSavingSecretNote(true);
    try {
      // Client-side Zero-Knowledge AES-GCM Encryption using .env key
      const encryptedContent = await encryptVaultData({
        username,
        password: credPassword,
        url,
        category,
        notes,
      });

      if (selectedId && !isCreatingNew) {
        const updated = await secretNotesApi.update(selectedId, {
          title: title.trim(),
          content: encryptedContent,
        });
        const decodedUpdated = await decryptVaultData(updated.content);
        const updatedItem: CredentialItem = {
          id: updated.id,
          title: updated.title || title.trim(),
          username: decodedUpdated.username,
          password: decodedUpdated.password,
          url: decodedUpdated.url,
          category: decodedUpdated.category || category,
          notes: decodedUpdated.notes,
          createdAt: updated.created_at,
        };
        setCredentials((prev) => prev.map((n) => (n.id === selectedId ? updatedItem : n)));
        setIsFormDirty(false);
        toast.success("Credential updated");
      } else {
        const created = await secretNotesApi.create({
          title: title.trim(),
          content: encryptedContent,
        });
        const decodedCreated = await decryptVaultData(created.content);
        const createdItem: CredentialItem = {
          id: created.id,
          title: created.title || title.trim(),
          username: decodedCreated.username,
          password: decodedCreated.password,
          url: decodedCreated.url,
          category: decodedCreated.category || category,
          notes: decodedCreated.notes,
          createdAt: created.created_at,
        };
        setCredentials((prev) => [createdItem, ...prev]);
        setSelectedId(created.id);
        setIsCreatingNew(false);
        setIsFormDirty(false);
        toast.success("Credential encrypted and saved to vault");
      }
    } catch (err) {
      console.error("Failed to save password credential", err);
      toast.error(getErrorMessage(err, "Failed to save credential"));
    } finally {
      setSavingSecretNote(false);
    }
  }

  // Delete Credential
  async function handleDelete(id: string) {
    if (deletingSecretNote) return;

    const ok = await confirmAction({
      title: "Delete Credential",
      message: "Are you sure you want to permanently delete this credential from the vault? This cannot be recovered.",
      confirmLabel: "Delete Credential",
      variant: "danger",
    });
    if (!ok) return;

    setDeletingSecretNote(true);
    try {
      await secretNotesApi.delete(id);
      setCredentials((prev) => {
        const remaining = prev.filter((n) => n.id !== id);
        if (remaining.length > 0) {
          selectCredential(remaining[0]);
        } else {
          setSelectedId(null);
          setTitle("");
          setUsername("");
          setCredPassword("");
          setUrl("");
          setCategory("Logins");
          setNotes("");
          setIsCreatingNew(false);
        }
        return remaining;
      });
      toast.success("Credential deleted from vault");
    } catch (err) {
      console.error("Failed to delete credential", err);
      toast.error(getErrorMessage(err, "Failed to delete credential"));
    } finally {
      setDeletingSecretNote(false);
    }
  }

  const copyToClipboard = (text: string, fieldKey: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    toast.info(`Copied ${fieldKey} to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleGeneratePassword = () => {
    const newPass = generatePassword(genLength, genUpper, genLower, genNumbers, genSymbols);
    setGeneratedSample(newPass);
  };

  const applyGeneratedPassword = () => {
    if (generatedSample) {
      setCredPassword(generatedSample);
      setIsFormDirty(true);
      setRevealPassword(true);
      setShowGenerator(false);
    }
  };

  const strength = useMemo(() => getPasswordStrength(credPassword), [credPassword]);

  // Lock Screen with Master Passcode Keypad
  if (!isUnlocked) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] animate-fade-in-up">
        <div className="w-full max-w-md bg-[#0d0e1c]/70 border border-slate-800/80 p-8 rounded-3xl shadow-2xl backdrop-blur-xl flex flex-col items-center">
          <div className="flex flex-col items-center mb-6 text-center">
            <div className="relative group">
              <div className="absolute inset-0 rounded-full bg-emerald-500/10 blur-lg opacity-50 group-hover:opacity-75 transition-all duration-300"></div>
              <div className="relative bg-slate-950 p-4 rounded-2xl border border-emerald-500/30 flex items-center justify-center mb-3 shadow-inner">
                <KeyRound className="h-7 w-7 text-emerald-400" />
              </div>
            </div>
            <h2 className="text-base font-bold uppercase tracking-wider text-slate-100">Password Vault Locked</h2>
            <p className="text-slate-400 text-xs font-medium mt-1.5 max-w-xs leading-relaxed">
              Decrypted with client-side Zero-Knowledge AES key. Enter your Master Passcode to unlock.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="w-full space-y-4">
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="ENTER MASTER PASSCODE"
                className="w-full glass-input pr-10 text-center tracking-widest text-sm focus:border-emerald-500/40 font-mono bg-slate-950/80 border-slate-800"
                required
              />
              <div className="absolute right-3.5 top-3 text-slate-500">
                <Key className="h-4.5 w-4.5" />
              </div>
            </div>

            {passwordError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold p-3.5 rounded-xl flex items-center gap-2 justify-center animate-fade-in">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            {/* Virtual Dialpad */}
            <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto pt-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  type="button"
                  key={num}
                  onClick={() => setPassword((prev) => prev + num)}
                  className="h-11 w-11 rounded-full bg-slate-950 border border-slate-800 hover:border-emerald-500/30 hover:bg-emerald-950/10 active:scale-95 flex items-center justify-center text-xs font-bold text-slate-300 transition-all"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPassword("")}
                className="h-11 w-11 rounded-full bg-slate-950/50 border border-slate-900 hover:border-slate-800 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-slate-500 transition-all"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setPassword((prev) => prev + "0")}
                className="h-11 w-11 rounded-full bg-slate-950 border border-slate-800 hover:border-emerald-500/30 hover:bg-emerald-950/10 active:scale-95 flex items-center justify-center text-xs font-bold text-slate-300 transition-all"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPassword((prev) => prev.slice(0, -1))}
                className="h-11 w-11 rounded-full bg-slate-950/50 border border-slate-900 hover:border-slate-800 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-slate-500 transition-all"
              >
                Del
              </button>
            </div>

            <button
              type="submit"
              disabled={unlocking}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {unlocking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Decrypting Vault...</span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  <span>Unlock Password Vault</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Decrypted Password Vault Workspace
  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/dashboard"
            className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-emerald-500/30 text-slate-400 hover:text-emerald-400 rounded-xl transition-all shadow-inner shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2.5">
              <span>Password Vault</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                <span>AES-GCM-256 E2EE (.env Key)</span>
              </span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-0.5">
              Zero-knowledge encrypted passwords and credentials decoded directly in your browser.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsUnlocked(false)}
            className="px-3.5 py-2.5 bg-slate-900/80 hover:bg-slate-850 border border-slate-800 text-slate-400 hover:text-slate-200 font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
          >
            <Lock className="h-4 w-4 text-rose-400" />
            <span>Lock</span>
          </button>
          <button
            onClick={handleCreateNew}
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/15 active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>Add Password</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[calc(100vh-14rem)]">
        
        {/* Left Column: Search, Category Filter, and Credentials List */}
        <div className="lg:col-span-5 flex flex-col glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
          
          {/* Search & Category Header */}
          <div className="p-4 border-b border-slate-800/80 bg-slate-950/40 space-y-3">
            {/* Search Bar */}
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3.5 top-3 text-slate-500" />
              <input
                type="text"
                placeholder="Search passwords, accounts, urls..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-slate-950 border border-slate-800/90 rounded-xl text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/40 transition-all font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all uppercase tracking-wider ${
                    selectedCategory === cat
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-transparent hover:border-slate-800"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Credentials Item List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 custom-scrollbar max-h-[600px] lg:max-h-full">
            {loadingCredentials && credentials.length === 0 && (
              <div className="py-12">
                <LoadingState message="Decrypting credentials with Zero-Knowledge key..." />
              </div>
            )}

            {filteredCredentials.map((cred) => {
              const isSelected = selectedId === cred.id && !isCreatingNew;
              return (
                <div
                  key={cred.id}
                  onClick={() => selectCredential(cred)}
                  className={`group p-3 rounded-xl cursor-pointer transition-all border relative flex items-center justify-between gap-3 ${
                    isSelected
                      ? "bg-emerald-500/10 border-emerald-500/30 shadow-inner text-slate-100"
                      : "hover:bg-slate-900/50 border-slate-800/40 hover:border-slate-700/60 text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Category / Icon Avatar */}
                    <div className="h-9 w-9 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 text-emerald-400 font-bold text-xs uppercase shadow-inner">
                      {cred.title ? cred.title.charAt(0).toUpperCase() : <Key className="h-4 w-4" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-xs truncate text-slate-100 group-hover:text-emerald-300 transition-colors">
                          {cred.title}
                        </h3>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 uppercase font-semibold shrink-0">
                          {cred.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">
                        {cred.username || cred.url || "No username recorded"}
                      </p>
                    </div>
                  </div>

                  {/* Quick Action Copy Buttons */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {cred.username && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard(cred.username, `user-${cred.id}`);
                        }}
                        className="p-1.5 bg-slate-950 hover:bg-slate-850 border border-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-all"
                        title="Copy Username"
                      >
                        {copiedField === `user-${cred.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <User className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    {cred.password && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          copyToClipboard(cred.password, `pass-${cred.id}`);
                        }}
                        className="p-1.5 bg-slate-950 hover:bg-slate-850 border border-slate-800 rounded-lg text-slate-400 hover:text-emerald-400 transition-all"
                        title="Copy Password"
                      >
                        {copiedField === `pass-${cred.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Key className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {!loadingCredentials && filteredCredentials.length === 0 && (
              <div className="py-12 px-4 text-center">
                <div className="h-10 w-10 mx-auto rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 mb-2">
                  <KeyRound className="h-5 w-5" />
                </div>
                <p className="text-xs font-bold text-slate-400">No credentials found</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {searchQuery ? "Try a different search query" : "Click 'Add Password' to store your first password."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Password Credential Editor / Details Pane */}
        <div className="lg:col-span-7 glass-panel rounded-2xl border border-slate-800/80 flex flex-col overflow-hidden">
          
          {/* Action Header */}
          <div className="p-4 border-b border-slate-800/80 bg-slate-950/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{isCreatingNew ? "New Credential" : "Decrypted Credential"}</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              {selectedId && !isCreatingNew && (
                <button
                  type="button"
                  onClick={() => handleDelete(selectedId)}
                  disabled={deletingSecretNote}
                  className="p-2 bg-slate-950 border border-slate-800 hover:bg-rose-950/20 hover:border-rose-900/30 text-slate-400 hover:text-rose-400 rounded-xl transition-all disabled:opacity-60"
                  title="Delete Credential"
                >
                  {deletingSecretNote ? (
                    <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleSave}
                disabled={savingSecretNote || !title.trim()}
                className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider shadow-md active:scale-[0.98] ${
                  savingSecretNote || !title.trim()
                    ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50"
                    : "bg-emerald-500 hover:bg-emerald-400 text-[#05060f] shadow-emerald-500/15"
                }`}
              >
                {savingSecretNote ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Encrypting & Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save Securely</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Form Content */}
          <div className="flex-1 p-5 overflow-y-auto space-y-5 custom-scrollbar bg-[#090b16]/20">
            
            {/* Service / Title & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <KeyRound className="h-3 w-3 text-emerald-400" />
                  <span>Service or Account Name</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setIsFormDirty(true);
                  }}
                  placeholder="e.g., GitHub, AWS, Google, Banking"
                  className="w-full glass-input py-2.5 px-3.5 border-slate-800 text-xs font-bold focus:border-emerald-500/40 text-slate-100 bg-slate-950/60 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="h-3 w-3 text-emerald-400" />
                  <span>Category</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setIsFormDirty(true);
                  }}
                  className="w-full glass-input py-2.5 px-3.5 border-slate-800 text-xs font-bold focus:border-emerald-500/40 text-slate-100 bg-slate-950/60 rounded-xl"
                >
                  {CATEGORIES.filter((c) => c !== "All").map((c) => (
                    <option key={c} value={c} className="bg-slate-950 text-slate-200">
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Username / Email */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <User className="h-3 w-3 text-emerald-400" />
                  <span>Username or Email</span>
                </span>
                {username && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(username, "form-user")}
                    className="text-slate-400 hover:text-emerald-400 flex items-center gap-1 text-[10px] font-bold lowercase transition-colors"
                  >
                    {copiedField === "form-user" ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedField === "form-user" ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setIsFormDirty(true);
                }}
                placeholder="user@example.com or username"
                className="w-full glass-input py-2.5 px-3.5 border-slate-800 text-xs font-mono focus:border-emerald-500/40 text-slate-200 bg-slate-950/60 rounded-xl"
              />
            </div>

            {/* Password with Generator & Strength Meter */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-emerald-400" />
                  <span>Password</span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!showGenerator) {
                        const initPass = generatePassword(genLength, genUpper, genLower, genNumbers, genSymbols);
                        setGeneratedSample(initPass);
                      }
                      setShowGenerator(!showGenerator);
                    }}
                    className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider transition-colors"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{showGenerator ? "Hide Generator" : "Generate"}</span>
                  </button>
                  {credPassword && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(credPassword, "form-pass")}
                      className="text-slate-400 hover:text-emerald-400 flex items-center gap-1 text-[10px] font-bold lowercase transition-colors"
                    >
                      {copiedField === "form-pass" ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedField === "form-pass" ? "Copied" : "Copy"}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <input
                  type={revealPassword ? "text" : "password"}
                  value={credPassword}
                  onChange={(e) => {
                    setCredPassword(e.target.value);
                    setIsFormDirty(true);
                  }}
                  placeholder="Enter password..."
                  className="w-full glass-input py-2.5 pl-3.5 pr-20 border-slate-800 text-xs font-mono tracking-wider focus:border-emerald-500/40 text-slate-100 bg-slate-950/60 rounded-xl"
                />
                <div className="absolute right-2 top-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRevealPassword(!revealPassword)}
                    className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-900 rounded-lg transition-colors"
                    title={revealPassword ? "Mask password" : "Show password"}
                  >
                    {revealPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {/* Password Strength Indicator */}
              {credPassword && (
                <div className="space-y-1 animate-fade-in">
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-slate-500">Strength:</span>
                    <span className={strength.score >= 3 ? "text-emerald-400" : strength.score === 2 ? "text-amber-400" : "text-rose-400"}>
                      {strength.label}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden flex gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-full flex-1 rounded-full transition-all duration-300 ${
                          step <= strength.score ? strength.color : "bg-slate-800"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Password Generator Card */}
              {showGenerator && (
                <div className="p-4 bg-slate-950/90 border border-emerald-500/30 rounded-2xl space-y-3 mt-3 shadow-xl animate-fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-emerald-400" />
                      <span>Password Generator</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="p-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-300 hover:text-emerald-400 transition-colors"
                      title="Regenerate"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Generated Password Preview */}
                  <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl flex items-center justify-between font-mono text-xs text-emerald-400 select-all break-all">
                    <span>{generatedSample}</span>
                    <button
                      type="button"
                      onClick={applyGeneratedPassword}
                      className="ml-2 px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-lg text-[10px] uppercase tracking-wider whitespace-nowrap"
                    >
                      Use Password
                    </button>
                  </div>

                  {/* Generator Options */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                      <span>Length: {genLength}</span>
                      <input
                        type="range"
                        min={8}
                        max={32}
                        value={genLength}
                        onChange={(e) => {
                          const len = parseInt(e.target.value);
                          setGenLength(len);
                          setGeneratedSample(generatePassword(len, genUpper, genLower, genNumbers, genSymbols));
                        }}
                        className="w-36 accent-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 font-medium">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={genUpper}
                          onChange={(e) => {
                            setGenUpper(e.target.checked);
                            setGeneratedSample(generatePassword(genLength, e.target.checked, genLower, genNumbers, genSymbols));
                          }}
                          className="rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0"
                        />
                        <span>A-Z (Uppercase)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={genLower}
                          onChange={(e) => {
                            setGenLower(e.target.checked);
                            setGeneratedSample(generatePassword(genLength, genUpper, e.target.checked, genNumbers, genSymbols));
                          }}
                          className="rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0"
                        />
                        <span>a-z (Lowercase)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={genNumbers}
                          onChange={(e) => {
                            setGenNumbers(e.target.checked);
                            setGeneratedSample(generatePassword(genLength, genUpper, genLower, e.target.checked, genSymbols));
                          }}
                          className="rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0"
                        />
                        <span>0-9 (Numbers)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={genSymbols}
                          onChange={(e) => {
                            setGenSymbols(e.target.checked);
                            setGeneratedSample(generatePassword(genLength, genUpper, genLower, genNumbers, e.target.checked));
                          }}
                          className="rounded border-slate-800 bg-slate-950 text-emerald-500 focus:ring-0"
                        />
                        <span>!@#$ (Symbols)</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Website URL */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Globe className="h-3 w-3 text-emerald-400" />
                  <span>Website URL</span>
                </span>
                {url && (
                  <a
                    href={url.startsWith("http") ? url : `https://${url}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 hover:text-emerald-400 flex items-center gap-1 text-[10px] font-bold transition-colors"
                  >
                    <span>Launch</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setIsFormDirty(true);
                }}
                placeholder="https://example.com/login"
                className="w-full glass-input py-2.5 px-3.5 border-slate-800 text-xs font-mono focus:border-emerald-500/40 text-slate-200 bg-slate-950/60 rounded-xl"
              />
            </div>

            {/* Additional Notes & Security Details */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="h-3 w-3 text-emerald-400" />
                <span>Encrypted Notes & Security Questions</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setIsFormDirty(true);
                }}
                rows={4}
                placeholder="PIN numbers, recovery keys, 2FA backup codes, security questions..."
                className="w-full glass-input py-2.5 px-3.5 border-slate-800 text-xs font-mono focus:border-emerald-500/40 text-slate-200 bg-slate-950/60 rounded-xl resize-none custom-scrollbar"
              />
            </div>
          </div>

          {/* Bottom Security Footer */}
          <div className="p-3 bg-slate-950/70 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              <span>AES-256-GCM Client Encrypted (Web Crypto API) + Server Decoupled</span>
            </span>
            {selectedCred && (
              <span>Created {new Date(selectedCred.createdAt).toLocaleDateString()}</span>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
