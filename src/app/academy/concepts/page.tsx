"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { academyApi, Concept } from "../../../services/api";
import { 
  ArrowLeft, 
  Search, 
  BookOpen, 
  Calendar, 
  FileText, 
  ExternalLink,
  Tag,
  GraduationCap
} from "lucide-react";

export default function ConceptsPage() {
  const [concepts, setConcepts] = useState<Concept[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedConcept, setSelectedConcept] = useState<Concept | null>(null);

  useEffect(() => {
    async function loadConcepts() {
      try {
        const data = await academyApi.getConcepts();
        setConcepts(data);
        if (data.length > 0) {
          setSelectedConcept(data[0]);
        }
      } catch (err) {
        setError("Failed to load concept library.");
      } finally {
        setLoading(false);
      }
    }
    loadConcepts();
  }, []);

  // Filter concepts based on search query
  const filteredConcepts = concepts.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      c.concept_name.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      (c.notes && c.notes.toLowerCase().includes(q))
    );
  });

  // Group concepts by category
  const categories: Record<string, Concept[]> = {};
  filteredConcepts.forEach((c) => {
    if (!categories[c.category]) {
      categories[c.category] = [];
    }
    categories[c.category].push(c);
  });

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
            className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-violet-500/30 text-slate-400 hover:text-violet-455 rounded-xl transition-all shadow-inner shrink-0"
            title="Back to Academy"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span>Concept Library</span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">
              Your personal technical textbook, compiled automatically as you complete lessons.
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

      {/* Grid Content */}
      <div className="flex flex-col lg:flex-row h-auto lg:h-[calc(100vh-16rem)] gap-6">
        
        {/* Left Panel: Search & List (1/3 Width) */}
        <div className="w-full lg:w-96 shrink-0 glass-panel border border-slate-800/80 rounded-2xl flex flex-col overflow-hidden max-h-[350px] lg:max-h-full">
          <div className="p-4 border-b border-slate-800/60 bg-slate-950/20">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search concepts, categories, notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full glass-input pl-10 py-2.5 text-xs placeholder-slate-650"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-slate-950/10">
            {Object.keys(categories).map((catName) => (
              <div key={catName} className="space-y-1.5">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-2">
                  {catName}
                </h4>
                <div className="space-y-1">
                  {categories[catName].map((concept) => (
                    <div
                      key={concept.id}
                      onClick={() => setSelectedConcept(concept)}
                      className={`p-3 rounded-xl cursor-pointer transition-all border text-xs font-semibold flex items-center justify-between ${
                        selectedConcept?.id === concept.id
                          ? "bg-violet-500/5 border-violet-500/25 text-violet-400 shadow-inner"
                          : "hover:bg-slate-900/35 border-transparent text-slate-350"
                      }`}
                    >
                      <span className="truncate max-w-[85%]">{concept.concept_name}</span>
                      <Tag className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {filteredConcepts.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs font-semibold">
                No concepts learned yet or matching your search.
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Detail Viewer (2/3 Width) */}
        <div className="flex-1 glass-panel border border-slate-800/80 rounded-2xl flex flex-col overflow-hidden min-h-[400px] lg:min-h-0">
          {selectedConcept ? (
            <div className="h-full flex flex-col overflow-hidden">
              {/* Toolbar */}
              <div className="p-4 border-b border-slate-800/60 flex justify-between items-center bg-slate-950/20 shrink-0">
                <div className="min-w-0">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                    {selectedConcept.category}
                  </span>
                  <h3 className="text-sm font-bold text-slate-200 truncate mt-0.5">
                    {selectedConcept.concept_name}
                  </h3>
                </div>
                
                <Link
                  href={`/academy/lesson?id=${selectedConcept.lesson_id}`}
                  className="px-3.5 py-1.5 bg-slate-900 border border-slate-800/80 hover:border-violet-500/20 text-slate-300 hover:text-violet-400 font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Review Lesson</span>
                </Link>
              </div>

              {/* Detail Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-950/5">
                
                {/* Meta details */}
                <div className="flex flex-wrap gap-4 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                  <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-850 px-3 py-1.5 rounded-xl">
                    <Calendar className="h-3.5 w-3.5 text-slate-650" />
                    <span>Learned: {new Date(selectedConcept.completion_date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-850 px-3 py-1.5 rounded-xl">
                    <BookOpen className="h-3.5 w-3.5 text-slate-650" />
                    <span>Lesson: {selectedConcept.lesson_title}</span>
                  </div>
                </div>

                {/* Personal Notes Section */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-violet-400" />
                    <span>Personal Notes</span>
                  </h4>
                  <div className="bg-slate-950/40 border border-slate-850 p-5 rounded-2xl leading-relaxed text-xs text-slate-300 min-h-[150px] shadow-inner font-medium">
                    {selectedConcept.notes ? (
                      <p className="whitespace-pre-wrap">{selectedConcept.notes}</p>
                    ) : (
                      <p className="text-slate-550 italic">No notes were taken for this concept. Click 'Review Lesson' to edit notes.</p>
                    )}
                  </div>
                </div>

                {/* AI Summary Section */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-fuchsia-400" />
                    <span>AI Study Summary</span>
                  </h4>
                  <div className="bg-slate-950/20 border border-slate-850/80 p-5 rounded-2xl leading-relaxed text-xs text-slate-400 italic">
                    <p>This concept was mastered as part of the <strong>{selectedConcept.category}</strong> curriculum on <strong>{selectedConcept.lesson_title}</strong>. For subsequent revision, focus on implementing these patterns in the Personal Life OS codebase, checking against common syntax constraints, and running tests.</p>
                  </div>
                </div>

              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center p-8 text-center text-slate-500 text-xs font-semibold bg-[#090b16]/10">
              Your concept details will be displayed here once you select a topic.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
