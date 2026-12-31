"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { mermaidMarkdownComponents } from "../../components/ui/MermaidDiagram";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Loader2,
  Maximize2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  LocalDocFile,
  LocalDocFolder,
  buildFolderFromInputFiles,
  extractDocTitle,
  formatFileSize,
  loadSavedFolderHandles,
  queryReadPermission,
  readLocalDocContent,
  removeSavedFolderHandle,
  requestReadPermission,
  saveFolderHandle,
  scanDirectoryHandle,
  supportsFileSystemAccess,
} from "../../lib/localDocs";
import { toast } from "../../components/ui/feedback";

export default function LocalDocsPage() {
  const [folders, setFolders] = useState<LocalDocFolder[]>([]);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set());
  const [selectedFile, setSelectedFile] = useState<LocalDocFile | null>(null);
  const [content, setContent] = useState<string>("");
  const [contentLoading, setContentLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);

  const fallbackInputRef = useRef<HTMLInputElement | null>(null);
  const activeFileIdRef = useRef<string | null>(null);
  const fullScreenContainerRef = useRef<HTMLDivElement | null>(null);

  const selectFile = useCallback(async (doc: LocalDocFile) => {
    setSelectedFile(doc);
    activeFileIdRef.current = doc.id;
    setContentLoading(true);
    try {
      const text = await readLocalDocContent(doc);
      if (activeFileIdRef.current === doc.id) {
        setContent(text);
      }
    } catch (err) {
      if (activeFileIdRef.current === doc.id) {
        setContent("");
        toast.error(
          err instanceof Error ? err.message : "Failed to read markdown file from disk."
        );
      }
    } finally {
      if (activeFileIdRef.current === doc.id) {
        setContentLoading(false);
      }
    }
  }, []);

  // Load persisted folder handles from IndexedDB on mount
  useEffect(() => {
    setMounted(true);
    let cancelled = false;

    async function restoreFolders() {
      if (!supportsFileSystemAccess()) {
        setInitialLoading(false);
        return;
      }
      try {
        const saved = await loadSavedFolderHandles();
        if (cancelled || saved.length === 0) {
          setInitialLoading(false);
          return;
        }

        const restored: LocalDocFolder[] = [];
        const expanded = new Set<string>();

        for (const rec of saved) {
          expanded.add(rec.id);
          try {
            const hasPerm = await queryReadPermission(rec.handle);
            if (hasPerm) {
              const files = await scanDirectoryHandle(rec.handle, rec.id, rec.name);
              restored.push({
                id: rec.id,
                name: rec.name,
                source: "fs-access",
                needsPermission: false,
                isLoading: false,
                dirHandle: rec.handle,
                files,
              });
            } else {
              restored.push({
                id: rec.id,
                name: rec.name,
                source: "fs-access",
                needsPermission: true,
                isLoading: false,
                dirHandle: rec.handle,
                files: [],
              });
            }
          } catch {
            restored.push({
              id: rec.id,
              name: rec.name,
              source: "fs-access",
              needsPermission: true,
              isLoading: false,
              dirHandle: rec.handle,
              files: [],
            });
          }
        }

        if (!cancelled) {
          setFolders(restored);
          setExpandedFolderIds(expanded);
          const firstReadable = restored.find((f) => !f.needsPermission && f.files.length > 0);
          if (firstReadable) {
            selectFile(firstReadable.files[0]);
          }
        }
      } finally {
        if (!cancelled) {
          setInitialLoading(false);
        }
      }
    }

    restoreFolders();
    return () => {
      cancelled = true;
    };
  }, [selectFile]);

  const handleAddFolder = async () => {
    if (supportsFileSystemAccess()) {
      try {
        const picker = (
          window as unknown as {
            showDirectoryPicker: (options?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
          }
        ).showDirectoryPicker;
        const dirHandle = await picker({ mode: "read" });

        // Check if a folder with the same handle is already added
        for (const existing of folders) {
          if (existing.dirHandle) {
            try {
              const isSame = await existing.dirHandle.isSameEntry(dirHandle);
              if (isSame) {
                toast.info(`"${existing.name}" is already added. Refreshing its files.`);
                await handleRefreshFolder(existing.id);
                return;
              }
            } catch {
              // Ignore comparison errors
            }
          }
        }

        const folderId = `fs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const placeholder: LocalDocFolder = {
          id: folderId,
          name: dirHandle.name,
          source: "fs-access",
          needsPermission: false,
          isLoading: true,
          dirHandle,
          files: [],
        };

        setFolders((prev) => [...prev, placeholder]);
        setExpandedFolderIds((prev) => new Set(prev).add(folderId));

        const files = await scanDirectoryHandle(dirHandle, folderId, dirHandle.name);
        await saveFolderHandle({
          id: folderId,
          name: dirHandle.name,
          handle: dirHandle,
          addedAt: Date.now(),
        });

        setFolders((prev) =>
          prev.map((f) => (f.id === folderId ? { ...f, isLoading: false, files } : f))
        );

        if (files.length === 0) {
          toast.info(`No .md files found in "${dirHandle.name}".`);
        } else {
          toast.success(`Loaded ${files.length} markdown file${files.length === 1 ? "" : "s"} from "${dirHandle.name}".`);
          if (!selectedFile) {
            selectFile(files[0]);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        toast.error(err instanceof Error ? err.message : "Could not open folder.");
      }
    } else {
      fallbackInputRef.current?.click();
    }
  };

  const handleFallbackFolderSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const folder = buildFolderFromInputFiles(fileList);
    e.target.value = "";
    if (!folder) return;

    setFolders((prev) => [...prev, folder]);
    setExpandedFolderIds((prev) => new Set(prev).add(folder.id));

    if (folder.files.length === 0) {
      toast.info(`No .md files found in "${folder.name}".`);
    } else {
      toast.success(`Loaded ${folder.files.length} markdown file${folder.files.length === 1 ? "" : "s"} from "${folder.name}".`);
      if (!selectedFile) {
        selectFile(folder.files[0]);
      }
    }
  };

  const handleReconnectFolder = async (folderId: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target?.dirHandle) return;

    try {
      const granted = await requestReadPermission(target.dirHandle);
      if (!granted) {
        toast.error(`Permission denied for "${target.name}".`);
        return;
      }

      setFolders((prev) =>
        prev.map((f) => (f.id === folderId ? { ...f, isLoading: true, error: undefined } : f))
      );

      const files = await scanDirectoryHandle(target.dirHandle, target.id, target.name);
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId
            ? { ...f, needsPermission: false, isLoading: false, files }
            : f
        )
      );

      if (!selectedFile && files.length > 0) {
        selectFile(files[0]);
      }
    } catch (err) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId
            ? {
                ...f,
                isLoading: false,
                error: err instanceof Error ? err.message : "Failed to read folder",
              }
            : f
        )
      );
    }
  };

  const handleRefreshFolder = async (folderId: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;

    if (target.source !== "fs-access" || !target.dirHandle) {
      toast.info("Re-select this folder to refresh files in this browser.");
      return;
    }

    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, isLoading: true, error: undefined } : f))
    );

    try {
      const hasPerm = await queryReadPermission(target.dirHandle);
      if (!hasPerm) {
        const granted = await requestReadPermission(target.dirHandle);
        if (!granted) {
          setFolders((prev) =>
            prev.map((f) =>
              f.id === folderId ? { ...f, isLoading: false, needsPermission: true } : f
            )
          );
          return;
        }
      }

      const files = await scanDirectoryHandle(target.dirHandle, target.id, target.name);
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId ? { ...f, isLoading: false, needsPermission: false, files } : f
        )
      );

      if (selectedFile && selectedFile.folderId === folderId) {
        const updated = files.find((file) => file.id === selectedFile.id);
        if (updated) {
          selectFile(updated);
        }
      }
      toast.success(`Refreshed "${target.name}" (${files.length} .md files).`);
    } catch (err) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId
            ? {
                ...f,
                isLoading: false,
                error: err instanceof Error ? err.message : "Refresh failed",
              }
            : f
        )
      );
    }
  };

  const handleRemoveFolder = async (folderId: string) => {
    await removeSavedFolderHandle(folderId);
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      next.delete(folderId);
      return next;
    });
    if (selectedFile?.folderId === folderId) {
      setSelectedFile(null);
      setContent("");
      activeFileIdRef.current = null;
    }
  };

  const toggleFolderExpanded = (folderId: string) => {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  // Filtered files per folder based on searchQuery
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredFolders = useMemo(() => {
    return folders.map((folder) => {
      if (!normalizedQuery) return folder;
      const matchingFiles = folder.files.filter(
        (file) =>
          file.name.toLowerCase().includes(normalizedQuery) ||
          file.relativePath.toLowerCase().includes(normalizedQuery)
      );
      return { ...folder, files: matchingFiles };
    });
  }, [folders, normalizedQuery]);

  // Flat list of visible files for Prev/Next navigation in Reading Mode
  const flatVisibleFiles = useMemo(() => {
    return filteredFolders.flatMap((folder) => folder.files);
  }, [filteredFolders]);

  const currentFileIndex = selectedFile
    ? flatVisibleFiles.findIndex((f) => f.id === selectedFile.id)
    : -1;
  const hasPreviousFile = currentFileIndex > 0;
  const hasNextFile = currentFileIndex >= 0 && currentFileIndex < flatVisibleFiles.length - 1;
  const previousFile = hasPreviousFile ? flatVisibleFiles[currentFileIndex - 1] : null;
  const nextFile = hasNextFile ? flatVisibleFiles[currentFileIndex + 1] : null;

  const handleNavigatePrevious = useCallback(() => {
    if (previousFile) selectFile(previousFile);
  }, [previousFile, selectFile]);

  const handleNavigateNext = useCallback(() => {
    if (nextFile) selectFile(nextFile);
  }, [nextFile, selectFile]);

  // Keyboard shortcuts in fullscreen reading mode (Esc, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (!isFullScreen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullScreen(false);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleNavigatePrevious();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNavigateNext();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullScreen, handleNavigatePrevious, handleNavigateNext]);

  // Scroll fullscreen container to top when switching files
  useEffect(() => {
    if (isFullScreen && fullScreenContainerRef.current) {
      fullScreenContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [isFullScreen, selectedFile?.id]);

  const totalFilesCount = folders.reduce((acc, f) => acc + f.files.length, 0);
  const displayTitle = selectedFile
    ? extractDocTitle(selectedFile.name, content)
    : "Local Docs Viewer";

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Hidden input fallback for browsers without showDirectoryPicker */}
      <input
        ref={fallbackInputRef}
        type="file"
        // @ts-expect-error webkitdirectory is a non-standard directory picker attribute
        webkitdirectory=""
        directory=""
        multiple
        onChange={handleFallbackFolderSelected}
        className="hidden"
      />

      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="group flex items-center justify-center p-2 bg-slate-950/60 border border-slate-800/80 hover:border-emerald-500/30 text-slate-400 hover:text-emerald-400 rounded-xl transition-all shadow-inner shrink-0"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span>Local Docs</span>
            </h1>
            <p className="text-slate-400 mt-1 text-xs md:text-sm font-medium flex items-center gap-2 flex-wrap">
              <span>Read local Markdown folders directly from your computer — nothing is sent to the backend.</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <ShieldCheck className="h-3 w-3" />
                Local Only
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row h-auto lg:h-[calc(100vh-11rem)] gap-6">
        {/* Left Pane: Folder-wise Markdown Directory */}
        <div className="w-full lg:w-72 shrink-0 glass-panel rounded-2xl flex flex-col overflow-hidden border border-slate-800/80 max-h-[450px] lg:max-h-full">
          <div className="p-4 border-b border-slate-800/60 flex justify-between items-center bg-slate-950/20 gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Folders ({folders.length})
              </h2>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {totalFilesCount} markdown file{totalFilesCount === 1 ? "" : "s"}
              </p>
            </div>
            <button
              onClick={handleAddFolder}
              type="button"
              className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] rounded-xl transition-all flex items-center gap-1.5 font-bold text-[10px] uppercase tracking-wider shadow-md shadow-emerald-500/10 active:scale-[0.98]"
              title="Select a local docs folder from your computer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Add Folder</span>
            </button>
          </div>

          {/* Search Filter */}
          <div className="p-3 border-b border-slate-800/60 bg-slate-950/10 shrink-0">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter .md files..."
                className="w-full bg-slate-950/60 border border-slate-800/80 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  title="Clear search"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Folder-wise File List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
            {initialLoading ? (
              <div className="p-8 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                <span>Restoring saved folders...</span>
              </div>
            ) : filteredFolders.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs space-y-3">
                <HardDrive className="h-8 w-8 mx-auto text-slate-600" />
                <p className="font-semibold text-slate-400">No local folders selected</p>
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Click <span className="text-emerald-400 font-semibold">Add Folder</span> to pick one or more docs folders from your computer.
                </p>
              </div>
            ) : (
              filteredFolders.map((folder) => {
                const isExpanded = expandedFolderIds.has(folder.id) || Boolean(normalizedQuery);
                // Group files by subPath inside this folder
                const groupedBySubPath = folder.files.reduce<Record<string, LocalDocFile[]>>(
                  (acc, file) => {
                    const key = file.subPath || "";
                    if (!acc[key]) acc[key] = [];
                    acc[key].push(file);
                    return acc;
                  },
                  {}
                );
                const subPaths = Object.keys(groupedBySubPath).sort((a, b) => a.localeCompare(b));

                return (
                  <div
                    key={folder.id}
                    className="rounded-xl border border-slate-800/70 bg-slate-950/30 overflow-hidden"
                  >
                    {/* Folder Header */}
                    <div className="flex items-center gap-1.5 px-2.5 py-2 bg-slate-950/50 border-b border-slate-800/40">
                      <button
                        type="button"
                        onClick={() => toggleFolderExpanded(folder.id)}
                        className="flex items-center gap-2 flex-1 min-w-0 text-left group"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        )}
                        {isExpanded ? (
                          <FolderOpen className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        ) : (
                          <Folder className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-200 truncate group-hover:text-emerald-300 transition-colors">
                          {folder.name}
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800 shrink-0">
                          {folder.files.length}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {folder.source === "fs-access" && !folder.needsPermission && (
                          <button
                            type="button"
                            onClick={() => handleRefreshFolder(folder.id)}
                            disabled={folder.isLoading}
                            className="p-1 text-slate-500 hover:text-emerald-400 rounded-lg transition-colors disabled:opacity-50"
                            title="Refresh folder from disk"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${folder.isLoading ? "animate-spin text-emerald-400" : ""}`}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveFolder(folder.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 rounded-lg transition-colors"
                          title="Remove folder from viewer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Folder Body */}
                    {isExpanded && (
                      <div className="p-1.5 space-y-1">
                        {folder.isLoading ? (
                          <div className="py-4 flex items-center justify-center gap-2 text-[11px] text-slate-400">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                            <span>Scanning .md files...</span>
                          </div>
                        ) : folder.needsPermission ? (
                          <div className="p-3 text-center space-y-2">
                            <p className="text-[11px] text-amber-300/90">
                              Browser needs permission to re-read this folder after reload.
                            </p>
                            <button
                              type="button"
                              onClick={() => handleReconnectFolder(folder.id)}
                              className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all"
                            >
                              Allow Read Access
                            </button>
                          </div>
                        ) : folder.error ? (
                          <div className="p-2 text-[11px] text-rose-400">{folder.error}</div>
                        ) : folder.files.length === 0 ? (
                          <div className="p-3 text-center text-[11px] text-slate-500">
                            {normalizedQuery ? "No matching .md files." : "No .md files in this folder."}
                          </div>
                        ) : (
                          subPaths.map((subPath) => (
                            <div key={subPath || "__root__"} className="space-y-0.5">
                              {subPath && (
                                <div className="px-2 pt-1.5 pb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  <Folder className="h-2.5 w-2.5 text-slate-600 shrink-0" />
                                  <span className="truncate" title={subPath}>
                                    {subPath}
                                  </span>
                                </div>
                              )}
                              {groupedBySubPath[subPath].map((file) => {
                                const isSelected = selectedFile?.id === file.id;
                                return (
                                  <button
                                    key={file.id}
                                    type="button"
                                    onClick={() => selectFile(file)}
                                    className={`w-full text-left px-2.5 py-2 rounded-lg transition-all border flex items-start gap-2 ${
                                      isSelected
                                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 shadow-inner"
                                        : "hover:bg-slate-900/50 border-transparent text-slate-300"
                                    }`}
                                  >
                                    <FileText
                                      className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${
                                        isSelected ? "text-emerald-400" : "text-slate-500"
                                      }`}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-semibold truncate">{file.name}</p>
                                      <div className="flex items-center gap-2 text-[9px] text-slate-500 mt-0.5 font-mono">
                                        <span>{formatFileSize(file.size)}</span>
                                        <span>•</span>
                                        <span>
                                          {new Date(file.lastModified).toLocaleDateString(undefined, {
                                            month: "short",
                                            day: "numeric",
                                          })}
                                        </span>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Read-Only Markdown Canvas (matching Notes Read Format) */}
        {!isFullScreen && (
          <div className="glass-panel border border-slate-800/80 flex flex-col overflow-hidden flex-1 rounded-2xl min-h-[450px] lg:min-h-0">
            <div className="flex flex-col flex-1 overflow-hidden">
              {/* Toolbar */}
              <div className="p-3 md:p-4 border-b border-slate-800/60 flex flex-wrap justify-between items-center gap-2.5 bg-slate-950/20 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {selectedFile ? (
                    <>
                      <span className="text-[10px] bg-slate-950/60 border border-slate-800/60 text-cyan-400 px-2.5 py-1 rounded-lg font-bold uppercase tracking-wider flex items-center gap-1 shrink-0">
                        <Folder className="h-3 w-3" />
                        <span>{selectedFile.folderName}</span>
                      </span>
                      <span
                        className="text-xs text-slate-400 font-mono truncate"
                        title={selectedFile.relativePath}
                      >
                        /{selectedFile.relativePath}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500">
                      Select a markdown file from the left to read
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedFile && (
                    <>
                      <button
                        type="button"
                        onClick={() => selectFile(selectedFile)}
                        disabled={contentLoading}
                        className="px-3 py-1.5 bg-slate-950/60 border border-slate-800 hover:border-emerald-500/30 text-slate-300 hover:text-emerald-400 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50"
                        title="Re-read this file from disk"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${contentLoading ? "animate-spin" : ""}`} />
                        <span>Reload</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsFullScreen(true)}
                        className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 active:scale-[0.98]"
                        title="Open Fullscreen Reading Mode"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span>Read</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Canvas Workspace */}
              <div className="flex-1 flex flex-col overflow-hidden p-5 space-y-4 bg-[#090b16]/10">
                {selectedFile ? (
                  <>
                    <div className="border-b border-slate-800/40 pb-4 shrink-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                          Local Markdown
                        </span>
                        <span className="text-[10px] bg-slate-950/60 border border-slate-800/60 text-cyan-400 px-2 py-0.5 rounded font-bold uppercase tracking-wider flex items-center gap-1">
                          <Folder className="h-2.5 w-2.5" />
                          <span>{selectedFile.folderName}</span>
                        </span>
                        {selectedFile.subPath && (
                          <span className="text-[10px] bg-slate-950/40 text-slate-400 border border-slate-800/60 px-2 py-0.5 rounded font-mono">
                            {selectedFile.subPath}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500 font-mono ml-auto">
                          {formatFileSize(selectedFile.size)} • Modified{" "}
                          {new Date(selectedFile.lastModified).toLocaleString()}
                        </span>
                      </div>
                      <h1 className="text-2xl md:text-3xl font-black text-slate-100 tracking-tight mt-3">
                        {displayTitle}
                      </h1>
                    </div>

                    <div className="flex-1 overflow-hidden flex border border-slate-800/80 rounded-xl bg-slate-950/40 shadow-inner relative">
                      {contentLoading ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-slate-400">
                          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                          <span className="text-xs font-semibold">Reading file from disk...</span>
                        </div>
                      ) : (
                        <div className="obsidian-preview w-full h-full overflow-y-auto prose prose-invert max-w-none text-slate-300 leading-relaxed custom-scrollbar transition-all text-xs md:text-sm p-6 [&_pre]:overflow-x-auto [&_pre]:max-w-full">
                          <ReactMarkdown remarkPlugins={[remarkGfm]} components={mermaidMarkdownComponents}>
                            {content || "*This markdown file is empty.*"}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border border-dashed border-slate-800/70 rounded-xl bg-slate-950/20 space-y-3">
                    <FileText className="h-10 w-10 text-slate-600" />
                    <h3 className="text-sm font-bold text-slate-300">No Document Selected</h3>
                    <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                      Add one or more local folders on the left to browse and read your{" "}
                      <code className="text-emerald-400">.md</code> files in the same clean reading format as Notes.
                    </p>
                    <button
                      type="button"
                      onClick={handleAddFolder}
                      className="mt-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-md shadow-emerald-500/10"
                    >
                      <FolderPlus className="h-4 w-4" />
                      <span>Select Local Folder</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FULLSCREEN — Read-only Live Canvas matching Notes Reading Mode */}
      {isFullScreen &&
        mounted &&
        selectedFile &&
        createPortal(
          <div
            ref={fullScreenContainerRef}
            className="fixed inset-0 z-[999] bg-[#05060f] h-screen w-screen overflow-y-auto custom-scrollbar"
          >
            {/* Top-right Close button */}
            <div className="fixed top-6 right-6 flex items-center gap-2 z-[1000]">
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
              disabled={!hasPreviousFile || contentLoading}
              type="button"
              className={`fixed left-3 sm:left-6 md:left-10 top-1/2 -translate-y-1/2 p-3 sm:p-3.5 bg-slate-950/85 border border-slate-800 text-slate-300 rounded-2xl transition-all shadow-2xl backdrop-blur-md z-[1000] flex items-center justify-center group ${
                !hasPreviousFile || contentLoading
                  ? "opacity-20 cursor-not-allowed pointer-events-none"
                  : "hover:border-emerald-500/40 hover:text-emerald-400 hover:bg-slate-900/90 active:scale-95 cursor-pointer"
              }`}
              title={previousFile ? `Previous: ${previousFile.name}` : "No previous file"}
              aria-label="Previous file"
            >
              <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 transition-transform group-hover:-translate-x-0.5" />
            </button>

            {/* Right Navigation Button */}
            <button
              onClick={handleNavigateNext}
              disabled={!hasNextFile || contentLoading}
              type="button"
              className={`fixed right-3 sm:right-6 md:right-10 top-1/2 -translate-y-1/2 p-3 sm:p-3.5 bg-slate-950/85 border border-slate-800 text-slate-300 rounded-2xl transition-all shadow-2xl backdrop-blur-md z-[1000] flex items-center justify-center group ${
                !hasNextFile || contentLoading
                  ? "opacity-20 cursor-not-allowed pointer-events-none"
                  : "hover:border-emerald-500/40 hover:text-emerald-400 hover:bg-slate-900/90 active:scale-95 cursor-pointer"
              }`}
              title={nextFile ? `Next: ${nextFile.name}` : "No next file"}
              aria-label="Next file"
            >
              <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 transition-transform group-hover:translate-x-0.5" />
            </button>

            <div className="max-w-6xl 2xl:max-w-7xl mx-auto w-full px-8 sm:px-16 md:px-24 py-12 md:py-20">
              {/* Document meta */}
              <div className="mb-10">
                <div className="flex items-center gap-2 flex-wrap mb-4">
                  <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                    Local Markdown
                  </span>
                  <span className="text-[10px] bg-slate-950/60 border border-slate-800/60 text-cyan-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                    <Folder className="h-2.5 w-2.5" />
                    <span>{selectedFile.folderName}</span>
                  </span>
                  <span className="text-[10px] bg-slate-950/40 text-slate-400 border border-slate-800/60 px-2.5 py-1 rounded-full font-mono">
                    {selectedFile.relativePath}
                  </span>
                </div>
                <h1 className="text-3xl md:text-4xl font-black text-slate-100 tracking-tight leading-tight">
                  {displayTitle}
                </h1>
              </div>

              {/* Reading content */}
              <div className="obsidian-preview prose prose-invert prose-lg max-w-none text-slate-300 leading-loose text-base md:text-lg [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_code]:whitespace-pre">
                {contentLoading ? (
                  <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                    <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
                    <span className="text-sm font-semibold">Reading file from disk...</span>
                  </div>
                ) : (
                  <ReactMarkdown remarkPlugins={[remarkGfm]} components={mermaidMarkdownComponents}>
                    {content || "*This markdown file is empty.*"}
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
    </div>
  );
}
