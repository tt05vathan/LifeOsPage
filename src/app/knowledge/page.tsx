"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { knowledgeApi, Note, notesApi } from "../../services/api";
import ReactMarkdown from "react-markdown";
import { mermaidMarkdownComponents } from "../../components/ui/MermaidDiagram";
import {
  Folder,
  Terminal,
  Search,
  Plus,
  Eye,
  Edit,
  Trash2,
  Save,
  Tag,
  Upload,
  Copy,
  Check,
  ArrowLeft,
  Loader2
} from "lucide-react";
import { toast, confirmAction, getErrorMessage, PageLoading, ErrorState } from "../../components/ui/feedback";

export default function KnowledgeVaultPage() {
  const [collections, setCollections] = useState<string[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [savingKnowledgeNote, setSavingKnowledgeNote] = useState(false);
  const [deletingKnowledgeNote, setDeletingKnowledgeNote] = useState(false);
  const [importingKnowledgeMarkdown, setImportingKnowledgeMarkdown] = useState(false);
  
  // Editor values
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [collectionName, setCollectionName] = useState("");
  const [tags, setTags] = useState("");
  const [viewMode, setViewMode] = useState<"edit" | "preview">("preview");
  const [isEditing, setIsEditing] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState("");

  // Import Dialog
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importTags, setImportTags] = useState("");
  const [showImportDialog, setShowImportDialog] = useState(false);

  // Clipboard copy confirmation
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadCollections();
    loadNotes();
  }, []);

  async function loadCollections() {
    try {
      const cols = await knowledgeApi.getCollections();
      setCollections(cols);
    } catch (err) {
      console.error("Failed to load collections", err);
    }
  }

  async function loadNotes() {
    setLoading(true);
    setError("");
    try {
      if (selectedCollection) {
        const data = await knowledgeApi.getByCollection(selectedCollection);
        setNotes(data || []);
      } else {
        const data = await knowledgeApi.list();
        setNotes(data || []);
        if (data && data.length > 0 && !selectedNote) {
          selectNote(data[0]);
        }
      }
    } catch (err) {
      console.error("Failed to load notes", err);
      setError(getErrorMessage(err, "Failed to load knowledge notes."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotes();
  }, [selectedCollection]);

  function selectNote(note: Note) {
    setSelectedNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCollectionName(note.collection_name || "");
    setTags(note.tags?.join(", ") || "");
    setIsEditing(false);
    setViewMode("preview");
  }

  function handleCreateNew() {
    setSelectedNote(null);
    setTitle("New Technical Note");
    setContent("# New Note\n\n```bash\n# Write commands here\n```");
    setCollectionName(selectedCollection || "");
    setTags("");
    setIsEditing(true);
    setViewMode("edit");
  }

  async function handleSave() {
    if (!title.trim() || !content.trim()) return;
    if (savingKnowledgeNote) return;

    const noteData = {
      title,
      content,
      category: "Knowledge",
      collection_name: collectionName || undefined,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    };

    setSavingKnowledgeNote(true);
    try {
      if (selectedNote?.id) {
        const updated = await knowledgeApi.update(selectedNote.id, noteData);
        setSelectedNote(updated);
        toast.success("Knowledge note updated successfully");
      } else {
        const created = await knowledgeApi.create(noteData);
        setSelectedNote(created);
        toast.success("Knowledge note created successfully");
      }
      setIsEditing(false);
      loadCollections();
      loadNotes();
    } catch (err) {
      console.error("Failed to save knowledge note", err);
      toast.error(getErrorMessage(err, "Failed to save technical note"));
    } finally {
      setSavingKnowledgeNote(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmed = await confirmAction("Are you sure you want to delete this technical note?");
    if (!confirmed) return;
    if (deletingKnowledgeNote) return;

    setDeletingKnowledgeNote(true);
    try {
      await knowledgeApi.delete(id);
      setSelectedNote(null);
      loadNotes();
      loadCollections();
      toast.success("Knowledge note deleted successfully");
    } catch (err) {
      console.error("Failed to delete note", err);
      toast.error(getErrorMessage(err, "Failed to delete technical note"));
    } finally {
      setDeletingKnowledgeNote(false);
    }
  }

  async function handleImportMarkdown(e: React.FormEvent) {
    e.preventDefault();
    if (!importFile) return;
    if (importingKnowledgeMarkdown) return;

    setImportingKnowledgeMarkdown(true);
    const formData = new FormData();
    formData.append("file", importFile);
    formData.append("category", "Knowledge");
    if (selectedCollection || collectionName) {
      formData.append("collection_name", selectedCollection || collectionName);
    }
    if (importTags) formData.append("tags", importTags);

    try {
      const imported = await notesApi.importMarkdown(formData);
      loadCollections();
      loadNotes();
      selectNote(imported);
      setShowImportDialog(false);
      setImportFile(null);
      setImportTags("");
      toast.success("Markdown file imported into Knowledge Vault!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to import markdown file"));
    } finally {
      setImportingKnowledgeMarkdown(false);
    }
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  // Filter notes on search query
  const filteredNotes = notes.filter((note) => {
    const q = searchQuery.toLowerCase();
    return (
      note.title.toLowerCase().includes(q) ||
      note.content.toLowerCase().includes(q) ||
      note.tags?.some((t) => t.toLowerCase().includes(q))
    );
  });

  if (loading) {
    return <PageLoading message="Loading technical knowledge vault…" />;
  }

  if (error && notes.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={loadNotes} />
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
              Technical Knowledge Vault
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">A reference dictionary for SQL queries, terminal commands, configurations, and fixes.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowImportDialog(true)}
            className="px-4 py-2.5 bg-slate-900 border border-slate-800/80 hover:border-emerald-500/20 text-slate-300 font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
          >
            <Upload className="h-4.5 w-4.5" />
            <span>Import</span>
          </button>
          <button
            onClick={handleCreateNew}
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] w-fit"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Grid of collections (Folders) */}
      <div className="flex flex-wrap gap-2.5 pb-2">
        <button
          onClick={() => setSelectedCollection(null)}
          className={`px-4 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 border transition-all ${
            selectedCollection === null
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-inner"
              : "bg-slate-950/40 border-slate-800/60 text-slate-450 hover:bg-slate-900/60 hover:text-slate-200"
          }`}
        >
          <Folder className="h-3.5 w-3.5" />
          <span>All Vaults</span>
        </button>
        {collections.map((col) => (
          <button
            key={col}
            onClick={() => setSelectedCollection(col)}
            className={`px-4 py-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 border transition-all ${
              selectedCollection === col
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-inner"
                : "bg-slate-950/40 border-slate-800/60 text-slate-450 hover:bg-slate-900/60 hover:text-slate-200"
            }`}
          >
            <Folder className="h-3.5 w-3.5" />
            <span>{col}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row h-auto lg:h-[calc(100vh-18rem)] gap-6">
        
        {/* List of matching vault items */}
        <div className="w-full lg:w-80 shrink-0 glass-panel border border-slate-800/80 rounded-2xl flex flex-col overflow-hidden max-h-[350px] lg:max-h-full">
          <div className="p-4 border-b border-slate-800/60 bg-slate-950/20">
            <div className="relative">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search command vault..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full glass-input pl-10 py-2.5 text-xs placeholder-slate-650"
              />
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
                <div className="flex justify-between items-center gap-2">
                  <h3 className="font-semibold text-xs truncate max-w-[85%]">{note.title}</h3>
                  <Terminal className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                </div>
                <div className="flex flex-wrap gap-1.5 items-center mt-3">
                  {note.collection_name && (
                    <span className="text-[9px] bg-slate-950/60 text-cyan-400/80 px-2 py-0.5 rounded-md border border-slate-800/80 font-bold uppercase tracking-wider">
                      {note.collection_name}
                    </span>
                  )}
                  {note.tags?.map((tag) => (
                    <span key={tag} className="text-[9px] bg-slate-950/60 text-slate-500 px-2 py-0.5 rounded-md border border-slate-800/80 flex items-center gap-0.5 font-bold uppercase tracking-wider">
                      <Tag className="h-2 w-2" />
                      <span>{tag}</span>
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {filteredNotes.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs font-semibold">
                No technical notes found.
              </div>
            )}
          </div>
        </div>

        {/* View / Edit Vault Document */}
        <div className="flex-1 glass-panel border border-slate-800/80 rounded-2xl flex flex-col overflow-hidden min-h-[450px] lg:min-h-0">
          
          {/* Toolbar */}
          <div className="p-4 border-b border-slate-800/60 flex justify-between items-center bg-slate-950/20">
            <div className="flex gap-1.5 bg-slate-950/40 p-1 border border-slate-800/60 rounded-xl">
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
                <span>Reference Canvas</span>
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={copyToClipboard}
                className="px-3.5 py-1.5 bg-slate-950 border border-slate-800/80 hover:border-slate-700/60 text-slate-350 font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 active:scale-[0.98]"
                title="Copy note content"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              {selectedNote && (
                <button
                  onClick={() => handleDelete(selectedNote.id)}
                  disabled={deletingKnowledgeNote}
                  className="p-2 bg-slate-950 border border-slate-800/80 hover:bg-rose-950/20 hover:border-rose-900/30 text-slate-400 hover:text-rose-455 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  title="Delete Reference"
                >
                  {deletingKnowledgeNote ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                onClick={handleSave}
                disabled={savingKnowledgeNote}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all flex items-center gap-1.5 text-xs uppercase tracking-wider shadow-md shadow-emerald-500/10 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {savingKnowledgeNote ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Editor Workspace */}
          <div className="flex-1 flex flex-col overflow-hidden p-5 space-y-4 bg-[#090b16]/10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 shrink-0">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsEditing(true);
                }}
                placeholder="Title"
                className="glass-input py-2 px-3 border-slate-800/80 text-xs font-bold focus:border-emerald-500/40 text-slate-250"
              />
              <input
                type="text"
                value={collectionName}
                onChange={(e) => {
                  setCollectionName(e.target.value);
                  setIsEditing(true);
                }}
                placeholder="Collection (e.g. Docker, Linux)"
                className="glass-input py-2 px-3 border-slate-800/80 text-xs focus:border-emerald-500/40 text-slate-250 text-center"
              />
              <input
                type="text"
                value={tags}
                onChange={(e) => {
                  setTags(e.target.value);
                  setIsEditing(true);
                }}
                placeholder="Tags (CSV)"
                className="glass-input py-2 px-3 border-slate-800/80 text-xs focus:border-emerald-500/40 text-slate-250 text-center"
              />
            </div>

            <div className="flex-1 overflow-hidden flex border border-slate-800/80 rounded-xl bg-slate-950/40 shadow-inner">
              {viewMode === "edit" ? (
                <textarea
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    setIsEditing(true);
                  }}
                  className="w-full h-full bg-transparent p-4 text-slate-300 font-mono text-xs focus:outline-none resize-none overflow-y-auto leading-relaxed custom-scrollbar"
                />
              ) : (
                <div className="w-full h-full p-6 overflow-y-auto prose prose-invert max-w-none text-slate-300 text-xs md:text-sm leading-relaxed custom-scrollbar">
                  <ReactMarkdown components={mermaidMarkdownComponents}>{content || "*No content written. Click Editor tab to begin.*"}</ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Import Modal */}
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
                  disabled={importingKnowledgeMarkdown}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {importingKnowledgeMarkdown ? (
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
