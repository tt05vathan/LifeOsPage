"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { academyApi, Phase, Topic } from "../../../services/api";
import { 
  ArrowLeft, 
  Map, 
  ChevronDown, 
  ChevronRight, 
  CheckCircle2, 
  Lock, 
  Play, 
  Clock, 
  Award,
  Sparkles
} from "lucide-react";

export default function RoadmapPage() {
  const [phases, setPhases] = useState<Phase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function loadRoadmap() {
      try {
        const data = await academyApi.getRoadmap();
        setPhases(data);
        
        // Auto-expand the phase that contains the "current" topic
        const initialExpanded: Record<string, boolean> = {};
        data.forEach((phase) => {
          const hasCurrent = phase.topics.some((t) => t.status === "current");
          const hasCompleted = phase.topics.some((t) => t.status === "completed");
          // Expand if it has current topic or is the first phase
          if (hasCurrent || phase.order === 1 || (hasCompleted && !phase.topics.every(t => t.status === "completed"))) {
            initialExpanded[phase.id] = true;
          }
        });
        setExpandedPhases(initialExpanded);
      } catch (err) {
        setError("Failed to load curriculum roadmap.");
      } finally {
        setLoading(false);
      }
    }
    loadRoadmap();
  }, []);

  const togglePhase = (phaseId: string) => {
    setExpandedPhases((prev) => ({
      ...prev,
      [phaseId]: !prev[phaseId]
    }));
  };

  const getPhaseProgress = (phase: Phase) => {
    if (phase.topics.length === 0) return 0;
    const completed = phase.topics.filter((t) => t.status === "completed").length;
    return Math.round((completed / phase.topics.length) * 100);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="relative">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-800 border-t-violet-400"></div>
          <div className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-violet-400 animate-ping"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link 
            href="/academy"
            className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-violet-500/30 text-slate-400 hover:text-violet-450 rounded-xl transition-all shadow-inner shrink-0"
            title="Back to Academy"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span>Roadmap Curriculum</span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">
              Visualize your structured progression from HTML fundamentals to production System Design.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-950/10 border border-rose-900/30 text-rose-450 p-4 rounded-xl text-xs font-semibold max-w-xl flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
          <span>{error}</span>
        </div>
      )}

      {/* Timeline Wrapper */}
      <div className="relative pl-4 md:pl-8 border-l border-slate-800/60 space-y-6 ml-2 md:ml-4 py-4">
        
        {phases.map((phase) => {
          const progress = getPhaseProgress(phase);
          const isExpanded = !!expandedPhases[phase.id];
          const hasCurrent = phase.topics.some((t) => t.status === "current");
          const isFullyCompleted = phase.topics.length > 0 && phase.topics.every((t) => t.status === "completed");

          return (
            <div key={phase.id} className="relative group/phase">
              
              {/* Timeline Bullet Anchor */}
              <div className={`absolute -left-[25px] md:-left-[41px] top-4.5 h-4.5 w-4.5 rounded-full border-2 transition-all flex items-center justify-center bg-[#05060f] ${
                isFullyCompleted 
                  ? "border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)] text-emerald-400" 
                  : hasCurrent 
                    ? "border-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.3)] animate-pulse" 
                    : "border-slate-800"
              }`}>
                {isFullyCompleted ? (
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                ) : hasCurrent ? (
                  <div className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                ) : null}
              </div>

              {/* Phase Box Card */}
              <div className={`glass-card p-5 rounded-2xl transition-all border ${
                hasCurrent 
                  ? "border-violet-500/25 bg-violet-950/5/10" 
                  : "border-slate-800/80 hover:border-slate-700/60"
              }`}>
                {/* Accordion Trigger Header */}
                <div 
                  onClick={() => togglePhase(phase.id)} 
                  className="flex items-start md:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                        Phase {phase.order}
                      </span>
                      {isFullyCompleted && (
                        <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-500/20 font-bold uppercase tracking-wider">
                          Completed
                        </span>
                      )}
                      {hasCurrent && (
                        <span className="text-[8px] bg-violet-500/10 text-violet-400 px-2 py-0.5 rounded-md border border-violet-500/20 font-bold uppercase tracking-wider animate-pulse">
                          In Progress
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-200 tracking-tight transition-colors group-hover/phase:text-slate-100">
                      {phase.title}
                    </h3>
                    {phase.description && (
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed max-w-2xl">
                        {phase.description}
                      </p>
                    )}
                  </div>

                  {/* Progress & Toggle */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex flex-col items-end space-y-1">
                      <span className="text-[10px] font-bold text-slate-400">{progress}%</span>
                      <div className="h-1.5 w-16 bg-slate-950/65 rounded-full overflow-hidden border border-slate-900/60">
                        <div 
                          className={`h-full rounded-full transition-all duration-300 ${
                            isFullyCompleted ? "bg-emerald-500" : "bg-violet-500"
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                    <button className="p-1.5 hover:bg-slate-900 rounded-lg text-slate-500 hover:text-slate-350 transition-colors">
                      {isExpanded ? <ChevronDown className="h-4.5 w-4.5" /> : <ChevronRight className="h-4.5 w-4.5" />}
                    </button>
                  </div>
                </div>

                {/* Topics Accordion Body */}
                {isExpanded && (
                  <div className="mt-5 pt-4 border-t border-slate-800/40 space-y-2 animate-fade-in">
                    {phase.topics.map((topic) => {
                      const isCompleted = topic.status === "completed";
                      const isCurrent = topic.status === "current";

                      return (
                        <div 
                          key={topic.id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl border transition-all text-xs font-semibold ${
                            isCompleted
                              ? "bg-slate-950/20 border-emerald-500/10 text-slate-400 hover:bg-slate-950/30"
                              : isCurrent
                                ? "bg-violet-500/5 border-violet-500/20 text-violet-400 shadow-inner"
                                : "bg-slate-950/10 border-transparent text-slate-600 cursor-not-allowed select-none"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Topic Status Icon */}
                            <div className="shrink-0">
                              {isCompleted ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                              ) : isCurrent ? (
                                <Play className="h-4 w-4 text-violet-400 animate-pulse" />
                              ) : (
                                <Lock className="h-4 w-4 text-slate-700" />
                              )}
                            </div>

                            <span className="truncate max-w-[85%]">{topic.title}</span>
                          </div>

                          {/* Completion Info or Actions */}
                          <div className="flex items-center gap-4 mt-2 sm:mt-0 ml-7 sm:ml-0 shrink-0">
                            {isCompleted && (
                              <div className="flex items-center gap-3 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                                {topic.quiz_score !== null && (
                                  <span className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-850 px-2 py-0.5 rounded-md text-emerald-450">
                                    <Award className="h-3 w-3" />
                                    <span>Score: {topic.quiz_score}%</span>
                                  </span>
                                )}
                                {topic.time_spent !== null && topic.time_spent !== undefined && (
                                  <span className="flex items-center gap-1 bg-slate-950/60 border border-slate-850 px-2 py-0.5 rounded-md">
                                    <Clock className="h-3 w-3 text-slate-600" />
                                    <span>{Math.round(topic.time_spent / 60)}m</span>
                                  </span>
                                )}
                              </div>
                            )}

                            {isCurrent && (
                              <Link 
                                href="/academy"
                                className="px-3 py-1 bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold rounded-lg text-[9px] uppercase tracking-wider flex items-center gap-1 transition-all active:scale-[0.98]"
                              >
                                <span>Study Now</span>
                                <ChevronRight className="h-3 w-3" />
                              </Link>
                            )}

                            {topic.status === "locked" && (
                              <span className="text-[10px] text-slate-700 font-bold uppercase tracking-wider flex items-center gap-1">
                                <Lock className="h-3 w-3" />
                                <span>Locked</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
