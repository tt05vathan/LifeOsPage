"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { tasksApi, Task } from "../../services/api";
import { 
  CheckCircle2, 
  Circle, 
  Trash2, 
  Plus, 
  Calendar, 
  AlertCircle,
  Sparkles,
  ClipboardList,
  ArrowLeft,
  Loader2
} from "lucide-react";

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "completed" | "today">("pending");
  const [activeParticles, setActiveParticles] = useState<{ id: number; x: number; y: number; dx: string; dy: string; color: string; size: number }[]>([]);

  const [creatingTask, setCreatingTask] = useState(false);
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(new Set());
  
  // New task inputs
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    loadTasks();
  }, []);

  async function loadTasks() {
    try {
      const data = await tasksApi.list();
      setTasks(data);
    } catch (err) {
      console.error("Failed to load tasks", err);
    }
  }

  const playSuccessSound = () => {
    if (typeof window === "undefined") return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880.00, ctx.currentTime + 0.08); // A5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.error("Audio Context failed", e);
    }
  };

  const handleCompleteToggleClick = (e: React.MouseEvent, task: Task) => {
    if (pendingTaskIds.has(task.id)) return;
    if (!task.completed) {
      playSuccessSound();
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = rect.left + rect.width / 2;
      const clickY = rect.top + rect.height / 2;
      const colors = ["#10b981", "#06b6d4", "#f59e0b", "#ec4899", "#8b5cf6"];
      const newParticles = Array.from({ length: 20 }).map((_, idx) => {
        const angle = Math.random() * Math.PI * 2;
        const distance = 40 + Math.random() * 80;
        const dx = `${Math.cos(angle) * distance}px`;
        const dy = `${Math.sin(angle) * distance}px`;
        const size = 5 + Math.random() * 6;
        return {
          id: Math.random() + idx,
          x: clickX,
          y: clickY,
          dx,
          dy,
          color: colors[idx % colors.length],
          size,
        };
      });
      setActiveParticles((prev) => [...prev, ...newParticles]);
      setTimeout(() => {
        setActiveParticles((prev) => prev.filter(p => !newParticles.find(n => n.id === p.id)));
      }, 750);
    }
    handleToggleComplete(task);
  };

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setCreatingTask(true);
    try {
      const created = await tasksApi.create({
        title,
        description: description || undefined,
        due_date: dueDate || undefined,
        priority,
        status: "pending",
        completed: false
      });
      setTasks((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      setDueDate("");
      setPriority("Medium");
      setShowAddForm(false);
    } catch (err) {
      console.error("Failed to create task", err);
    } finally {
      setCreatingTask(false);
    }
  }

  async function handleToggleComplete(task: Task) {
    if (pendingTaskIds.has(task.id)) return;
    setPendingTaskIds((prev) => {
      const next = new Set(prev);
      next.add(task.id);
      return next;
    });

    const nextCompleted = !task.completed;
    
    // Optimistic Update
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id ? { ...t, completed: nextCompleted } : t
      )
    );

    try {
      let updated;
      if (task.completed) {
        updated = await tasksApi.uncomplete(task.id);
      } else {
        updated = await tasksApi.complete(task.id);
      }
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? updated : t))
      );
    } catch (err) {
      console.error("Failed to toggle task", err);
      // Rollback on error
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? task : t))
      );
    } finally {
      setPendingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  }

  async function handleDeleteTask(id: string) {
    if (!confirm("Are you sure you want to delete this task?")) return;
    if (pendingTaskIds.has(id)) return;
    setPendingTaskIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    try {
      await tasksApi.delete(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error("Failed to delete task", err);
    } finally {
      setPendingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  const getPriorityColor = (p?: string) => {
    switch (p) {
      case "High": return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      case "Medium": return "text-amber-400 bg-amber-500/10 border-amber-500/20";
      case "Low": return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      default: return "text-slate-400 bg-slate-800/10 border-slate-700/25";
    }
  };

  const isToday = (dateStr?: string) => {
    if (!dateStr) return false;
    const todayStr = new Date().toISOString().split("T")[0];
    return dateStr === todayStr;
  };

  const filteredTasks = tasks.filter((task) => {
    if (filter === "pending") return !task.completed;
    if (filter === "completed") return task.completed;
    if (filter === "today") {
      return !task.completed && task.due_date && isToday(task.due_date);
    }
    return true; // all
  });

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
              Task Management
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Organize and monitor your personal and career milestones.</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] w-fit"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>Add Task</span>
        </button>
      </div>

      {/* Tabs / Filters */}
      <div className="flex gap-1 bg-slate-950/40 p-1 border border-slate-800/60 rounded-2xl w-fit">
        {(["pending", "completed", "today", "all"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-xl transition-all ${
              filter === tab
                ? "bg-slate-900 border border-slate-800 text-emerald-400 shadow-md shadow-emerald-500/5"
                : "text-slate-450 hover:text-slate-200 border border-transparent"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tasks List container */}
      <div className="glass-panel border border-slate-800/80 rounded-2xl divide-y divide-slate-800/40 overflow-hidden shadow-2xl">
        {filteredTasks.map((task) => (
          <div key={task.id} className="p-4 flex items-start justify-between hover:bg-slate-900/15 transition-all">
            <div className="flex items-start gap-4">
              <button
                onClick={(e) => handleCompleteToggleClick(e, task)}
                disabled={pendingTaskIds.has(task.id)}
                className="mt-1 text-slate-500 hover:text-emerald-450 transition-all shrink-0 active:scale-95 disabled:opacity-60"
              >
                {pendingTaskIds.has(task.id) ? (
                  <Loader2 className="h-5.5 w-5.5 animate-spin text-emerald-400" />
                ) : task.completed ? (
                  <CheckCircle2 className="h-5.5 w-5.5 text-emerald-400 fill-emerald-500/5 animate-pop" />
                ) : (
                  <Circle className="h-5.5 w-5.5 hover:stroke-emerald-400" />
                )}
              </button>
              
              <div className="space-y-1">
                <h3 className={`font-semibold text-xs md:text-sm tracking-wide ${task.completed ? "line-through text-slate-550" : "text-slate-200"}`}>
                  {task.title}
                </h3>
                {task.description && (
                  <p className="text-[11px] text-slate-450 max-w-2xl leading-relaxed">{task.description}</p>
                )}
                
                {/* Meta details */}
                <div className="flex flex-wrap gap-2 pt-2 items-center text-[9px] uppercase font-bold tracking-wider">
                  {task.due_date && (
                    <span className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800/80 px-2.5 py-1 rounded-md text-slate-450">
                      <Calendar className="h-3 w-3" />
                      <span>{task.due_date}</span>
                    </span>
                  )}
                  {task.priority && (
                    <span className={`px-2.5 py-1 border rounded-md font-extrabold flex items-center gap-1 ${getPriorityColor(task.priority)}`}>
                      <span className={`h-1 w-1 rounded-full ${task.priority === "High" ? "bg-rose-450" : task.priority === "Medium" ? "bg-amber-450" : "bg-emerald-450"}`}></span>
                      <span>{task.priority}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={() => handleDeleteTask(task.id)}
              disabled={pendingTaskIds.has(task.id)}
              className="p-2 border border-transparent hover:border-slate-800 text-slate-600 hover:text-rose-400 hover:bg-rose-950/10 rounded-xl transition-all disabled:opacity-60"
            >
              {pendingTaskIds.has(task.id) ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          </div>
        ))}

        {filteredTasks.length === 0 && (
          <div className="p-16 flex flex-col items-center justify-center text-slate-500 text-center space-y-3">
            <ClipboardList className="h-10 w-10 text-slate-600" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider">All Clear</p>
              <p className="text-[11px] text-slate-550 max-w-sm">No tasks found in this view. Feel free to log a new one above!</p>
            </div>
          </div>
        )}
      </div>

      {/* Add Task Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <AlertCircle className="h-4.5 w-4.5 text-emerald-400" />
              <span>Create New Task</span>
            </h2>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task Name"
                  className="w-full glass-input text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Details..."
                  className="w-full glass-input text-xs h-20 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500/30"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-350 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500/30 font-semibold"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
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
                  disabled={creatingTask}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60"
                >
                  {creatingTask ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating...
                    </span>
                  ) : (
                    "Create Task"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Active Particles Celebration Overlay */}
      {activeParticles.map((p) => (
        <div
          key={p.id}
          className="animate-particle"
          style={{
            left: p.x,
            top: p.y,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            "--dx": p.dx,
            "--dy": p.dy,
          } as React.CSSProperties}
        />
      ))}

    </div>
  );
}
