"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { academyApi, AcademySummary } from "../../services/api";
import { 
  GraduationCap, 
  Map, 
  BookOpen, 
  History, 
  Clock, 
  Sparkles, 
  ArrowRight
} from "lucide-react";
import { PageLoading, ErrorState, toast, getErrorMessage } from "../../components/ui/feedback";

export default function AcademyPage() {
  const [summary, setSummary] = useState<AcademySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [genLoading, setGenLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    loadAcademyData();
  }, []);

  async function loadAcademyData() {
    setLoading(true);
    setError(null);
    try {
      const data = await academyApi.getSummary();
      setSummary(data);
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to load academy progress summary.");
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateLesson() {
    setError(null);
    setGenLoading(true);
    toast.info("Generating customized lesson with Gemini AI...");
    try {
      const lesson = await academyApi.getTodayLesson();
      toast.success("Lesson ready!");
      router.push(`/academy/lesson?id=${lesson.id}`);
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to generate today's AI lesson. Please check your Gemini API key.");
      setError(msg);
      toast.error(msg);
      setGenLoading(false);
    }
  }

  async function handleGenerateNextSession() {
    setError(null);
    setGenLoading(true);
    toast.info("Generating next session...");
    try {
      const lesson = await academyApi.generateNextSession();
      toast.success("Session generated!");
      router.push(`/academy/lesson?id=${lesson.id}`);
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || getErrorMessage(err, "Failed to generate next session.");
      setError(errMsg);
      toast.error(errMsg);
      setGenLoading(false);
    }
  }

  if (loading) {
    return <PageLoading message="Loading AI Learning Academy roadmap..." />;
  }

  if (error && !summary) {
    return (
      <ErrorState 
        title="Could not load academy" 
        message={error} 
        onRetry={loadAcademyData} 
      />
    );
  }

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900/80 via-[#130d28]/70 to-[#0c071b]/80 border border-slate-800/80 p-6 md:p-8 rounded-3xl shadow-xl shadow-black/25">
        <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-violet-500/5 blur-[50px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-fuchsia-500/5 blur-[50px] pointer-events-none"></div>
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-violet-400 tracking-wider uppercase">
              <GraduationCap className="h-4 w-4" />
              <span>AI Learning Academy</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 via-slate-200 to-slate-450 bg-clip-text text-transparent">
              Personal Engineering Mentor
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium">
              A full-stack software curriculum powered by Gemini, designed for long-term retention.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-950/15 border border-rose-900/30 text-rose-400 p-4 rounded-xl text-sm font-semibold flex items-center gap-2 animate-shake">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping shrink-0"></span>
          <span>{error}</span>
        </div>
      )}

      {/* Main Focus Widget: Today's Topic */}
      <div className="glass-card p-6 md:p-8 rounded-3xl border border-slate-800/80 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
          <GraduationCap className="h-48 w-48 text-violet-400" />
        </div>
        
        <div className="space-y-6 max-w-3xl">
          <span className="text-[10px] font-bold text-violet-400 uppercase tracking-widest bg-violet-500/10 px-3 py-1 rounded-full border border-violet-500/20">
            {summary?.is_revision_day ? "Sunday Revision Module" : "Today's Target Concept"}
          </span>

          <div className="space-y-2">
            <h2 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight leading-tight">
              {summary?.today_topic || "Roadmap Completed!"}
            </h2>
            <p className="text-slate-450 text-xs md:text-sm font-medium">
              Phase: <span className="text-slate-350">{summary?.current_phase || "All Phases Completed"}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-4 pt-2">
            <div className="flex items-center gap-2 bg-slate-950/45 border border-slate-800/60 px-4 py-2 rounded-xl text-xs text-slate-400 font-semibold shadow-inner">
              <Clock className="h-4 w-4 text-violet-400" />
              <span>Estimated: {summary?.estimated_time || "N/A"}</span>
            </div>
            <div className="flex items-center gap-2 bg-slate-950/45 border border-slate-800/60 px-4 py-2 rounded-xl text-xs text-slate-400 font-semibold shadow-inner">
              <Sparkles className="h-4 w-4 text-fuchsia-400" />
              <span>Method: 3-4 Hours Hands-on Study</span>
            </div>
          </div>

          {summary && (
            <div className="pt-4">
              {summary.has_active_lesson ? (
                <Link
                  href={`/academy/lesson?id=${summary.lesson_id}`}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-violet-500 via-indigo-500 to-fuchsia-500 hover:from-violet-450 hover:to-fuchsia-450 text-slate-950 font-extrabold rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-violet-500/15 hover:shadow-violet-550/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <span>Continue Active Lesson</span>
                  <ArrowRight className="h-4.5 w-4.5" />
                </Link>
              ) : genLoading ? (
                <div className="flex items-center gap-3 py-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-slate-800 border-t-violet-400"></div>
                  <span className="text-xs font-bold text-slate-400 animate-pulse">Generating your lesson with Gemini (takes ~15s)...</span>
                </div>
              ) : (
                <button
                  onClick={handleGenerateLesson}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-450 hover:to-fuchsia-450 text-slate-950 font-extrabold rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-violet-500/15 hover:shadow-violet-550/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                >
                  <span>Generate & Start Lesson</span>
                  <ArrowRight className="h-4.5 w-4.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Grid Dashboard Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Roadmap Progress Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between border border-slate-800/80">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Curriculum Progress</span>
              <p className="text-3xl font-extrabold text-slate-100 mt-1">
                {summary?.progress_percentage}% <span className="text-xs text-slate-500">completed</span>
              </p>
            </div>
            <div className="bg-violet-500/10 p-2.5 rounded-xl border border-violet-500/20">
              <Map className="h-5 w-5 text-violet-400" />
            </div>
          </div>
          <div className="mt-6 border-t border-slate-800/40 pt-4 flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">12 Core Developer Phases</span>
            <Link href="/academy/roadmap" className="text-violet-400 hover:text-violet-300 font-bold flex items-center gap-1 cursor-pointer">
              <span>View Roadmap</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Concept Library Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between border border-slate-800/80">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Knowledge Library</span>
              <p className="text-3xl font-extrabold text-slate-100 mt-1">
                Concept Vault
              </p>
            </div>
            <div className="bg-cyan-500/10 p-2.5 rounded-xl border border-cyan-500/20">
              <BookOpen className="h-5 w-5 text-cyan-400" />
            </div>
          </div>
          <div className="mt-6 border-t border-slate-800/40 pt-4 flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">Personal Technical Textbook</span>
            <Link href="/academy/concepts" className="text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1 cursor-pointer">
              <span>Explore Concepts</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Revision Log History Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between border border-slate-800/80">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Revision History</span>
              <p className="text-3xl font-extrabold text-slate-100 mt-1">
                Lesson Logs
              </p>
            </div>
            <div className="bg-fuchsia-500/10 p-2.5 rounded-xl border border-fuchsia-500/20">
              <History className="h-5 w-5 text-fuchsia-400" />
            </div>
          </div>
          <div className="mt-6 border-t border-slate-800/40 pt-4 flex justify-between items-center text-xs">
            <span className="text-slate-500 font-semibold">Track notes, dates & quiz scores</span>
            <Link href="/academy/roadmap" className="text-fuchsia-400 hover:text-fuchsia-300 font-bold flex items-center gap-1 cursor-pointer">
              <span>Review Logs</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Hidden Dev Control for Next Session */}
      <div className="flex justify-center pt-8 border-t border-slate-900/40">
        <button
          onClick={handleGenerateNextSession}
          disabled={genLoading}
          className="text-[9px] font-bold text-slate-700/30 hover:text-slate-500/80 transition-all uppercase tracking-widest cursor-pointer select-none"
          title="Force Generate Next Session"
        >
          {genLoading ? "Generating Next Session..." : "Admin: Force Generate Next Session"}
        </button>
      </div>
    </div>
  );
}
