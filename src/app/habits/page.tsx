"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { habitsApi, Habit } from "../../services/api";
import { 
  Flame, 
  CheckCircle2, 
  Plus, 
  Trash2, 
  Calendar, 
  Zap, 
  Sparkles, 
  ArrowLeft, 
  Loader2 
} from "lucide-react";
import { toast, confirmAction, getErrorMessage, PageLoading, ErrorState } from "../../components/ui/feedback";

export default function HabitsPage() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [creatingHabit, setCreatingHabit] = useState(false);
  const [pendingHabitIds, setPendingHabitIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadHabits();
  }, []);

  async function loadHabits() {
    setLoading(true);
    setError("");
    try {
      const data = await habitsApi.list();
      setHabits(data || []);
    } catch (err) {
      console.error("Failed to load habits", err);
      setError(getErrorMessage(err, "Failed to load habits."));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setCreatingHabit(true);
    try {
      const created = await habitsApi.create({ name });
      setHabits((prev) => [...prev, created]);
      setName("");
      setShowAddForm(false);
      toast.success("Habit created successfully!");
    } catch (err) {
      console.error("Failed to create habit", err);
      toast.error(getErrorMessage(err, "Failed to create habit"));
    } finally {
      setCreatingHabit(false);
    }
  }

  async function handleCheck(habit: Habit, isChecked: boolean) {
    if (pendingHabitIds.has(habit.id)) return;
    setPendingHabitIds((prev) => {
      const next = new Set(prev);
      next.add(habit.id);
      return next;
    });

    try {
      let updated: Habit;
      if (isChecked) {
        updated = await habitsApi.check(habit.id);
        toast.success(`Completed! Streak: ${updated.streak} day${updated.streak === 1 ? "" : "s"} 🔥`);
      } else {
        updated = await habitsApi.uncheck(habit.id);
        toast.info("Habit check-in removed");
      }
      setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated : h)));
    } catch (err) {
      console.error("Failed to update check-in", err);
      toast.error(getErrorMessage(err, "Failed to update check-in"));
    } finally {
      setPendingHabitIds((prev) => {
        const next = new Set(prev);
        next.delete(habit.id);
        return next;
      });
    }
  }

  async function handleDeleteHabit(id: string) {
    const confirmed = await confirmAction("Are you sure you want to delete this habit?");
    if (!confirmed) return;
    if (pendingHabitIds.has(id)) return;

    setPendingHabitIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    try {
      await habitsApi.delete(id);
      setHabits((prev) => prev.filter((h) => h.id !== id));
      toast.success("Habit deleted successfully");
    } catch (err) {
      console.error("Failed to delete habit", err);
      toast.error(getErrorMessage(err, "Failed to delete habit"));
    } finally {
      setPendingHabitIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  const isCompletedToday = (habit: Habit) => {
    const todayStr = new Date().toISOString().split("T")[0];
    return habit.logs?.some((log) => log.completed_date === todayStr) || false;
  };

  // Generate date array for the last 30 days (reversed, so older dates first)
  const getPast30Days = () => {
    const dates = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split("T")[0]);
    }
    return dates;
  };

  const past30Days = getPast30Days();

  if (loading) {
    return <PageLoading message="Loading habits & streaks…" />;
  }

  if (error && habits.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadHabits} />
      </div>
    );
  }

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
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              Habit Tracker
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Maintain streaks, build discipline, and log completions daily.</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] w-fit"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Habits Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {habits.map((habit) => {
          const doneToday = isCompletedToday(habit);
          return (
            <div 
              key={habit.id} 
              className={`glass-card p-6 rounded-2xl flex flex-col justify-between transition-all border ${
                doneToday ? "border-emerald-500/30 hover:border-emerald-500/50" : "border-slate-800/80 hover:border-slate-700/50"
              }`}
            >
              <div>
                <div className="flex justify-between items-start gap-4">
                  <h3 className="font-bold text-slate-200 text-sm md:text-base tracking-wide truncate max-w-[80%]">{habit.name}</h3>
                  <button
                    onClick={() => handleDeleteHabit(habit.id)}
                    disabled={pendingHabitIds.has(habit.id)}
                    className="text-slate-500 hover:text-rose-400 transition-colors p-1 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {pendingHabitIds.has(habit.id) ? (
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
                
                {/* Streak Metric */}
                <div className="flex items-center gap-3 mt-4 text-orange-400">
                  <div className="bg-orange-500/10 p-2.5 rounded-xl border border-orange-500/20 shadow-inner">
                    <Flame className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="text-2xl font-extrabold text-slate-100 tracking-tight">{habit.streak}</span>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider ml-1.5">day streak</span>
                  </div>
                </div>

                {/* 30-Day Contribution Grid */}
                <div className="mt-5 space-y-2">
                  <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Consistency Matrix (30d)</span>
                  <div className="flex flex-wrap gap-1 bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/60 w-fit">
                    {past30Days.map((dateStr) => {
                      const completed = habit.logs?.some((log) => log.completed_date === dateStr);
                      return (
                        <div
                          key={dateStr}
                          className={`h-2.5 w-2.5 rounded-sm transition-all duration-300 ${
                            completed 
                              ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" 
                              : "bg-slate-900 border border-slate-800"
                          }`}
                          title={`Date: ${dateStr} - ${completed ? "Completed" : "Incomplete"}`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-6 flex justify-between items-center border-t border-slate-800/40 pt-4">
                <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Logged: {habit.logs?.length || 0} times</span>
                </span>
                
                <button
                  onClick={() => handleCheck(habit, !doneToday)}
                  disabled={pendingHabitIds.has(habit.id)}
                  className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-[0.98] ${
                    pendingHabitIds.has(habit.id) ? "disabled:opacity-60 disabled:cursor-not-allowed" : ""
                  } ${
                    doneToday
                      ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-inner"
                      : "bg-emerald-500 hover:bg-emerald-400 text-[#05060f] shadow-lg shadow-emerald-500/10"
                  }`}
                >
                  {pendingHabitIds.has(habit.id) ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>{pendingHabitIds.has(habit.id) ? "Updating..." : doneToday ? "Completed" : "Check-in"}</span>
                </button>
              </div>
            </div>
          );
        })}

        {habits.length === 0 && (
          <div className="col-span-full bg-slate-950/20 border border-slate-800/80 p-16 text-center text-slate-500 rounded-2xl flex flex-col items-center justify-center space-y-3 shadow-inner">
            <Zap className="h-10 w-10 text-slate-600" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider">No Habits Logged</p>
              <p className="text-[11px] text-slate-500 max-w-sm">No active habits. Create a habit to start building streaks!</p>
            </div>
          </div>
        )}
      </div>

      {/* Add Habit Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2">
              <Zap className="h-5 w-5 text-emerald-400" />
              <span className="text-sm font-bold uppercase tracking-wider">Create New Habit</span>
            </h2>
            <form onSubmit={handleCreateHabit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Habit Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Code for 1 Hour, Exercise, Drink Water"
                  className="w-full glass-input text-xs"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingHabit}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  {creatingHabit ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating...
                    </span>
                  ) : (
                    "Create Habit"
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
