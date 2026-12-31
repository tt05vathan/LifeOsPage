"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { mermaidMarkdownComponents } from "../../../components/ui/MermaidDiagram";
import { Folder, Tag, Loader2, Lock, FileText } from "lucide-react";
import { notesApi, SharedNote } from "../../../services/api";

export default function SharedNotePage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [note, setNote] = useState<SharedNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!token) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadSharedNote() {
      setLoading(true);
      setNotFound(false);
      try {
        const data = await notesApi.getShared(token);
        if (!cancelled) {
          setNote(data);
        }
      } catch {
        if (!cancelled) {
          setNotFound(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSharedNote();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#05060f] flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        <span className="text-sm font-semibold">Loading shared note...</span>
      </div>
    );
  }

  if (notFound || !note) {
    return (
      <div className="min-h-screen w-full bg-[#05060f] flex flex-col items-center justify-center px-6 text-center">
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 mb-4">
          <FileText className="h-8 w-8 text-slate-500" />
        </div>
        <h1 className="text-2xl font-bold text-slate-100 mb-2">Shared Note Not Found</h1>
        <p className="text-sm text-slate-400 max-w-md">
          This share link is invalid or has been revoked by the owner.
        </p>
      </div>
    );
  }

  const tagList = (note.tags || []).map((t) => t.trim()).filter(Boolean);

  return (
    <div className="min-h-screen w-full bg-[#05060f] text-slate-100 overflow-y-auto custom-scrollbar">
      <div className="fixed top-6 right-6 z-50 px-3 py-1.5 bg-slate-950/80 border border-slate-800 text-slate-400 rounded-xl backdrop-blur-md flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
        <Lock className="h-3 w-3 text-emerald-400" />
        <span>Read Only</span>
      </div>

      <div className="max-w-6xl 2xl:max-w-7xl mx-auto w-full px-8 sm:px-16 md:px-24 py-12 md:py-20">
        {/* Document meta */}
        <div className="mb-10">
          <div className="flex items-center gap-2 flex-wrap mb-4">
            {note.category && (
              <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                {note.category}
              </span>
            )}
            {note.collection_name && (
              <span className="text-[10px] bg-slate-950/60 border border-slate-800/60 text-cyan-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                <Folder className="h-2.5 w-2.5" />
                <span>{note.collection_name}</span>
              </span>
            )}
            {tagList.map((tag) => (
              <span
                key={tag}
                className="text-[10px] bg-slate-950/40 text-slate-500 border border-slate-800/60 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1"
              >
                <Tag className="h-2.5 w-2.5" />
                <span>{tag}</span>
              </span>
            ))}
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-100 tracking-tight leading-tight">
            {note.title || "Untitled Note"}
          </h1>
        </div>

        {/* Reading content */}
        <div className="obsidian-preview prose prose-invert prose-lg max-w-none text-slate-300 leading-loose text-base md:text-lg [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_code]:whitespace-pre">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={mermaidMarkdownComponents}>
            {note.content || "*No content written yet.*"}
          </ReactMarkdown>
        </div>

        {/* Quiet footer */}
        <div className="mt-16 pt-6 border-t border-slate-800/40 flex items-center justify-center gap-3 text-slate-600 text-[10px] uppercase tracking-widest font-bold">
          <Lock className="h-3 w-3" />
          <span>Shared in Read-Only Mode</span>
        </div>
      </div>
    </div>
  );
}
