"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { secretNotesApi, SecretNote, authApi } from "../../services/api";
import { useAuthStore } from "../../stores/auth";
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
  FolderOpen,
  ArrowLeft,
  Loader2
} from "lucide-react";

export default function SecretNotesPage() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [unlocking, setUnlocking] = useState(false);
  const [savingSecretNote, setSavingSecretNote] = useState(false);
  const [deletingSecretNote, setDeletingSecretNote] = useState(false);
  
  const [notes, setNotes] = useState<SecretNote[]>([]);
  const [selectedNote, setSelectedNote] = useState<SecretNote | null>(null);
  
  // Editor
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [revealedNoteIds, setRevealedNoteIds] = useState<Record<string, boolean>>({});
  
  // Copy to clipboard helpers
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Authenticate access to secret vault
  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPasswordError("");

    const token = useAuthStore.getState().token;
    
    if (!token) {
      setPasswordError("Session expired. Please log in again.");
      return;
    }

    setUnlocking(true);
    try {
      await authApi.verifyVault(password);
      setIsUnlocked(true);
      loadSecretNotes();
    } catch (err: any) {
      if (err.response) {
        const status = err.response.status;
        const detail = err.response.data?.detail;
        if (status === 401) {
          setPasswordError(detail || "Incorrect master passcode. Access denied.");
        } else if (status === 500) {
          setPasswordError(detail || "Internal Server Error. The server encountered an issue.");
        } else {
          setPasswordError(detail || `Server error (${status}). Please try again.`);
        }
      } else if (err.request) {
        setPasswordError("Network error. Could not connect to the backend server. Please verify the backend is running.");
      } else {
        setPasswordError(err.message || "An unexpected error occurred. Please try again.");
      }
      setPassword(""); // Clear password field on error
    } finally {
      setUnlocking(false);
    }
  };

  const handleKeypadPress = (num: string) => {
    setPassword((prev) => prev + num);
  };

  const handleKeypadDelete = () => {
    setPassword((prev) => prev.slice(0, -1));
  };

  const handleKeypadClear = () => {
    setPassword("");
  };

  async function loadSecretNotes() {
    try {
      const data = await secretNotesApi.list();
      setNotes(data);
      if (data.length > 0) {
        selectNote(data[0]);
      }
    } catch (err) {
      console.error("Failed to load secret notes", err);
    }
  }

  function selectNote(note: SecretNote) {
    setSelectedNote(note);
    setTitle(note.title || "");
    setContent(note.content || "");
    setIsEditing(false);
  }

  async function handleSave() {
    if (!title.trim() || !content.trim()) return;
    if (savingSecretNote) return;

    setSavingSecretNote(true);
    try {
      if (selectedNote?.id) {
        const updated = await secretNotesApi.update(selectedNote.id, { title, content });
        setNotes((prev) => prev.map((n) => (n.id === selectedNote.id ? updated : n)));
        setSelectedNote(updated);
      } else {
        const created = await secretNotesApi.create({ title, content });
        setNotes((prev) => [created, ...prev]);
        setSelectedNote(created);
      }
      setIsEditing(false);
    } catch (err) {
      console.error("Failed to save secret note", err);
    } finally {
      setSavingSecretNote(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this secret note?")) return;
    if (deletingSecretNote) return;

    setDeletingSecretNote(true);
    try {
      await secretNotesApi.delete(id);
      setNotes((prev) => {
        const remaining = prev.filter((n) => n.id !== id);
        if (remaining.length > 0) {
          selectNote(remaining[0]);
        } else {
          setSelectedNote(null);
          setTitle("");
          setContent("");
        }
        return remaining;
      });
    } catch (err) {
      console.error("Failed to delete note", err);
    } finally {
      setDeletingSecretNote(false);
    }
  }

  const handleCreateNew = () => {
    setSelectedNote(null);
    setTitle("New Secret Reference");
    setContent("");
    setIsEditing(true);
  };

  const toggleRevealNote = (id: string) => {
    setRevealedNoteIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Lock Screen with Premium Virtual Numeric Keypad
  if (!isUnlocked) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] animate-fade-in-up">
        <div className="w-full max-w-md bg-[#0d0e1c]/60 border border-slate-800/80 p-8 rounded-3xl shadow-2xl backdrop-blur-xl flex flex-col items-center">
          
          <div className="flex flex-col items-center mb-6 text-center">
            <div className="relative group">
              <div className="absolute inset-0 rounded-full bg-rose-500/10 blur-md opacity-50 group-hover:opacity-75 transition-all duration-300"></div>
              <div className="relative bg-slate-950 p-4 rounded-2xl border border-rose-500/30 flex items-center justify-center mb-3">
                <Lock className="h-6 w-6 text-rose-400" />
              </div>
            </div>
            <h2 className="text-base font-bold uppercase tracking-wider text-slate-200">Vault Session Locked</h2>
            <p className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mt-1.5 max-w-xs leading-relaxed">
              Decryption keys are encrypted. Enter the Master Vault Passcode to unlock.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="w-full space-y-5">
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="ENTER VAULT PASSCODE"
                className="w-full glass-input pr-10 text-center tracking-widest text-sm focus:border-rose-500/40 font-mono bg-slate-950/80 border-slate-800"
                required
              />
              <div className="absolute right-3.5 top-3 text-slate-500">
                <Key className="h-4.5 w-4.5" />
              </div>
            </div>

            {passwordError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-bold uppercase tracking-wider p-3.5 rounded-xl flex items-center gap-2 justify-center">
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
                  onClick={() => handleKeypadPress(num)}
                  className="h-11 w-11 rounded-full bg-slate-950 border border-slate-800 hover:border-rose-500/30 hover:bg-rose-950/5 active:scale-95 flex items-center justify-center text-xs font-bold text-slate-350 transition-all"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={handleKeypadClear}
                className="h-11 w-11 rounded-full bg-slate-950/50 border border-slate-900 hover:border-slate-800 flex items-center justify-center text-[9px] font-bold uppercase tracking-wider text-slate-500 transition-all"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleKeypadPress("0")}
                className="h-11 w-11 rounded-full bg-slate-950 border border-slate-800 hover:border-rose-500/30 hover:bg-rose-950/5 active:scale-95 flex items-center justify-center text-xs font-bold text-slate-350 transition-all"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleKeypadDelete}
                className="h-11 w-11 rounded-full bg-slate-950/50 border border-slate-900 hover:border-slate-800 flex items-center justify-center text-[9px] font-bold uppercase tracking-wider text-slate-500 transition-all"
              >
                Del
              </button>
            </div>

            <button
              type="submit"
              disabled={unlocking}
              className="w-full bg-rose-500 hover:bg-rose-400 text-[#05060f] font-bold py-3 px-4 rounded-xl text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/10 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {unlocking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Unlocking...</span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" />
                  <span>Unlock Vault</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Decrypted Content Workspace
  return (
    <div className="space-y-6 animate-fade-in-up">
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
              <span>Encrypted Secret Vault</span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Passcodes, personal bank details, and sensitive references.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setIsUnlocked(false)}
            className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-850 border border-rose-950/20 text-rose-400 font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
          >
            <Lock className="h-4 w-4" />
            <span>Lock Vault</span>
          </button>
          <button
            onClick={handleCreateNew}
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>Add Secret</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row h-auto lg:h-[calc(100vh-14rem)] gap-6">
        
        {/* Left list pane */}
        <div className="w-full lg:w-80 shrink-0 glass-panel rounded-2xl flex flex-col overflow-hidden border border-slate-800/80 max-h-[300px] lg:max-h-full">
          <div className="p-4 border-b border-slate-800/60 bg-slate-950/20">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Secrets Registry</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            {notes.map((note) => (
              <div
                key={note.id}
                onClick={() => selectNote(note)}
                className={`p-3.5 rounded-xl cursor-pointer transition-all border ${
                  selectedNote?.id === note.id
                    ? "bg-rose-500/5 border-rose-500/25 text-rose-400 shadow-inner"
                    : "hover:bg-slate-900/35 border-transparent text-slate-300"
                }`}
              >
                <h3 className="font-semibold text-xs truncate">{note.title}</h3>
                <span className="text-[9px] text-rose-400 font-extrabold uppercase tracking-wider block mt-2.5 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-md w-max">
                  AES-256 Active
                </span>
              </div>
            ))}
            {notes.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs font-semibold">
                No encrypted notes found.
              </div>
            )}
          </div>
        </div>

        {/* Right workspace details */}
        <div className="flex-1 glass-panel border border-slate-800/80 rounded-2xl flex flex-col overflow-hidden min-h-[400px] lg:min-h-0">
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-800/60 flex justify-between items-center bg-slate-950/20">
            <span className="text-[10px] text-rose-400 font-bold uppercase tracking-wider flex items-center gap-1.5 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20">
              <Unlock className="h-3.5 w-3.5" />
              <span>Decrypted View</span>
            </span>

            <div className="flex gap-2">
              {selectedNote && (
                <button
                  onClick={() => handleDelete(selectedNote.id)}
                  disabled={deletingSecretNote}
                  className="p-2 bg-slate-950 border border-slate-800/80 hover:bg-rose-950/20 hover:border-rose-900/30 text-slate-400 hover:text-rose-400 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  title="Delete Securely"
                >
                  {deletingSecretNote ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                onClick={handleSave}
                disabled={savingSecretNote || !title.trim() || !content.trim()}
                className={`px-4 py-2 font-bold rounded-xl transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider shadow-md active:scale-[0.98] ${
                  savingSecretNote || !title.trim() || !content.trim()
                    ? "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50 disabled:opacity-60 disabled:cursor-not-allowed"
                    : "bg-emerald-500 hover:bg-emerald-400 text-[#05060f] shadow-emerald-500/10"
                }`}
              >
                {savingSecretNote ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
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

          <div className="flex-1 flex flex-col overflow-hidden p-5 space-y-4 bg-[#090b16]/10">
            <div className="flex flex-col gap-1.5 shrink-0 animate-fade-in">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <span>Secret Note Title</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsEditing(true);
                }}
                placeholder="Enter secret title..."
                className="glass-input py-2.5 px-4 border-slate-800/80 text-xs font-bold focus:border-rose-500/40 text-slate-200 shrink-0 bg-slate-950/40 hover:border-slate-700/50"
              />
            </div>

            <div className="flex-1 relative border border-slate-800/80 rounded-xl bg-slate-950/40 shadow-inner flex flex-col">
              
              {/* Copy & Reveal buttons inside editor */}
              <div className="absolute right-4 top-4 flex gap-2 z-10">
                <button
                  type="button"
                  onClick={() => toggleRevealNote(selectedNote?.id || "temp")}
                  className="p-2 bg-slate-950 border border-slate-800/80 hover:border-rose-500/20 hover:text-rose-400 text-slate-400 rounded-xl transition-all"
                  title={revealedNoteIds[selectedNote?.id || "temp"] ? "Mask Text" : "Reveal Text"}
                >
                  {revealedNoteIds[selectedNote?.id || "temp"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard(content, selectedNote?.id || "temp")}
                  className="p-2 bg-slate-950 border border-slate-800/80 hover:border-rose-500/20 hover:text-rose-400 text-slate-400 rounded-xl transition-all"
                  title="Copy to Clipboard"
                >
                  {copiedId === (selectedNote?.id || "temp") ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>

              <textarea
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setIsEditing(true);
                }}
                placeholder="Write passwords, keys, or sensitive text here..."
                style={{
                  WebkitTextSecurity: revealedNoteIds[selectedNote?.id || "temp"] ? "none" : "disc",
                } as any}
                className="w-full h-full bg-transparent p-4 pr-24 text-slate-300 font-mono text-xs focus:outline-none resize-none overflow-y-auto leading-relaxed custom-scrollbar"
              />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
