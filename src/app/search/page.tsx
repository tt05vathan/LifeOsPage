"use client";

import { useState } from "react";
import Link from "next/link";
import { searchApi, SearchResult } from "../../services/api";
import { 
  Search, 
  Terminal, 
  BookOpen, 
  BookMarked, 
  CheckSquare, 
  Target, 
  Lock,
  ArrowRight,
  Sparkles,
  SearchIcon,
  ArrowLeft
} from "lucide-react";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setSearched(true);
    try {
      const data = await searchApi.query(query);
      setResults(data);
    } catch (err) {
      console.error("Failed to query search", err);
    } finally {
      setLoading(false);
    }
  };

  const getResultIcon = (type: string) => {
    switch (type) {
      case "knowledge": return <Terminal className="h-5 w-5 text-emerald-400" />;
      case "note": return <BookOpen className="h-5 w-5 text-cyan-400" />;
      case "journal": return <BookMarked className="h-5 w-5 text-pink-400" />;
      case "task": return <CheckSquare className="h-5 w-5 text-amber-400" />;
      case "goal": return <Target className="h-5 w-5 text-emerald-400" />;
      case "secret_note": return <Lock className="h-5 w-5 text-rose-400" />;
      default: return <BookOpen className="h-5 w-5 text-slate-400" />;
    }
  };

  const getResultColor = (type: string) => {
    switch (type) {
      case "knowledge": return "border-emerald-500/20 hover:border-emerald-500/40 hover:bg-emerald-500/[0.02]";
      case "note": return "border-cyan-500/20 hover:border-cyan-500/40 hover:bg-cyan-500/[0.02]";
      case "journal": return "border-pink-500/20 hover:border-pink-500/40 hover:bg-pink-500/[0.02]";
      case "task": return "border-amber-500/20 hover:border-amber-500/40 hover:bg-amber-500/[0.02]";
      case "goal": return "border-emerald-500/20 hover:border-emerald-500/40 hover:bg-emerald-500/[0.02]";
      case "secret_note": return "border-rose-500/20 hover:border-rose-500/40 hover:bg-rose-500/[0.02]";
      default: return "border-slate-800/80 hover:border-slate-700/50";
    }
  };

  const getRedirectHref = (result: SearchResult) => {
    switch (result.type) {
      case "knowledge": return "/knowledge";
      case "note": return "/notes";
      case "journal": return "/journal";
      case "task": return "/tasks";
      case "goal": return "/goals";
      case "secret_note": return "/secret-notes";
      default: return "/dashboard";
    }
  };

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in-up">
      {/* Header */}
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
            Global Search Engine
          </h1>
          <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Fuzzy-match indexes across notes, code snippets, tasks, and reflections.</p>
        </div>
      </div>

      {/* Search Input */}
      <form onSubmit={handleSearch} className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-500" />
          <input
            type="text"
            placeholder="Type search terms (e.g. sql, react, meditation)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full glass-input pl-12 py-3.5 text-xs md:text-sm focus:border-emerald-500/50 font-medium placeholder-slate-650"
            required
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="bg-emerald-500 hover:bg-emerald-400 text-[#05060f] px-6 py-3.5 rounded-xl font-bold text-xs md:text-sm uppercase tracking-wider transition-all shadow-lg shadow-emerald-500/10 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? "Searching" : "Search"}
        </button>
      </form>

      {/* Results Container */}
      <div className="space-y-4">
        {loading && (
          <div className="flex items-center justify-center py-16">
            <div className="relative">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-800 border-t-emerald-400"></div>
              <div className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping"></div>
            </div>
          </div>
        )}

        {!loading && searched && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Index query returned {results.length} matches
              </h2>
            </div>

            <div className="space-y-3">
              {results.map((res) => (
                <Link
                  key={res.id}
                  href={getRedirectHref(res)}
                  className={`block glass-card p-4 md:p-5 rounded-2xl border transition-all ${getResultColor(res.type)}`}
                >
                  <div className="flex justify-between items-center gap-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800/80 shadow-inner">
                        {getResultIcon(res.type)}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-200 text-xs md:text-sm tracking-wide">{res.title}</h3>
                        <span className="text-[9px] text-slate-550 font-bold uppercase tracking-wider mt-1 block">
                          Type: {res.type === "secret_note" ? "Secret" : res.type === "knowledge" ? "Knowledge Reference" : res.type}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-500 hover:text-slate-350 transition-colors" />
                  </div>
                  
                  {res.snippet && (
                    <div className="text-[10.5px] text-slate-450 mt-4 border-t border-slate-800/40 pt-3 font-mono leading-relaxed bg-slate-950/30 p-2.5 rounded-lg border border-slate-900/30">
                      {res.snippet}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {!loading && searched && results.length === 0 && (
          <div className="bg-slate-950/20 border border-slate-800/80 p-16 text-center text-slate-500 rounded-2xl flex flex-col items-center justify-center space-y-3 shadow-inner">
            <SearchIcon className="h-10 w-10 text-slate-655" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider">No Index Matches</p>
              <p className="text-[11px] text-slate-550 max-w-sm">We couldn't find any results for "{query}". Try checking your spelling.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
