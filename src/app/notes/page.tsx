"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { notesApi, Note, NoteListItem } from "../../services/api";
import { downloadTextFile } from "../../lib/download";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { mermaidMarkdownComponents } from "../../components/ui/MermaidDiagram";
import { 
  Star, 
  Trash2, 
  Plus, 
  Upload, 
  Download,
  Edit, 
  Eye, 
  Save,
  Tag,
  Folder,
  Sparkles,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Loader2,
  Calendar,
  Share2,
  Check
} from "lucide-react";

function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
import { toast, confirmAction, getErrorMessage, PageLoading, ErrorState } from "../../components/ui/feedback";

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | NoteListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("Personal");
  const [collection, setCollection] = useState("");
  const [tags, setTags] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [isFullScreen, setIsFullScreen] = useState(false);
  
  // Collection & Date states
  const [collections, setCollections] = useState<string[]>(["wow"]);
  const [collectionFilter, setCollectionFilter] = useState<string>("wow");
  const [dateFilterMode, setDateFilterMode] = useState<"today" | "all" | "custom">("today");
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const lastFetchedKeyRef = useRef<string>("");

  // Filtering states
  const [categoryFilter, setCategoryFilter] = useState<"All" | "Personal" | "Work">("All");
  
  // Import Markdown states
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importCollection, setImportCollection] = useState("");
  const [importTags, setImportTags] = useState("");
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [savingNote, setSavingNote] = useState(false);
  const [contentLoading, setContentLoading] = useState(false);
  const activeNoteIdRef = useRef<string | null>(null);
  const fullScreenContainerRef = useRef<HTMLDivElement | null>(null);
  const [importingMarkdown, setImportingMarkdown] = useState(false);
  const [pendingNoteIds, setPendingNoteIds] = useState<Set<string>>(new Set());
  const [sharingNote, setSharingNote] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  useEffect(() => {
    setMounted(true);

    async function init() {
      setLoading(true);
      setError("");
      let initialCol = "wow";
      try {
        const cols = await notesApi.getCollections();
        if (cols && cols.length > 0) {
          setCollections(cols);
          initialCol = cols[0];
          setCollectionFilter(initialCol);
        } else {
          setCollections(["wow"]);
          setCollectionFilter("wow");
        }
      } catch (colErr) {
        console.error("Failed to load collections", colErr);
        setCollections(["wow"]);
        setCollectionFilter("wow");
      }

      const todayStr = getTodayDateString();
      const key = `${initialCol}|today|${todayStr}`;
      lastFetchedKeyRef.current = key;

      try {
        const data = await notesApi.list({
          collection_name: initialCol,
          date: todayStr,
        });
        setNotes(data || []);
        if (data && data.length > 0) {
          selectNote(data[0]);
        } else {
          setSelectedNote(null);
          setTitle("");
          setContent("");
        }
      } catch (err) {
        console.error("Failed to load initial notes", err);
        setError(getErrorMessage(err, "Failed to load notes."));
      } finally {
        setLoading(false);
      }
    }

    init();
  }, []);

  async function fetchNotes(targetCol: string, targetMode: "today" | "all" | "custom", targetDate: string) {
    const dateParam = targetMode === "all" ? undefined : (targetMode === "today" ? getTodayDateString() : targetDate);
    const key = `${targetCol}|${targetMode}|${dateParam || ""}`;
    if (lastFetchedKeyRef.current === key) return;
    lastFetchedKeyRef.current = key;

    setLoading(true);
    setError("");
    try {
      const data = await notesApi.list({
        collection_name: targetCol,
        date: dateParam,
      });
      setNotes(data || []);
      if (data && data.length > 0) {
        selectNote(data[0]);
      } else {
        setSelectedNote(null);
        setTitle("");
        setContent("");
      }
    } catch (err) {
      console.error("Failed to load notes", err);
      setError(getErrorMessage(err, "Failed to load notes."));
    } finally {
      setLoading(false);
    }
  }

  // When collection or date filter changes after mount, fetch from API
  useEffect(() => {
    if (!lastFetchedKeyRef.current) return;
    fetchNotes(collectionFilter, dateFilterMode, selectedDate);
  }, [collectionFilter, dateFilterMode, selectedDate]);

  function handleRetry() {
    lastFetchedKeyRef.current = "";
    fetchNotes(collectionFilter, dateFilterMode, selectedDate);
  }

  useEffect(() => {
    if (isFullScreen) {
      document.body.classList.add("notes-fullscreen");
    } else {
      document.body.classList.remove("notes-fullscreen");
    }
    return () => {
      document.body.classList.remove("notes-fullscreen");
    };
  }, [isFullScreen]);

  async function selectNote(note: NoteListItem) {
    activeNoteIdRef.current = note.id;
    setSelectedNote(note);
    setTitle(note.title);
    setCategory(note.category || "Personal");
    setCollection(note.collection_name || collectionFilter || "wow");
    setTags(note.tags?.join(", ") || "");
    setIsEditing(false);

    // If note already has content in memory, populate it immediately
    if (typeof note.content === "string") {
      setContent(note.content);
    } else {
      setContent("");
    }

    // Call detail endpoint to fetch note content
    setContentLoading(true);
    try {
      const fullNote = await notesApi.get(note.id);
      if (activeNoteIdRef.current === note.id) {
        setContent(fullNote.content || "");
        setSelectedNote(fullNote);
        setNotes((prev) =>
          prev.map((n) => (n.id === note.id ? { ...n, content: fullNote.content } : n))
        );
      }
    } catch (err) {
      console.error("Failed to load note content", err);
      if (activeNoteIdRef.current === note.id) {
        toast.error(getErrorMessage(err, "Failed to load note content"));
      }
    } finally {
      if (activeNoteIdRef.current === note.id) {
        setContentLoading(false);
      }
    }
  }

  const filteredNotes = notes.filter((note) => {
    if (categoryFilter !== "All" && note.category !== categoryFilter) {
      return false;
    }
    return true;
  });

  const currentNoteIndex = selectedNote
    ? filteredNotes.findIndex((n) => n.id === selectedNote.id)
    : -1;
  const hasPreviousNote = currentNoteIndex > 0;
  const hasNextNote = currentNoteIndex !== -1 && currentNoteIndex < filteredNotes.length - 1;
  const previousNote = hasPreviousNote ? filteredNotes[currentNoteIndex - 1] : null;
  const nextNote = hasNextNote ? filteredNotes[currentNoteIndex + 1] : null;

  function handleNavigatePrevious() {
    if (previousNote) {
      fullScreenContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      selectNote(previousNote);
    }
  }

  function handleNavigateNext() {
    if (nextNote) {
      fullScreenContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      selectNote(nextNote);
    }
  }

  // Global key listener for Esc, Ctrl+S, and Left/Right Arrow navigation in reading mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullScreen) {
        setIsFullScreen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
      if (isFullScreen && !contentLoading) {
        if (e.key === "ArrowLeft" && hasPreviousNote) {
          e.preventDefault();
          handleNavigatePrevious();
        } else if (e.key === "ArrowRight" && hasNextNote) {
          e.preventDefault();
          handleNavigateNext();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullScreen, title, content, category, collection, tags, selectedNote, hasPreviousNote, hasNextNote, contentLoading, previousNote, nextNote]);

  async function handleSave() {
    if (!title.trim() || !content.trim()) return;
    if (savingNote || contentLoading) return;

    const noteData = {
      title,
      content,
      category,
      collection_name: collection || undefined,
      tags: tags.split(",").map(t => t.trim()).filter(Boolean),
    };

    setSavingNote(true);
    try {
      if (selectedNote?.id) {
        const updated = await notesApi.update(selectedNote.id, noteData);
        setNotes((prev) => {
          const next = prev.map((n) => (n.id === selectedNote.id ? updated : n));
          return next.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        });
        setSelectedNote(updated);
        setContent(updated.content || "");
        toast.success("Note updated successfully");
      } else {
        const created = await notesApi.create(noteData);
        if (created.collection_name && !collections.some(c => c.toLowerCase() === created.collection_name!.toLowerCase())) {
          setCollections((prev) => [...prev, created.collection_name!]);
        }
        setNotes((prev) => [created, ...prev].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()));
        setSelectedNote(created);
        setTitle(created.title);
        setContent(created.content || "");
        activeNoteIdRef.current = created.id;
        toast.success("Note created successfully");
      }
      setIsEditing(false);
    } catch (err) {
      console.error("Failed to save note", err);
      toast.error(getErrorMessage(err, "Failed to save note"));
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmed = await confirmAction("Are you sure you want to delete this note?");
    if (!confirmed) return;
    if (pendingNoteIds.has(id)) return;

    setPendingNoteIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    try {
      await notesApi.delete(id);
      setNotes((prev) => {
        const remaining = prev.filter((n) => n.id !== id);
        if (remaining.length > 0) {
          selectNote(remaining[0]);
        } else {
          setSelectedNote(null);
          setTitle("");
          setContent("");
        }
        return remaining;
      });
      toast.success("Note deleted successfully");
    } catch (err) {
      console.error("Failed to delete note", err);
      toast.error(getErrorMessage(err, "Failed to delete note"));
    } finally {
      setPendingNoteIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function toggleFavorite(note: NoteListItem) {
    if (pendingNoteIds.has(note.id)) return;
    setPendingNoteIds((prev) => {
      const next = new Set(prev);
      next.add(note.id);
      return next;
    });

    try {
      const updated = await notesApi.update(note.id, { is_favorite: !note.is_favorite });
      setNotes((prev) => prev.map((n) => (n.id === note.id ? updated : n)));
      if (selectedNote?.id === note.id) {
        setSelectedNote(updated);
      }
      toast.success(updated.is_favorite ? "Added to favorites ⭐" : "Removed from favorites");
    } catch (err) {
      console.error("Failed to toggle favorite", err);
      toast.error(getErrorMessage(err, "Failed to toggle favorite"));
    } finally {
      setPendingNoteIds((prev) => {
        const next = new Set(prev);
        next.delete(note.id);
        return next;
      });
    }
  }

  function handleCreateNew() {
    activeNoteIdRef.current = null;
    setContentLoading(false);
    setSelectedNote(null);
    setTitle("Untitled Note");
    setContent("");
    setCategory("Personal");
    setCollection(collectionFilter || "wow");
    setTags("");
    setIsEditing(true);
    setViewMode("edit");
  }

  function slugifyTitle(input: string) {
    return input
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }

  function handleDownloadMarkdown() {
    if (!content.trim()) return;
    const headingTitle = title.trim() || "Untitled Note";
    const safeSlug = slugifyTitle(headingTitle) || "untitled";
    const filename = `${safeSlug}.md`;
    const body = `# ${headingTitle}\n\n${content}`;

    downloadTextFile(filename, body, "text/markdown;charset=utf-8");
  }

  // Entering fullscreen always drops into the read-only Live Canvas view
  function enterFullScreen() {
    setViewMode("preview");
    setCopiedShareLink(false);
    setIsFullScreen(true);
  }

  async function handleShareNote() {
    if (!selectedNote?.id) {
      toast.error("Please save this note before sharing.");
      return;
    }
    if (sharingNote) return;

    setSharingNote(true);
    try {
      const { share_token } = await notesApi.share(selectedNote.id);
      const shareUrl = `${window.location.origin}/share/${share_token}`;

      setSelectedNote((prev) => (prev ? { ...prev, share_token } : prev));
      setNotes((prev) =>
        prev.map((n) => (n.id === selectedNote.id ? { ...n, share_token } : n))
      );

      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Share link copied to clipboard!");
      } else {
        window.prompt("Copy your read-only share link:", shareUrl);
      }

      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2500);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to generate share link."));
    } finally {
      setSharingNote(false);
    }
  }

  async function handleImportMarkdown(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile) return;
    if (importingMarkdown) return;

    setImportingMarkdown(true);

    const formData = new FormData();
    formData.append("file", importFile);
    formData.append("category", "Personal");
    if (importCollection) formData.append("collection_name", importCollection);
    if (importTags) formData.append("tags", importTags);

    try {
      const imported = await notesApi.importMarkdown(formData);
      setNotes((prev) => [imported, ...prev]);
      selectNote(imported);
      setShowImportDialog(false);
      setImportFile(null);
      setImportCollection("");
      setImportTags("");
      toast.success("Markdown file imported successfully!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to import markdown file"));
    } finally {
      setImportingMarkdown(false);
    }
  }

  const tagList = tags.split(",").map(t => t.trim()).filter(Boolean);

  if (loading && notes.length === 0) {
    return <PageLoading message="Loading workspace notes…" />;
  }

  if (error && notes.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={handleRetry} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Title Header */}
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
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span>Workspace Notes</span>
            </h1>
            <p className="text-slate-400 mt-1 text-xs md:text-sm font-medium">Create personal documentation, save details, and import markdown notes.</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row h-auto lg:h-[calc(100vh-11rem)] gap-6">
        
        {/* Left Pane: Notes list */}
        <div className="w-full lg:w-60 shrink-0 glass-panel rounded-2xl flex flex-col overflow-hidden border border-slate-800/80 max-h-[400px] lg:max-h-full">
          <div className="p-4 border-b border-slate-800/60 flex justify-between items-center bg-slate-950/20">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Notes Directory</h2>
            <div className="flex gap-1.5">
              <button
                onClick={() => setShowImportDialog(true)}
                className="p-2 bg-slate-900 border border-slate-800 hover:border-emerald-500/20 text-slate-400 hover:text-emerald-400 rounded-xl transition-all"
                title="Import Markdown"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
                <button
                  onClick={handleDownloadMarkdown}
                  disabled={!content.trim() || contentLoading}
                  className="p-2 bg-slate-900 border border-slate-800 hover:border-emerald-500/20 text-slate-400 hover:text-emerald-400 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Download Markdown"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              <button
                onClick={handleCreateNew}
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] rounded-xl transition-all flex items-center gap-1 font-bold text-[10px] uppercase tracking-wider shadow-md shadow-emerald-500/10 active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New</span>
              </button>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="p-3 border-b border-slate-800/60 bg-slate-950/10 shrink-0">
            {/* Category Toggle: All / Personal / Work */}
            <div className="flex bg-slate-950/60 p-0.5 border border-slate-800/60 rounded-xl">
              <button
                type="button"
                onClick={() => setCategoryFilter("All")}
                className={`flex-1 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all ${
                  categoryFilter === "All"
                    ? "bg-slate-900 text-emerald-400 border border-slate-800"
                    : "text-slate-450 hover:text-slate-200 border border-transparent"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter("Personal")}
                className={`flex-1 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all ${
                  categoryFilter === "Personal"
                    ? "bg-slate-900 text-emerald-400 border border-slate-800"
                    : "text-slate-450 hover:text-slate-200 border border-transparent"
                }`}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter("Work")}
                className={`flex-1 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-all ${
                  categoryFilter === "Work"
                    ? "bg-slate-900 text-emerald-400 border border-slate-800"
                    : "text-slate-450 hover:text-slate-200 border border-transparent"
                }`}
              >
                Work
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            {filteredNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => selectNote(note)}
                className={`p-3.5 rounded-xl cursor-pointer transition-all border ${
                  selectedNote?.id === note.id
                    ? "bg-emerald-500/5 border-emerald-500/25 text-emerald-400 shadow-inner"
                    : "hover:bg-slate-900/35 border-transparent text-slate-300"
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <h3 className="font-semibold text-xs truncate max-w-[85%]">{note.title}</h3>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(note);
                    }}
                    disabled={pendingNoteIds.has(note.id)}
                    className="text-slate-600 hover:text-amber-450 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {pendingNoteIds.has(note.id) ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                    ) : (
                      <Star className={`h-3.5 w-3.5 ${note.is_favorite ? "fill-amber-400 text-amber-400" : ""}`} />
                    )}
                  </button>
                </div>
                
                <p className="text-[10px] text-slate-500 truncate mt-1">
                  {note.content 
                    ? note.content.replace(/[#*`]/g, '') 
                    : (selectedNote?.id === note.id && contentLoading 
                        ? "Loading content..." 
                        : (note.tags && note.tags.length > 0 ? note.tags.join(", ") : "Click to view note"))}
                </p>
                
                <div className="flex flex-wrap gap-1.5 items-center mt-3">
                  <span className="text-[9px] bg-slate-950/60 text-slate-400 px-2 py-0.5 rounded-md border border-slate-800/80 font-bold uppercase tracking-wider">
                    {note.category}
                  </span>
                  {note.collection_name && (
                    <span className="text-[9px] bg-slate-950/60 text-cyan-400/80 px-2 py-0.5 rounded-md border border-slate-800/80 font-bold uppercase tracking-wider flex items-center gap-0.5">
                      <Folder className="h-2 w-2" />
                      <span>{note.collection_name}</span>
                    </span>
                  )}
                  {note.updated_at && (
                    <span className="text-[9px] text-slate-500 font-mono ml-auto" title={`Updated: ${new Date(note.updated_at).toLocaleString()}`}>
                      {new Date(note.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </span>
                  )}
                </div>
              </div>
            ))}
            
            {filteredNotes.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs font-semibold space-y-2">
                <p>
                  {notes.length === 0 
                    ? `No notes found in "${collectionFilter}"${
                        dateFilterMode === "today" 
                          ? " for today." 
                          : dateFilterMode === "custom" 
                          ? ` on ${selectedDate}.` 
                          : "."
                      }` 
                    : "No notes match the category filter."}
                </p>
                {dateFilterMode !== "all" && notes.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setDateFilterMode("all")}
                    className="text-[10px] text-emerald-400 hover:text-emerald-300 underline uppercase tracking-wider font-bold"
                  >
                    View All Dates
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Canvas and Editor (normal, non-fullscreen) */}
        {!isFullScreen && (
          <div className="glass-panel border border-slate-800/80 flex flex-col overflow-hidden flex-1 rounded-2xl min-h-[450px] lg:min-h-0">
            <div className="flex flex-col flex-1 overflow-hidden">

              {/* Toolbar */}
              <div className="p-3 md:p-4 border-b border-slate-800/60 flex flex-wrap justify-between items-center gap-2.5 bg-slate-950/20 shrink-0">
                {/* Left: View Mode Switches */}
                <div className="flex gap-1.5 bg-slate-950/40 p-1 border border-slate-800/60 rounded-xl shrink-0">
                  <button
                    onClick={() => setViewMode("edit")}
                    className={`px-3.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      viewMode === "edit"
                        ? "bg-slate-900 text-emerald-400 border border-slate-800"
                        : "text-slate-450 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <Edit className="h-3.5 w-3.5" />
                    <span>Editor</span>
                  </button>
                  <button
                    onClick={() => setViewMode("preview")}
                    className={`px-3.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      viewMode === "preview"
                        ? "bg-slate-900 text-emerald-400 border border-slate-800"
                        : "text-slate-450 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Live Canvas</span>
                  </button>
                  <button
                    onClick={enterFullScreen}
                    type="button"
                    className="px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all text-slate-450 hover:text-slate-200 border border-transparent"
                    title="Open Reading Mode"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Read</span>
                  </button>
                </div>

                {/* Right: Collection Filter + Date Filter + Delete + Save Changes */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Collection Filter */}
                  <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800/80 rounded-xl px-2.5 py-1.5 shadow-sm">
                    <Folder className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <select
                      value={collectionFilter}
                      onChange={(e) => setCollectionFilter(e.target.value)}
                      className="bg-transparent text-slate-300 text-[10px] uppercase font-bold tracking-wider focus:outline-none cursor-pointer pr-1"
                      title="Filter notes by collection"
                    >
                      {collections.map((col) => (
                        <option key={col} value={col} className="bg-slate-950 text-slate-200">
                          {col}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Date Filter */}
                  <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800/80 rounded-xl p-1 shadow-sm">
                    <div className="flex bg-slate-900/90 rounded-lg p-0.5 border border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => {
                          setDateFilterMode("today");
                          setSelectedDate(getTodayDateString());
                        }}
                        className={`px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider transition-all ${
                          dateFilterMode === "today"
                            ? "bg-slate-800 text-emerald-400 border border-slate-700 shadow-sm"
                            : "text-slate-450 hover:text-slate-200 border border-transparent"
                        }`}
                        title="Filter notes updated today"
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDateFilterMode("all");
                        }}
                        className={`px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider transition-all ${
                          dateFilterMode === "all"
                            ? "bg-slate-800 text-emerald-400 border border-slate-700 shadow-sm"
                            : "text-slate-450 hover:text-slate-200 border border-transparent"
                        }`}
                        title="Show notes from all dates"
                      >
                        All
                      </button>
                    </div>

                    <div className="flex items-center gap-1 pl-0.5">
                      <Calendar className="h-3 w-3 text-emerald-400 shrink-0" />
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          if (e.target.value) {
                            setSelectedDate(e.target.value);
                            setDateFilterMode(e.target.value === getTodayDateString() ? "today" : "custom");
                          }
                        }}
                        className={`bg-slate-900/90 text-slate-300 text-[10px] font-medium px-2 py-1 rounded-lg border transition-all cursor-pointer ${
                          dateFilterMode === "custom"
                            ? "border-emerald-500/50 text-emerald-300 ring-1 ring-emerald-500/20"
                            : "border-slate-800 hover:border-slate-700 focus:border-emerald-500/40"
                        }`}
                        title="Pick a custom date"
                      />
                    </div>
                  </div>

                  {/* Delete Button */}
                  {selectedNote && (
                    <button
                      onClick={() => handleDelete(selectedNote.id)}
                      disabled={pendingNoteIds.has(selectedNote.id)}
                      className="p-2 bg-slate-950 border border-slate-800/80 hover:bg-rose-950/20 hover:border-rose-900/30 text-slate-400 hover:text-rose-455 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      title="Delete Document"
                    >
                      {pendingNoteIds.has(selectedNote.id) ? (
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  )}

                  {/* Save Changes Button */}
                  <button
                    onClick={handleSave}
                    disabled={savingNote || contentLoading}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider shadow-md shadow-emerald-500/10 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {savingNote ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Canvas Workspace */}
              <div className="flex-1 flex flex-col overflow-hidden p-5 space-y-4 bg-[#090b16]/10">

                {viewMode === "edit" ? (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 shrink-0">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setIsEditing(true);
                      }}
                      placeholder="Document Title"
                      className="md:col-span-2 glass-input py-2 px-3 border-slate-800/80 text-xs font-bold focus:border-emerald-500/40 text-slate-250"
                    />

                    <div className="grid grid-cols-3 gap-2 md:col-span-2">
                      <select
                        value={category}
                        onChange={(e) => {
                          setCategory(e.target.value);
                          setIsEditing(true);
                        }}
                        className="bg-slate-950/80 border border-slate-800/80 rounded-xl px-2 text-[10px] uppercase font-bold tracking-wider text-slate-350 focus:outline-none focus:border-emerald-500/40"
                      >
                        <option value="Personal">Personal</option>
                        <option value="Work">Work</option>
                        <option value="Journal">Journal</option>
                        <option value="Reference">Reference</option>
                        <option value="Documentation">Documentation</option>
                      </select>

                      <input
                        type="text"
                        value={collection}
                        onChange={(e) => {
                          setCollection(e.target.value);
                          setIsEditing(true);
                        }}
                        placeholder="Collection"
                        className="glass-input py-2 px-2 text-[10px] text-center border-slate-800/80 placeholder-slate-650"
                      />

                      <input
                        type="text"
                        value={tags}
                        onChange={(e) => {
                          setTags(e.target.value);
                          setIsEditing(true);
                        }}
                        placeholder="Tags (CSV)"
                        className="glass-input py-2 px-2 text-[10px] text-center border-slate-800/80 placeholder-slate-650"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="border-b border-slate-800/40 pb-4 mb-2 shrink-0">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                        {category}
                      </span>
                      {collection && (
                        <span className="text-[10px] bg-slate-950/60 border border-slate-800/60 text-cyan-400 px-2 py-0.5 rounded font-bold uppercase tracking-wider flex items-center gap-1">
                          <Folder className="h-2.5 w-2.5 text-cyan-400" />
                          <span>{collection}</span>
                        </span>
                      )}
                      {tagList.map(tag => (
                        <span key={tag} className="text-[9px] bg-slate-950/40 text-slate-500 border border-slate-850 px-2 py-0.5 rounded font-bold uppercase tracking-wider flex items-center gap-0.5">
                          <Tag className="h-2 w-2" />
                          <span>{tag}</span>
                        </span>
                      ))}
                    </div>
                    <h1 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight mt-3 bg-gradient-to-r from-slate-100 to-slate-200 bg-clip-text">{title || "Untitled Note"}</h1>
                  </div>
                )}

                {/* Editing Box */}
                <div className="flex-1 overflow-hidden flex border border-slate-800/80 rounded-xl bg-slate-950/40 shadow-inner relative">
                  {contentLoading ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-slate-400">
                      <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                      <span className="text-xs font-semibold">Loading note content...</span>
                    </div>
                  ) : viewMode === "edit" ? (
                    <textarea
                      value={content}
                      onChange={(e) => {
                        setContent(e.target.value);
                        setIsEditing(true);
                      }}
                      placeholder="Write your markdown content here..."
                      className="w-full h-full bg-transparent focus:outline-none resize-none overflow-y-auto leading-relaxed custom-scrollbar transition-all text-xs p-4 font-mono text-slate-300"
                    />
                  ) : (
                    <div className="obsidian-preview w-full h-full overflow-y-auto prose prose-invert max-w-none text-slate-300 leading-relaxed custom-scrollbar transition-all text-xs md:text-sm p-6">
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mermaidMarkdownComponents}>{content || "*No content written. Click Editor tab to begin.*"}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FULLSCREEN — Read-only Live Canvas, nothing else.
          Rendered through a portal directly on document.body so that
          `fixed inset-0` always measures against the real viewport,
          regardless of any transformed/animated ancestor up the tree. */}
      {isFullScreen && mounted && createPortal(
        <div 
          ref={fullScreenContainerRef}
          className="fixed inset-0 z-[999] bg-[#05060f] h-screen w-screen overflow-y-auto custom-scrollbar"
        >
          {/* Top-right controls: Share + Close */}
          <div className="fixed top-6 right-6 flex items-center gap-2 z-[1000]">
            <button
              onClick={handleShareNote}
              disabled={sharingNote || !selectedNote?.id}
              type="button"
              className="px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 hover:border-emerald-500/40 text-slate-300 hover:text-emerald-400 rounded-xl transition-all active:scale-95 backdrop-blur-md flex items-center gap-2 text-xs font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed"
              title={selectedNote?.id ? "Generate & copy read-only share link" : "Save note first to share"}
            >
              {sharingNote ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
              ) : copiedShareLink ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Share2 className="h-4 w-4" />
              )}
              <span>{copiedShareLink ? "Link Copied" : "Share"}</span>
            </button>
            <button
              onClick={() => setIsFullScreen(false)}
              type="button"
              className="p-2.5 bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-100 rounded-xl transition-all active:scale-95 backdrop-blur-md"
              title="Exit Reading Mode (Esc)"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Left Navigation Button */}
          <button
            onClick={handleNavigatePrevious}
            disabled={!hasPreviousNote || contentLoading}
            type="button"
            className={`fixed left-3 sm:left-6 md:left-10 top-1/2 -translate-y-1/2 p-3 sm:p-3.5 bg-slate-950/85 border border-slate-800 text-slate-300 rounded-2xl transition-all shadow-2xl backdrop-blur-md z-[1000] flex items-center justify-center group ${
              !hasPreviousNote || contentLoading
                ? "opacity-20 cursor-not-allowed pointer-events-none"
                : "hover:border-emerald-500/40 hover:text-emerald-400 hover:bg-slate-900/90 active:scale-95 cursor-pointer"
            }`}
            title={previousNote ? `Previous: ${previousNote.title}` : "No previous note"}
            aria-label="Previous note"
          >
            <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 transition-transform group-hover:-translate-x-0.5" />
          </button>

          {/* Right Navigation Button */}
          <button
            onClick={handleNavigateNext}
            disabled={!hasNextNote || contentLoading}
            type="button"
            className={`fixed right-3 sm:right-6 md:right-10 top-1/2 -translate-y-1/2 p-3 sm:p-3.5 bg-slate-950/85 border border-slate-800 text-slate-300 rounded-2xl transition-all shadow-2xl backdrop-blur-md z-[1000] flex items-center justify-center group ${
              !hasNextNote || contentLoading
                ? "opacity-20 cursor-not-allowed pointer-events-none"
                : "hover:border-emerald-500/40 hover:text-emerald-400 hover:bg-slate-900/90 active:scale-95 cursor-pointer"
            }`}
            title={nextNote ? `Next: ${nextNote.title}` : "No next note"}
            aria-label="Next note"
          >
            <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 transition-transform group-hover:translate-x-0.5" />
          </button>

          <div className="max-w-6xl 2xl:max-w-7xl mx-auto w-full px-8 sm:px-16 md:px-24 py-12 md:py-20">

            {/* Document meta */}
            <div className="mb-10">
              <div className="flex items-center gap-2 flex-wrap mb-4">
                <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                  {category}
                </span>
                {collection && (
                  <span className="text-[10px] bg-slate-950/60 border border-slate-800/60 text-cyan-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                    <Folder className="h-2.5 w-2.5" />
                    <span>{collection}</span>
                  </span>
                )}
                {tagList.map(tag => (
                  <span key={tag} className="text-[10px] bg-slate-950/40 text-slate-500 border border-slate-800/60 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                    <Tag className="h-2.5 w-2.5" />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
              <h1 className="text-3xl md:text-4xl font-black text-slate-100 tracking-tight leading-tight">
                {title || "Untitled Note"}
              </h1>
            </div>

            {/* Reading content */}
            <div className="obsidian-preview prose prose-invert prose-lg max-w-none text-slate-300 leading-loose text-base md:text-lg [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_code]:whitespace-pre">
              {contentLoading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                  <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
                  <span className="text-sm font-semibold">Loading note content...</span>
                </div>
              ) : (
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={mermaidMarkdownComponents}>
                  {content || "*No content written yet.*"}
                </ReactMarkdown>
              )}
            </div>

            {/* Quiet footer hint */}
            <div className="mt-16 pt-6 border-t border-slate-800/40 flex items-center justify-center gap-4 text-slate-600 text-[10px] uppercase tracking-widest font-bold">
              <span className="flex items-center gap-1">
                <ChevronLeft className="h-3 w-3" /> Prev / Next <ChevronRight className="h-3 w-3" />
              </span>
              <span>•</span>
              <span>Press Esc to exit</span>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Import Markdown Modal */}
      {showImportDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <Upload className="h-4.5 w-4.5 text-emerald-400" />
              <span>Import Markdown File</span>
            </h2>
            <form onSubmit={handleImportMarkdown} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Select File (.md or .txt)</label>
                <input
                  type="file"
                  accept=".md,.txt"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-300 rounded-xl p-3 text-xs focus:outline-none focus:border-emerald-500/30"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Collection Name (Optional)</label>
                <input
                  type="text"
                  value={importCollection}
                  onChange={(e) => setImportCollection(e.target.value)}
                  placeholder="e.g. SQL Queries"
                  className="w-full glass-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Tags (Comma-separated)</label>
                <input
                  type="text"
                  value={importTags}
                  onChange={(e) => setImportTags(e.target.value)}
                  placeholder="e.g. sql, postgres"
                  className="w-full glass-input text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowImportDialog(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importingMarkdown}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {importingMarkdown ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Importing...
                    </span>
                  ) : (
                    "Upload & Import"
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