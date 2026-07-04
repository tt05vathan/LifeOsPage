"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { dashboardApi, DashboardSummary, academyApi, AcademySummary } from "../../services/api";
import {
  CheckSquare,
  Calendar,
  Flame,
  Target,
  Terminal,
  BookMarked,
  ArrowRight,
  TrendingUp,
  Clock,
  Sparkles,
  GraduationCap
} from "lucide-react";

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [academySummary, setAcademySummary] = useState<AcademySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSummary() {
      try {
        const data = await dashboardApi.getSummary();
        setSummary(data);
        
        // Fetch academy data
        const academyData = await academyApi.getSummary();
        setAcademySummary(academyData);
      } catch (err) {
        setError("Failed to load dashboard metrics.");
      } finally {
        setLoading(false);
      }
    }
    loadSummary();
  }, []);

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

  if (error || !summary) {
    return (
      <div className="bg-rose-950/10 border border-rose-900/30 text-rose-450 p-4 rounded-xl text-sm font-semibold max-w-xl mx-auto flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
        <span>{error || "No summary data available."}</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900/80 via-[#0d0f28]/70 to-[#07091b]/80 border border-slate-800/80 p-6 md:p-8 rounded-3xl shadow-xl shadow-black/25">
        <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-emerald-500/5 blur-[50px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-indigo-500/5 blur-[50px] pointer-events-none"></div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 tracking-wider uppercase">
              <Sparkles className="h-4 w-4" />
              <span>Workspace Active</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-slate-200 to-slate-400 bg-clip-text text-transparent">
              Control Panel
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium">
              Synchronized tracking of your notes, targets, habits, and schedule today.
            </p>
          </div>
          
          <div className="flex items-center gap-2.5 bg-slate-950/50 border border-slate-800/80 px-4 py-2.5 rounded-2xl w-fit">
            <Clock className="h-4.5 w-4.5 text-slate-500" />
            <div className="text-[10px] md:text-xs">
              <span className="text-slate-500">Last Synced: </span>
              <span className="text-slate-300 font-bold">Just Now</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        
        {/* Pending Tasks Widget */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Tasks</span>
              <p className="text-4xl font-extrabold text-slate-100 tracking-tight">{summary.pending_tasks}</p>
            </div>
            <div className="bg-amber-500/10 p-3 rounded-xl border border-amber-500/20 shadow-inner">
              <CheckSquare className="h-5.5 w-5.5 text-amber-400" />
            </div>
          </div>
          <div className="mt-6 flex justify-between items-center text-xs border-t border-slate-800/40 pt-4">
            <span className="text-emerald-400 flex items-center gap-1 font-semibold">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>{summary.completed_today} completed today</span>
            </span>
            <Link href="/tasks" className="text-slate-400 hover:text-slate-250 flex items-center gap-1 font-semibold transition-colors">
              <span>Go to Tasks</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Habit Streak Widget */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Longest Habit Streak</span>
              <p className="text-4xl font-extrabold text-slate-100 tracking-tight">
                {summary.habit_streak} <span className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">days</span>
              </p>
            </div>
            <div className="bg-orange-500/10 p-3 rounded-xl border border-orange-500/20 shadow-inner">
              <Flame className="h-5.5 w-5.5 text-orange-400" />
            </div>
          </div>
          <div className="mt-6 flex justify-between items-center text-xs border-t border-slate-800/40 pt-4">
            <span className="text-slate-450 font-semibold flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Streak is active</span>
            </span>
            <Link href="/habits" className="text-slate-400 hover:text-slate-250 flex items-center gap-1 font-semibold transition-colors">
              <span>Log Habits</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Calendar Events Summary Widget */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Schedule Overview</span>
              <p className="text-xl font-extrabold text-slate-200 mt-2">{summary.upcoming_events} upcoming events</p>
              <p className="text-[10px] text-slate-500 font-semibold mt-1">Checklist synchronization active</p>
            </div>
            <div className="bg-indigo-500/10 p-3 rounded-xl border border-indigo-500/20 shadow-inner">
              <Calendar className="h-5.5 w-5.5 text-indigo-400" />
            </div>
          </div>
          <div className="mt-6 flex justify-between items-center text-xs border-t border-slate-800/40 pt-4">
            <span className="text-slate-500 font-medium">Calendar reviews active</span>
            <Link href="/calendar" className="text-slate-400 hover:text-slate-250 flex items-center gap-1 font-semibold transition-colors">
              <span>View Calendar</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Journal Entries Widget */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Daily Journal Reflections</span>
              <p className="text-4xl font-extrabold text-slate-100 tracking-tight">
                {summary.journal_entries} <span className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">entries</span>
              </p>
            </div>
            <div className="bg-pink-500/10 p-3 rounded-xl border border-pink-500/20 shadow-inner">
              <BookMarked className="h-5.5 w-5.5 text-pink-400" />
            </div>
          </div>
          <div className="mt-6 flex justify-between items-center text-xs border-t border-slate-800/40 pt-4">
            <span className="text-slate-500 font-medium">Log mental health & learnings</span>
            <Link href="/journal" className="text-slate-400 hover:text-slate-250 flex items-center gap-1 font-semibold transition-colors">
              <span>Write Reflection</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Today's Learning Widget (Academy) */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between md:col-span-2">
          <div className="flex justify-between items-start gap-4">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Today's Learning</span>
              {academySummary ? (
                <>
                  <h3 className="text-lg font-bold text-slate-200 mt-2">{academySummary.today_topic || "All Caught Up!"}</h3>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] font-semibold text-slate-400">
                    {academySummary.estimated_time && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-550" />
                        <span>Estimated: {academySummary.estimated_time}</span>
                      </span>
                    )}
                    {academySummary.current_phase && (
                      <span className="flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-slate-550" />
                        <span>{academySummary.current_phase}</span>
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-slate-400 text-xs mt-2">No learning content scheduled today.</p>
              )}
            </div>
            <div className="bg-violet-500/10 p-3 rounded-xl border border-violet-500/25 shadow-inner">
              <GraduationCap className="h-5.5 w-5.5 text-violet-400" />
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {/* Progress Bar */}
            {academySummary && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span>Academy Roadmap Progress</span>
                  <span className="text-violet-400">{academySummary.progress_percentage}%</span>
                </div>
                <div className="h-2 w-full bg-slate-950/60 rounded-full overflow-hidden border border-slate-800/80">
                  <div 
                    className="h-full bg-gradient-to-r from-violet-500 via-indigo-500 to-fuchsia-500 rounded-full transition-all duration-500" 
                    style={{ width: `${academySummary.progress_percentage}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-between items-center text-xs border-t border-slate-800/40 pt-4">
              <span className="text-slate-500 font-medium">Daily interactive learning path</span>
              <Link 
                href={academySummary?.lesson_id ? `/academy/lesson?id=${academySummary.lesson_id}` : "/academy"} 
                className="px-4 py-2 bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-slate-950 font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 hover:scale-[1.02]"
              >
                <span>{academySummary?.has_active_lesson ? "Continue Learning" : "Start Learning"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
