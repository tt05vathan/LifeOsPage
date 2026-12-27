/**
 * Client-side local folder & Markdown file reader.
 * Uses the Browser File System Access API (with IndexedDB handle persistence)
 * and falls back to <input webkitdirectory> on unsupported browsers.
 * Nothing is ever sent to any backend.
 */

export interface LocalDocFile {
  id: string;
  folderId: string;
  folderName: string;
  name: string;
  relativePath: string;
  subPath: string;
  size: number;
  lastModified: number;
  content?: string;
  fileHandle?: FileSystemFileHandle;
  rawFile?: File;
}

export interface LocalDocFolder {
  id: string;
  name: string;
  source: "fs-access" | "input-fallback";
  needsPermission: boolean;
  isLoading: boolean;
  error?: string;
  dirHandle?: FileSystemDirectoryHandle;
  files: LocalDocFile[];
}

interface StoredFolderRecord {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  addedAt: number;
}

const DB_NAME = "lifeos_local_docs_db";
const DB_VERSION = 1;
const STORE_NAME = "folders";
const SKIP_DIRS = new Set(["node_modules", ".git", ".next", ".venv", "venv", "__pycache__", "dist", "build"]);

export function supportsFileSystemAccess(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

function isMarkdownFile(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith(".md") || lower.endsWith(".markdown");
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveFolderHandle(record: StoredFolderRecord): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to save folder handle"));
    });
    db.close();
  } catch {
    // Non-fatal if IndexedDB is unavailable (e.g. private browsing)
  }
}

export async function loadSavedFolderHandles(): Promise<StoredFolderRecord[]> {
  try {
    const db = await openDatabase();
    const records = await new Promise<StoredFolderRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredFolderRecord[]) || []);
      req.onerror = () => reject(req.error ?? new Error("Failed to load saved folders"));
    });
    db.close();
    return records.sort((a, b) => a.addedAt - b.addedAt);
  } catch {
    return [];
  }
}

export async function removeSavedFolderHandle(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to remove folder handle"));
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}

export async function queryReadPermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const handleWithPerms = handle as FileSystemDirectoryHandle & {
    queryPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
  };
  if (typeof handleWithPerms.queryPermission !== "function") {
    return true;
  }
  const state = await handleWithPerms.queryPermission({ mode: "read" });
  return state === "granted";
}

export async function requestReadPermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const handleWithPerms = handle as FileSystemDirectoryHandle & {
    requestPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
  };
  if (typeof handleWithPerms.requestPermission !== "function") {
    return true;
  }
  const state = await handleWithPerms.requestPermission({ mode: "read" });
  return state === "granted";
}

export async function scanDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  folderId: string,
  folderName: string,
  prefix = ""
): Promise<LocalDocFile[]> {
  const results: LocalDocFile[] = [];
  const entries = (dirHandle as unknown as AsyncIterable<[string, FileSystemHandle]>);

  for await (const [name, entry] of entries) {
    if (entry.kind === "directory") {
      if (SKIP_DIRS.has(name)) continue;
      const nextPrefix = prefix ? `${prefix}/${name}` : name;
      const nested = await scanDirectoryHandle(
        entry as FileSystemDirectoryHandle,
        folderId,
        folderName,
        nextPrefix
      );
      results.push(...nested);
    } else if (entry.kind === "file" && isMarkdownFile(name)) {
      const fileHandle = entry as FileSystemFileHandle;
      const file = await fileHandle.getFile();
      const relativePath = prefix ? `${prefix}/${name}` : name;
      results.push({
        id: `${folderId}::${relativePath}`,
        folderId,
        folderName,
        name,
        relativePath,
        subPath: prefix,
        size: file.size,
        lastModified: file.lastModified,
        fileHandle,
      });
    }
  }

  return results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

export async function readLocalDocContent(doc: LocalDocFile): Promise<string> {
  if (doc.fileHandle) {
    const file = await doc.fileHandle.getFile();
    return await file.text();
  }
  if (doc.rawFile) {
    return await doc.rawFile.text();
  }
  return doc.content ?? "";
}

export function buildFolderFromInputFiles(fileList: FileList): LocalDocFolder | null {
  const filesArray = Array.from(fileList);
  if (filesArray.length === 0) return null;

  const firstRel = filesArray[0].webkitRelativePath || filesArray[0].name;
  const rootName = firstRel.includes("/") ? firstRel.split("/")[0] : "Selected Folder";
  const folderId = `input-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const mdFiles: LocalDocFile[] = [];
  for (const file of filesArray) {
    const rel = file.webkitRelativePath || file.name;
    const parts = rel.split("/");
    const withoutRoot = parts.length > 1 ? parts.slice(1).join("/") : rel;
    if (parts.some((segment) => SKIP_DIRS.has(segment))) continue;
    if (!isMarkdownFile(file.name)) continue;

    const lastSlash = withoutRoot.lastIndexOf("/");
    const subPath = lastSlash >= 0 ? withoutRoot.slice(0, lastSlash) : "";

    mdFiles.push({
      id: `${folderId}::${withoutRoot}`,
      folderId,
      folderName: rootName,
      name: file.name,
      relativePath: withoutRoot,
      subPath,
      size: file.size,
      lastModified: file.lastModified,
      rawFile: file,
    });
  }

  mdFiles.sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  return {
    id: folderId,
    name: rootName,
    source: "input-fallback",
    needsPermission: false,
    isLoading: false,
    files: mdFiles,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractDocTitle(filename: string, markdownContent?: string): string {
  if (markdownContent) {
    const match = markdownContent.match(/^#\s+(.+)$/m);
    if (match && match[1]?.trim()) {
      return match[1].trim();
    }
  }
  return filename.replace(/\.(md|markdown)$/i, "");
}
