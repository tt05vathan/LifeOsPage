"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { journalApi, JournalEntry } from "../../services/api";
import { 
  BookMarked, 
  Trash2, 
  Plus, 
  Smile, 
  Calendar, 
  Frown, 
  Activity, 
  Heart, 
  BookOpen, 
  ArrowLeft, 
  Loader2 
} from "lucide-react";
import { 
  PageLoading, 
  ErrorState, 
  toast, 
  getErrorMessage, 
  confirmAction 
} from "../../components/ui/feedback";

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [mood, setMood] = useState("Productive");
  const [showAddForm, setShowAddForm] = useState(false);

  const [creatingEntry, setCreatingEntry] = useState(false);
  const [pendingEntryIds, setPendingEntryIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadEntries();
  }, []);

  async function loadEntries() {
    setLoading(true);
    setError(null);
    try {
      const data = await journalApi.list();
      setEntries(data);
    } catch (err) {
      console.error("Failed to load journal entries", err);
      const msg = getErrorMessage(err, "Failed to load journal entries");
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;

    setCreatingEntry(true);
    try {
      const created = await journalApi.create({
        title: title.trim() || "Daily Reflection",
        content: content.trim(),
        mood
      });
      setEntries((prev) => [created, ...prev]);
      setTitle("");
      setContent("");
      setMood("Productive");
      setShowAddForm(false);
      toast.success("Journal entry recorded");
    } catch (err) {
      console.error("Failed to create entry", err);
      toast.error(getErrorMessage(err, "Failed to save journal entry"));
    } finally {
      setCreatingEntry(false);
    }
  }

  async function handleDeleteEntry(entry: JournalEntry) {
    if (pendingEntryIds.has(entry.id)) return;

    const ok = await confirmAction({
      title: "Delete Journal Entry",
      message: `Are you sure you want to delete "${entry.title || "this reflection"}"? This action cannot be undone.`,
      confirmLabel: "Delete Entry",
      variant: "danger",
    });
    if (!ok) return;

    setPendingEntryIds((prev) => {
      const next = new Set(prev);
      next.add(entry.id);
      return next;
    });

    try {
      await journalApi.delete(entry.id);
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
      toast.success("Journal entry deleted");
    } catch (err) {
      console.error("Failed to delete entry", err);
      toast.error(getErrorMessage(err, "Failed to delete entry"));
    } finally {
      setPendingEntryIds((prev) => {
        const next = new Set(prev);
        next.delete(entry.id);
        return next;
      });
    }
  }

  const getMoodIcon = (m?: string) => {
    switch (m) {
      case "Happy": return <Smile className="h-4 w-4 text-emerald-400" />;
      case "Productive": return <Activity className="h-4 w-4 text-cyan-400" />;
      case "Grateful": return <Heart className="h-4 w-4 text-pink-400" />;
      case "Tired": case "Sad": return <Frown className="h-4 w-4 text-rose-450" />;
      default: return <Smile className="h-4 w-4 text-slate-400" />;
    }
  };

  const getMoodColor = (m?: string) => {
    switch (m) {
      case "Happy": return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "Productive": return "text-cyan-400 bg-cyan-500/10 border-cyan-500/20";
      case "Grateful": return "text-pink-400 bg-pink-500/10 border-pink-500/20";
      case "Tired": case "Sad": return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      default: return "text-slate-400 bg-slate-800/10 border-slate-700/25";
    }
  };

  if (loading) {
    return <PageLoading message="Loading reflection journal..." />;
  }

  if (error) {
    return (
      <ErrorState 
        title="Could not load journal" 
        message={error} 
        onRetry={loadEntries} 
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/dashboard"
            className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-emerald-500/30 text-slate-400 hover:text-emerald-455 rounded-xl transition-all shadow-inner shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              Reflection Journal
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Record and browse daily thoughts, moods, and productivity metrics.</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] w-fit cursor-pointer"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>New Entry</span>
        </button>
      </div>

      {/* Explanation Banner */}
      <div className="relative overflow-hidden bg-slate-900/40 border border-slate-800/60 p-4.5 rounded-2xl w-full">
        <p className="text-slate-300 text-xs leading-relaxed">
          <strong className="text-emerald-400 block mb-1">What is a Reflection Journal?</strong>
          A reflection journal is your personal logging system. Use it to record daily achievements, thoughts, mood shifts, and key lessons. Practicing daily reflection enhances mental clarity, highlights productivity patterns, and serves as an interactive memory bank of your journey.
        </p>
      </div>

      {/* Diary Entries Timeline */}
      <div className="space-y-6 w-full">
        {entries.map((entry) => (
          <div key={entry.id} className="relative pl-8 sm:pl-10 before:absolute before:left-[11px] before:top-2.5 before:bottom-0 before:w-[1.5px] before:bg-slate-800 last:before:hidden">
            
            {/* Timeline node */}
            <div className="absolute left-0 top-1.5 bg-[#05060f] border border-slate-800 h-6 w-6 rounded-full flex items-center justify-center shadow-inner">
              <div className="h-2 w-2 bg-emerald-400 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
            </div>

            {/* Entry Card */}
            <div className="glass-card p-5 md:p-6 rounded-2xl border border-slate-800/80 hover:border-slate-700/50 shadow-2xl transition-all">
              <div className="flex justify-between items-start flex-wrap gap-2.5">
                <div className="space-y-1">
                  <h3 className="font-bold text-slate-200 text-sm md:text-base tracking-wide">{entry.title}</h3>
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" />
                    <span>{new Date(entry.created_at).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {entry.mood && (
                    <span className={`px-2.5 py-1 border rounded-md text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 ${getMoodColor(entry.mood)}`}>
                      {getMoodIcon(entry.mood)}
                      <span>{entry.mood}</span>
                    </span>
                  )}
                  <button
                    onClick={() => handleDeleteEntry(entry)}
                    disabled={pendingEntryIds.has(entry.id)}
                    className="p-1.5 border border-transparent hover:border-slate-800 text-slate-600 hover:text-rose-455 hover:bg-rose-950/10 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                    title="Delete Entry"
                  >
                    {pendingEntryIds.has(entry.id) ? (
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <p className="text-slate-300 text-xs md:text-sm mt-4 whitespace-pre-wrap leading-relaxed">
                {entry.content}
              </p>
            </div>

          </div>
        ))}

        {entries.length === 0 && (
          <div className="bg-slate-950/20 border border-slate-800/80 p-16 text-center text-slate-500 rounded-2xl flex flex-col items-center justify-center space-y-3 shadow-inner">
            <BookOpen className="h-10 w-10 text-slate-655" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider">Journal Registry Empty</p>
              <p className="text-[11px] text-slate-550 max-w-sm">No reflection logs configured. Write your first reflection above!</p>
            </div>
            <button
              onClick={() => setShowAddForm(true)}
              className="mt-2 px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              + Create First Reflection
            </button>
          </div>
        )}
      </div>

      {/* Add Entry Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-lg bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <BookMarked className="h-4.5 w-4.5 text-emerald-400" />
              <span>Write Daily Reflection</span>
            </h2>
            <form onSubmit={handleCreateEntry} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Grateful and Productive Wednesday"
                    className="w-full glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Mood</label>
                  <select
                    value={mood}
                    onChange={(e) => setMood(e.target.value)}
                    className="w-full glass-input text-xs bg-[#05060f]/90 text-slate-350 font-semibold focus:outline-none"
                  >
                    <option value="Productive">Productive</option>
                    <option value="Happy">Happy</option>
                    <option value="Grateful">Grateful</option>
                    <option value="Tired">Tired</option>
                    <option value="Sad">Sad</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Content</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="How was your day? What did you learn?"
                  className="w-full glass-input text-xs h-44 resize-none"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingEntry}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {creatingEntry ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </span>
                  ) : (
                    "Save Entry"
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
