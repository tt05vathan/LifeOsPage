"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { goalsApi, Goal } from "../../services/api";
import { 
  Target, 
  Trash2, 
  Plus, 
  Edit3, 
  CheckCircle, 
  AlertTriangle, 
  ChevronRight, 
  TrendingUp, 
  ArrowLeft, 
  Loader2 
} from "lucide-react";
import { toast, confirmAction, getErrorMessage, PageLoading, ErrorState } from "../../components/ui/feedback";

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateValue, setUpdateValue] = useState("");

  const [creatingGoal, setCreatingGoal] = useState(false);
  const [updatingGoal, setUpdatingGoal] = useState(false);
  const [pendingGoalIds, setPendingGoalIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadGoals();
  }, []);

  async function loadGoals() {
    setLoading(true);
    setError("");
    try {
      const data = await goalsApi.list();
      setGoals(data || []);
    } catch (err) {
      console.error("Failed to load goals", err);
      setError(getErrorMessage(err, "Failed to load goals."));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setCreatingGoal(true);
    try {
      const created = await goalsApi.create({
        title,
        target_value: targetValue ? parseFloat(targetValue) : undefined,
        current_value: currentValue ? parseFloat(currentValue) : 0,
      });
      setGoals((prev) => [...prev, created]);
      setTitle("");
      setTargetValue("");
      setCurrentValue("");
      setShowAddForm(false);
      toast.success("Goal created successfully!");
    } catch (err) {
      console.error("Failed to create goal", err);
      toast.error(getErrorMessage(err, "Failed to create goal"));
    } finally {
      setCreatingGoal(false);
    }
  }

  async function handleUpdateProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGoal || !updateValue.trim()) return;

    setUpdatingGoal(true);
    try {
      const updated = await goalsApi.update(selectedGoal.id, {
        current_value: parseFloat(updateValue),
      });
      setGoals((prev) => prev.map((g) => (g.id === selectedGoal.id ? updated : g)));
      setShowUpdateModal(false);
      setSelectedGoal(null);
      setUpdateValue("");
      toast.success("Goal progress updated!");
    } catch (err) {
      console.error("Failed to update goal progress", err);
      toast.error(getErrorMessage(err, "Failed to update goal progress"));
    } finally {
      setUpdatingGoal(false);
    }
  }

  async function handleDeleteGoal(id: string) {
    const confirmed = await confirmAction("Are you sure you want to delete this goal?");
    if (!confirmed) return;
    if (pendingGoalIds.has(id)) return;

    setPendingGoalIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    try {
      await goalsApi.delete(id);
      setGoals((prev) => prev.filter((g) => g.id !== id));
      toast.success("Goal deleted successfully");
    } catch (err) {
      console.error("Failed to delete goal", err);
      toast.error(getErrorMessage(err, "Failed to delete goal"));
    } finally {
      setPendingGoalIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  function getPercentage(goal: Goal) {
    if (!goal.target_value || goal.target_value <= 0) return 0;
    const pct = (goal.current_value / goal.target_value) * 100;
    return Math.min(Math.round(pct), 100);
  }

  if (loading) {
    return <PageLoading message="Loading target goals…" />;
  }

  if (error && goals.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadGoals} />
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
              Target Goals
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Track financial, health, career, and personal milestones.</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] w-fit"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Add Goal</span>
        </button>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {goals.map((goal) => {
          const pct = getPercentage(goal);
          const completed = pct >= 100;
          return (
            <div 
              key={goal.id} 
              className={`glass-card p-6 rounded-2xl flex flex-col justify-between transition-all border ${
                completed ? "border-emerald-500/30 hover:border-emerald-500/50" : "border-slate-800/80 hover:border-slate-700/50"
              }`}
            >
              <div>
                <div className="flex justify-between items-start">
                  <h3 className="font-bold text-slate-200 text-sm md:text-base tracking-wide">{goal.title}</h3>
                  <button
                    onClick={() => handleDeleteGoal(goal.id)}
                    disabled={pendingGoalIds.has(goal.id)}
                    className="text-slate-500 hover:text-rose-400 transition-colors p-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {pendingGoalIds.has(goal.id) ? (
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Progress Stats */}
                <div className="flex justify-between items-baseline mt-5">
                  <div className="flex items-baseline gap-1 text-slate-100">
                    <span className="text-3xl font-extrabold tracking-tight">{goal.current_value.toLocaleString()}</span>
                    {goal.target_value && (
                      <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">/ {goal.target_value.toLocaleString()}</span>
                    )}
                  </div>
                  <span className={`text-sm font-extrabold ${completed ? "text-emerald-400" : "text-slate-400"}`}>{pct}%</span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-950/60 h-2.5 rounded-full mt-3.5 overflow-hidden border border-slate-800/40">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      completed ? "bg-emerald-400" : "bg-gradient-to-r from-emerald-500 to-cyan-500"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-6 flex justify-between items-center border-t border-slate-800/40 pt-4">
                <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                  <Target className="h-4 w-4 text-slate-500" />
                  {completed ? (
                    <span className="text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle className="h-3.5 w-3.5 fill-emerald-500/10" /> Completed
                    </span>
                  ) : (
                    <span className="font-bold uppercase tracking-wider">In Progress</span>
                  )}
                </div>
                
                <button
                  onClick={() => {
                    setSelectedGoal(goal);
                    setUpdateValue(goal.current_value.toString());
                    setShowUpdateModal(true);
                  }}
                  className="px-3.5 py-2 bg-slate-950 border border-slate-800/80 hover:border-slate-700/60 text-slate-300 font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 active:scale-[0.98]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Update</span>
                </button>
              </div>
            </div>
          );
        })}

        {goals.length === 0 && (
          <div className="col-span-full bg-slate-950/20 border border-slate-800/80 p-16 text-center text-slate-500 rounded-2xl flex flex-col items-center justify-center space-y-3 shadow-inner">
            <Target className="h-10 w-10 text-slate-600" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider">Target Registry Empty</p>
              <p className="text-[11px] text-slate-500 max-w-sm">No target goals configured. Start building milestones above!</p>
            </div>
          </div>
        )}
      </div>

      {/* Add Goal Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2">
              <Target className="h-5 w-5 text-emerald-400" />
              <span className="text-sm font-bold uppercase tracking-wider">Create New Target</span>
            </h2>
            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Goal Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Savings Fund, Career Certification"
                  className="w-full glass-input text-xs"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Target Target Value</label>
                  <input
                    type="number"
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="e.g. 10000"
                    className="w-full glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Current Starting Value</label>
                  <input
                    type="number"
                    value={currentValue}
                    onChange={(e) => setCurrentValue(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full glass-input text-xs"
                  />
                </div>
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
                  disabled={creatingGoal}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  {creatingGoal ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating...
                    </span>
                  ) : (
                    "Create Goal"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Progress Modal */}
      {showUpdateModal && selectedGoal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-sm bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <Edit3 className="h-4.5 w-4.5 text-emerald-400" />
              <span>Update Progress Value</span>
            </h2>
            <form onSubmit={handleUpdateProgress} className="space-y-4">
              <div>
                <p className="text-[11px] text-slate-400 mb-3 uppercase tracking-wider font-bold">Goal: <span className="text-slate-200">{selectedGoal.title}</span></p>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">New Metric Value</label>
                <input
                  type="number"
                  value={updateValue}
                  onChange={(e) => setUpdateValue(e.target.value)}
                  placeholder="e.g. 1500"
                  className="w-full glass-input text-xs"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowUpdateModal(false);
                    setSelectedGoal(null);
                  }}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingGoal}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  {updatingGoal ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </span>
                  ) : (
                    "Save Progress"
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
