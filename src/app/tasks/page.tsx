"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { tasksApi, Task, TaskSubtask, TaskActivity, userApi, UserProfile } from "../../services/api";
import { useAuthStore } from "../../stores/auth";
import {
  CheckCircle2,
  Circle,
  Trash2,
  Plus,
  Calendar,
  AlertCircle,
  ClipboardList,
  ArrowLeft,
  Loader2,
  Search,
  SlidersHorizontal,
  ChevronDown,
  LayoutGrid,
  List as ListIcon,
  X,
  Share2,
  MoreVertical,
  Check,
  CheckSquare,
  Clock,
  User,
  Flag,
  TrendingUp,
  AlertTriangle,
  GitPullRequest,
  Sparkles,
  ArrowRight,
  Archive,
  Eye,
  Copy,
  FileText,
  Folder,
  FolderPlus
} from "lucide-react";
import { toast, confirmAction, getErrorMessage, PageLoading, ErrorState, EmptyState } from "../../components/ui/feedback";

function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type ColumnStatus = "backlog" | "todo" | "in_progress" | "review" | "done";

const COLUMNS: { id: ColumnStatus; label: string; dotColor: string; limit?: number }[] = [
  { id: "todo", label: "TODO", dotColor: "bg-sky-400" },
  { id: "in_progress", label: "IN PROGRESS", dotColor: "bg-emerald-400", limit: 5 },
  { id: "review", label: "REVIEW", dotColor: "bg-amber-400" },
  { id: "done", label: "DONE", dotColor: "bg-emerald-500" },
];

const INITIAL_DEMO_TASKS: Task[] = [
  {
    id: "task-1081",
    title: "Reasoncodes audit & validation",
    description: "Audit reason code mapping across system microservices and ensure schema parity.",
    category: "SYSTEM",
    project: "Core Platform",
    priority: "Low",
    status: "todo",
    completed: false,
    assignee: "Admin",
    due_date: "2026-10-28",
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    subtasks: [
      { id: "st-1", title: "Map error reason codes", completed: true },
      { id: "st-2", title: "Add backend validation tests", completed: false }
    ],
    activity: [
      { id: "act-1", user: "admin", action: "created task in Todo", timestamp: "1 day ago" }
    ],
    logs: []
  },
  {
    id: "task-1080",
    title: "Cluster memory reallocation for historical logs",
    description: "Reallocate memory partitions on ElasticSearch cluster for high-volume historical log indices.",
    category: "INFRA",
    project: "Infrastructure",
    priority: "Medium",
    status: "todo",
    completed: false,
    assignee: "DB Team",
    due_date: "2026-11-02",
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(),
    subtasks: [
      { id: "st-3", title: "Benchmark current query latency", completed: false },
      { id: "st-4", title: "Apply shard retention rule", completed: false },
      { id: "st-5", title: "Restart cluster worker node 3", completed: false },
      { id: "st-6", title: "Verify metrics telemetry", completed: false }
    ],
    activity: [],
    logs: []
  },
  {
    id: "task-1079",
    title: "OAuth 2.1 refresh token rotation policy setup",
    description: "Implement rolling refresh token rotation policy to invalidate compromised session tokens immediately.",
    category: "SECURITY",
    project: "Security & Auth",
    priority: "Low",
    status: "todo",
    completed: false,
    assignee: "Security",
    due_date: "2026-11-04",
    created_at: new Date(Date.now() - 3600000 * 72).toISOString(),
    subtasks: [],
    activity: [],
    logs: []
  },
  {
    id: "task-1082",
    title: "implement generation of rop values with rop formula",
    description: "Implement the Re-Order Point (ROP) recalculation batch module according to standard inventory mathematics:\n\nROP = (Daily Demand × Lead Time in Days) + Safety Stock\n\nEnsure values clamp smoothly against zero and trigger purchase requisition alerts when replenishment criteria are satisfied.",
    category: "ENGINEERING",
    project: "Wholesale Ops",
    priority: "Medium",
    status: "in_progress",
    completed: false,
    assignee: "Admin",
    due_date: "2026-10-19",
    created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    subtasks: [
      { id: "st-7", title: "Parse parameters from lead-time config table", completed: true },
      { id: "st-8", title: "Apply standard deviation safety margin", completed: true },
      { id: "st-9", title: "Unit tests for edge cases (zero demand spike)", completed: false },
      { id: "st-10", title: "Update PO modal preview endpoint payload", completed: false }
    ],
    activity: [
      { id: "act-2", user: "admin", action: "moved task to In Progress", timestamp: "1 hour ago" },
      { id: "act-3", user: "po manager", action: 'added comment: "Formula looks sound, verify lead times."', timestamp: "2 hours ago" }
    ],
    logs: []
  },
  {
    id: "task-1083",
    title: "source batch id generation logic and its endpoint",
    description: "Generate unique traceable batch identification sequences per facility warehouse and export via REST endpoint.",
    category: "BACKEND API",
    project: "Wholesale Ops",
    priority: "Medium",
    status: "todo",
    completed: false,
    assignee: "Admin",
    due_date: "2026-10-24",
    created_at: new Date(Date.now() - 3600000 * 6).toISOString(),
    subtasks: [
      { id: "st-11", title: "Create UUID v7 generator helper", completed: true },
      { id: "st-12", title: "Expose GET /api/v1/batches/next", completed: false }
    ],
    activity: [],
    logs: []
  },
  {
    id: "task-1084",
    title: "check rephishment (refilling stock) in po form",
    description: "Validate the replenishment quantity calculation auto-fill logic inside purchase order modal forms.",
    category: "INVENTORY",
    project: "Wholesale Ops",
    priority: "Medium",
    status: "todo",
    completed: false,
    assignee: "Warehouse",
    due_date: "2026-10-25",
    created_at: new Date(Date.now() - 3600000 * 8).toISOString(),
    subtasks: [
      { id: "st-13", title: "Check stock on hand vs threshold", completed: true },
      { id: "st-14", title: "Calculate shortfall quantity", completed: true },
      { id: "st-15", title: "Prefill form line items", completed: false }
    ],
    activity: [],
    logs: []
  },
  {
    id: "task-1085",
    title: "Vendor reconciliation data sync",
    description: "Automate daily reconciliation sync with 3rd party vendor ledger over SFTP connector.",
    category: "FINANCE",
    project: "Wholesale Ops",
    priority: "Urgent",
    status: "todo",
    completed: false,
    assignee: "Finance",
    due_date: "2026-10-17",
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    subtasks: [],
    activity: [],
    logs: []
  },
  {
    id: "task-1086",
    title: "as now teh debit note is raising automatically but it should be approved by the po manage r",
    description: "Debit notes were previously auto-released upon creation. Update business rules to require mandatory PO Manager signature.",
    category: "WORKFLOW",
    project: "Wholesale Ops",
    priority: "High",
    status: "in_progress",
    completed: false,
    assignee: "PO Manager",
    due_date: "2026-10-20",
    created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    subtasks: [
      { id: "st-16", title: "Add approval status enum", completed: true },
      { id: "st-17", title: "Approval button in reviewer drawer", completed: false }
    ],
    activity: [
      { id: "act-4", user: "po manager", action: "assigned to PO Manager", timestamp: "3 hours ago" }
    ],
    logs: []
  },
  {
    id: "task-1087",
    title: "check qty_avilable is population or returning correctly or not?",
    description: "Investigate QA issue where qty_available returns null for warehouse items with multiple lot numbers.",
    category: "QA / BUG",
    project: "Core Platform",
    priority: "High",
    status: "review",
    completed: false,
    assignee: "Tester",
    due_date: "2026-10-21",
    created_at: new Date(Date.now() - 3600000 * 14).toISOString(),
    subtasks: [
      { id: "st-18", title: "Reproduce bug in staging", completed: true },
      { id: "st-19", title: "Fix SQL join condition", completed: true },
      { id: "st-20", title: "Submit PR #184", completed: true }
    ],
    activity: [
      { id: "act-5", user: "qa", action: "linked PR #184", timestamp: "5 hours ago" }
    ],
    logs: []
  },
  {
    id: "task-1088",
    title: "Room expenses ledger GraphQL resolvers typing",
    description: "Add TypeScript strict schema types and GraphQL resolver definitions for expense split ledger transactions.",
    category: "API",
    project: "Core Platform",
    priority: "Medium",
    status: "review",
    completed: false,
    assignee: "Admin",
    due_date: "2026-10-22",
    created_at: new Date(Date.now() - 3600000 * 18).toISOString(),
    subtasks: [
      { id: "st-21", title: "Add schema SDL", completed: true },
      { id: "st-22", title: "Generate schema types", completed: true }
    ],
    activity: [
      { id: "act-6", user: "admin", action: "linked PR #181", timestamp: "6 hours ago" }
    ],
    logs: []
  },
  {
    id: "task-1089",
    title: "Database migration script for user sessions",
    description: "Executed PostgreSQL migration for indexing active user session tokens.",
    category: "INFRA",
    project: "Infrastructure",
    priority: "Low",
    status: "done",
    completed: true,
    assignee: "DB Team",
    due_date: "2026-10-18",
    created_at: new Date(Date.now() - 3600000 * 96).toISOString(),
    subtasks: [],
    activity: [],
    logs: []
  },
  {
    id: "task-1090",
    title: "JWT token signing key rotation schedule",
    description: "Configured automated RS256 key rotation schedule with AWS KMS / vault backend.",
    category: "AUTH",
    project: "Security & Auth",
    priority: "Low",
    status: "done",
    completed: true,
    assignee: "Admin",
    due_date: "2026-10-16",
    created_at: new Date(Date.now() - 3600000 * 120).toISOString(),
    subtasks: [],
    activity: [],
    logs: []
  },
  {
    id: "task-1091",
    title: "Habits tracker streak recalculation cron job",
    description: "Added nocturnal background worker to recalculate consecutive habit streaks at midnight UTC.",
    category: "CORE",
    project: "Core Platform",
    priority: "Low",
    status: "done",
    completed: true,
    assignee: "Habits Team",
    due_date: "2026-10-14",
    created_at: new Date(Date.now() - 3600000 * 160).toISOString(),
    subtasks: [],
    activity: [],
    logs: []
  }
];

export default function TasksPage() {
  const { name: authName, role: authRole } = useAuthStore();
  const isAdmin = (authRole || "").toLowerCase() === "admin";
  const loggedInUser = authName || (isAdmin ? "admin" : "user");
  const [usersList, setUsersList] = useState<UserProfile[]>([]);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingDrawer, setSavingDrawer] = useState(false);
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [activeScope, setActiveScope] = useState<"all" | "my">("my");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"priority" | "due_date" | "title" | "created">("priority");
  
  // Date filter states (like Notes)
  const [dateFilterMode, setDateFilterMode] = useState<"today" | "all" | "custom">("today");
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const lastFetchedKeyRef = useRef<string>("");
  
  // Slide-over Drawer State - hidden by default unless a task is clicked or + ADD TASK is pressed
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newSubtaskInput, setNewSubtaskInput] = useState("");
  
  // Projects State
  const [selectedProject, setSelectedProject] = useState<string>("Core Platform");
  const [customProjects, setCustomProjects] = useState<string[]>([]);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectInput, setNewProjectInput] = useState("");

  // Drawer form state for active/new task
  const [drawerTitle, setDrawerTitle] = useState("");
  const [drawerDesc, setDrawerDesc] = useState("");
  const [drawerStatus, setDrawerStatus] = useState<ColumnStatus>("todo");
  const [drawerPriority, setDrawerPriority] = useState<string>("Medium");
  const [drawerCategory, setDrawerCategory] = useState<string>("ENGINEERING");
  const [drawerProject, setDrawerProject] = useState<string>("General");
  const [drawerAssignee, setDrawerAssignee] = useState<string>("");
  const [drawerDueDate, setDrawerDueDate] = useState<string>("");
  const [drawerSubtasks, setDrawerSubtasks] = useState<TaskSubtask[]>([]);
  const [drawerActivity, setDrawerActivity] = useState<TaskActivity[]>([]);

  // Fetch all users for admin dropdown
  useEffect(() => {
    if (isAdmin) {
      userApi.listUsers()
        .then((users) => {
          if (users && users.length > 0) {
            setUsersList(users);
          }
        })
        .catch((err) => {
          console.warn("Failed to load users list", err);
        });
    }
  }, [isAdmin]);

  // Synchronize drawer assignee with current logged in user
  useEffect(() => {
    if (!drawerAssignee && loggedInUser) {
      setDrawerAssignee(loggedInUser);
    }
  }, [loggedInUser, drawerAssignee]);

  // Description Reader Modal State
  const [showDescModal, setShowDescModal] = useState(false);
  const [descCopied, setDescCopied] = useState(false);

  const handleCopyDesc = () => {
    if (!drawerDesc) return;
    navigator.clipboard.writeText(drawerDesc);
    setDescCopied(true);
    toast.success("Description copied to clipboard!");
    setTimeout(() => setDescCopied(false), 2000);
  };

  // Action status
  const [pendingTaskIds, setPendingTaskIds] = useState<Set<string>>(new Set());
  const [activeParticles, setActiveParticles] = useState<
    { id: number; x: number; y: number; dx: string; dy: string; color: string; size: number }[]
  >([]);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [mounted, setMounted] = useState(false);

  // Keyboard shortcut listener for Command+K / Ctrl+K & Escape
  useEffect(() => {
    setMounted(true);
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (showNewProjectModal) {
          setShowNewProjectModal(false);
        } else if (showDescModal) {
          setShowDescModal(false);
        } else if (isDrawerOpen) {
          setIsDrawerOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen, showDescModal, showNewProjectModal]);

  useEffect(() => {
    loadTasks(dateFilterMode, selectedDate);
  }, [dateFilterMode, selectedDate]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("lifeos_custom_projects");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setCustomProjects(parsed.filter((p) => p && p.trim().toLowerCase() !== "general"));
          }
        } catch (e) {}
      }
    }
    loadProjects();
  }, []);

  async function loadProjects() {
    try {
      const list = await tasksApi.listProjects();
      if (list && list.length > 0) {
        setCustomProjects((prev) =>
          Array.from(new Set([...prev, ...list])).filter((p) => p && p.trim().toLowerCase() !== "general")
        );
      }
    } catch (e) {
      // server offline or demo mode
    }
  }

  const allProjects = useMemo(() => {
    const list: string[] = [];
    tasks.forEach((t) => {
      const p = (t.project || "").trim();
      if (p && !list.some((item) => item.toLowerCase() === p.toLowerCase())) {
        list.push(p);
      }
    });
    customProjects.forEach((p) => {
      const trimmed = p.trim();
      if (trimmed && !list.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
        list.push(trimmed);
      }
    });
    // Only default to "General" if absolutely no other projects exist
    if (list.length === 0) {
      list.push("General");
    }
    return list;
  }, [tasks, customProjects]);

  // Keep selectedProject valid and synchronized
  useEffect(() => {
    if (allProjects.length > 0) {
      if (
        !selectedProject ||
        selectedProject === "all" ||
        !allProjects.some((p) => p.toLowerCase() === selectedProject.toLowerCase())
      ) {
        setSelectedProject(allProjects[0]);
      }
    }
  }, [allProjects, selectedProject]);

  const handleCreateProject = () => {
    const trimmed = newProjectInput.trim();
    if (!trimmed) {
      toast.error("Please enter a project name");
      return;
    }
    const exists = allProjects.some((p) => p.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const updated = [...customProjects, trimmed];
      setCustomProjects(updated);
      if (typeof window !== "undefined") {
        localStorage.setItem("lifeos_custom_projects", JSON.stringify(updated));
      }
    }
    setSelectedProject(trimmed);
    setDrawerProject(trimmed);
    setShowNewProjectModal(false);
    setNewProjectInput("");
    toast.success(`Project "${trimmed}" created & active!`);
  };

  async function loadTasks(targetMode = dateFilterMode, targetDate = selectedDate) {
    const dateParam = targetMode === "all" ? undefined : (targetMode === "today" ? getTodayDateString() : targetDate);
    const key = `${targetMode}|${dateParam || ""}`;
    lastFetchedKeyRef.current = key;

    setLoading(true);
    setError("");
    try {
      const data = await tasksApi.list({ date: dateParam });
      if (data && data.length > 0) {
        const mapped = data.map((t) => {
          let status: ColumnStatus = "todo";
          if (t.completed) status = "done";
          else if (t.status === "backlog" || t.status === "todo" || t.status === "in_progress" || t.status === "review" || t.status === "done") {
            status = t.status as ColumnStatus;
          } else if (t.status === "in-progress") {
            status = "in_progress";
          }
          return {
            ...t,
            status,
            category: t.category || "GENERAL",
            assignee: t.assignee || loggedInUser,
            priority: t.priority || "Medium",
            project: t.project || "General",
            subtasks: t.subtasks || [],
            activity: t.activity || []
          };
        });
        setTasks(mapped);
      } else if (Array.isArray(data)) {
        setTasks([]);
      } else {
        setTasks([]);
      }
    } catch (err: any) {
      console.warn("Failed to load tasks from server", err);
      setError(getErrorMessage(err, "Failed to load tasks from the server."));
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }

  // Audio & celebration
  const playSuccessSound = () => {
    if (typeof window === "undefined") return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880.0, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      // Audio suppressed
    }
  };

  const triggerCelebration = (e?: React.MouseEvent) => {
    playSuccessSound();
    const clickX = e ? e.clientX : window.innerWidth / 2;
    const clickY = e ? e.clientY : window.innerHeight / 2;
    const colors = ["#10b981", "#38bdf8", "#f59e0b", "#4edea3", "#a855f7"];
    const newParticles = Array.from({ length: 24 }).map((_, idx) => {
      const angle = Math.random() * Math.PI * 2;
      const distance = 40 + Math.random() * 90;
      return {
        id: Math.random() + idx,
        x: clickX,
        y: clickY,
        dx: `${Math.cos(angle) * distance}px`,
        dy: `${Math.sin(angle) * distance}px`,
        color: colors[idx % colors.length],
        size: 5 + Math.random() * 6,
      };
    });
    setActiveParticles((prev) => [...prev, ...newParticles]);
    setTimeout(() => {
      setActiveParticles((prev) => prev.filter((p) => !newParticles.find((n) => n.id === p.id)));
    }, 800);
  };

  // Open Drawer for a specific task
  const handleOpenTask = (task: Task) => {
    setIsCreatingNew(false);
    setSelectedTaskId(task.id);
    setDrawerTitle(task.title);
    setDrawerDesc(task.description || "");
    setDrawerStatus((task.status as ColumnStatus) || (task.completed ? "done" : "todo"));
    setDrawerPriority(task.priority || "Medium");
    setDrawerCategory(task.category || "ENGINEERING");
    setDrawerProject(task.project || "General");
    setDrawerAssignee(task.assignee || loggedInUser);
    setDrawerDueDate(task.due_date || "");
    setDrawerSubtasks(task.subtasks || []);
    setDrawerActivity(task.activity || []);
    setIsDrawerOpen(true);
  };

  // Open Drawer to create a new task
  const handleOpenCreateDrawer = (defaultStatus: ColumnStatus = "todo") => {
    setIsCreatingNew(true);
    setSelectedTaskId(null);
    setDrawerTitle("");
    setDrawerDesc("");
    setDrawerStatus(defaultStatus);
    setDrawerPriority("Medium");
    setDrawerCategory("ENGINEERING");
    setDrawerProject(selectedProject || "General");
    setDrawerAssignee(loggedInUser);
    setDrawerDueDate(dateFilterMode === "custom" && selectedDate ? selectedDate : getTodayDateString());
    setDrawerSubtasks([]);
    setDrawerActivity([
      {
        id: `act-${Date.now()}`,
        user: loggedInUser,
        action: "drafted new task",
        timestamp: "Just now"
      }
    ]);
    setIsDrawerOpen(true);
  };

  // Save drawer changes (Update or Create)
  const handleSaveDrawer = async () => {
    if (!drawerTitle.trim() || savingDrawer) return;

    setSavingDrawer(true);
    const formattedSubtasks = drawerSubtasks
      .filter((st) => st.title.trim())
      .map((st) => ({
        id: st.id && !st.id.startsWith("st-") ? st.id : undefined,
        title: st.title.trim(),
        completed: Boolean(st.completed),
      }));

    if (isCreatingNew) {
      try {
        const created = await tasksApi.create({
          title: drawerTitle.trim(),
          description: drawerDesc.trim(),
          due_date: drawerDueDate || undefined,
          priority: drawerPriority,
          category: drawerCategory,
          project: drawerProject,
          assignee: drawerAssignee || loggedInUser,
          status: drawerStatus,
          completed: drawerStatus === "done",
          subtasks: formattedSubtasks,
        });

        const createdMapped: Task = {
          ...created,
          status: (created.status as ColumnStatus) || drawerStatus,
          project: created.project || drawerProject,
          subtasks: created.subtasks || [],
          activity: [
            {
              id: `act-${Date.now()}`,
              user: loggedInUser,
              action: `created task in ${drawerStatus.toUpperCase()}`,
              timestamp: "Just now",
            },
          ],
        };

        setTasks((prev) => [createdMapped, ...prev]);
        toast.success("Task created with subtasks!");
        setIsDrawerOpen(false);
      } catch (e) {
        toast.error(getErrorMessage(e, "Failed to create task on the server"));
      } finally {
        setSavingDrawer(false);
      }
    } else if (selectedTaskId) {
      const isCompleted = drawerStatus === "done";
      try {
        const updated = await tasksApi.update(selectedTaskId, {
          title: drawerTitle.trim(),
          description: drawerDesc.trim(),
          due_date: drawerDueDate || undefined,
          priority: drawerPriority,
          category: drawerCategory,
          project: drawerProject,
          assignee: drawerAssignee || loggedInUser,
          status: drawerStatus,
          completed: isCompleted,
          subtasks: formattedSubtasks,
        });

        setTasks((prev) =>
          prev.map((t) =>
            t.id === selectedTaskId
              ? {
                  ...t,
                  ...updated,
                  status: (updated.status as ColumnStatus) || drawerStatus,
                  project: updated.project || drawerProject,
                  completed: isCompleted,
                  subtasks: updated.subtasks || drawerSubtasks,
                }
              : t
          )
        );
        toast.success("Task & subtasks updated!");
        setIsDrawerOpen(false);
      } catch (e) {
        toast.error(getErrorMessage(e, "Failed to update task on the server"));
      } finally {
        setSavingDrawer(false);
      }
    }
  };

  // Move task to a new status column
  const handleMoveStatus = async (taskId: string, nextStatus: ColumnStatus, e?: React.MouseEvent) => {
    const isCompleted = nextStatus === "done";
    if (isCompleted) {
      triggerCelebration(e);
    }

    const prevTasks = [...tasks];
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const updatedActivity = [
            {
              id: `act-${Date.now()}`,
              user: loggedInUser,
              action: `moved task to ${nextStatus.replace("_", " ").toUpperCase()}`,
              timestamp: "Just now"
            },
            ...(t.activity || [])
          ];
          return {
            ...t,
            status: nextStatus,
            completed: isCompleted,
            activity: updatedActivity
          };
        }
        return t;
      })
    );

    try {
      if (isCompleted) {
        await tasksApi.complete(taskId);
      } else {
        await tasksApi.update(taskId, { status: nextStatus, completed: false });
      }
      toast.success(isCompleted ? "Task completed! 🎉" : `Task moved to ${nextStatus.replace("_", " ")}`);
    } catch (e) {
      setTasks(prevTasks);
      toast.error(getErrorMessage(e, "Failed to update task status"));
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId: string) => {
    const confirmed = await confirmAction("Are you sure you want to delete this task and all its subtasks?");
    if (!confirmed) return;

    const prevTasks = [...tasks];
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (selectedTaskId === taskId) {
      setIsDrawerOpen(false);
    }
    try {
      await tasksApi.delete(taskId);
      toast.success("Task deleted successfully");
    } catch (e) {
      setTasks(prevTasks);
      toast.error(getErrorMessage(e, "Failed to delete task"));
    }
  };

  // Toggle Subtask Checklist item
  const handleToggleSubtask = async (subtaskId?: string) => {
    if (!subtaskId) return;
    const stToToggle = drawerSubtasks.find((st) => st.id === subtaskId);
    if (!stToToggle) return;
    const nextCompleted = !stToToggle.completed;
    const updated = drawerSubtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: nextCompleted } : st
    );
    setDrawerSubtasks(updated);

    if (selectedTaskId) {
      setTasks((prev) =>
        prev.map((t) => (t.id === selectedTaskId ? { ...t, subtasks: updated } : t))
      );

      // Auto-save subtask state to backend if task is existing
      if (!selectedTaskId.startsWith("task-")) {
        try {
          if (!subtaskId.startsWith("st-")) {
            await tasksApi.updateSubtask(selectedTaskId, subtaskId, { completed: nextCompleted });
          } else {
            await tasksApi.update(selectedTaskId, {
              subtasks: updated.map((s) => ({
                id: s.id && !s.id.startsWith("st-") ? s.id : undefined,
                title: s.title,
                completed: s.completed,
              })),
            });
          }
          toast.success(nextCompleted ? "Subtask completed" : "Subtask unchecked");
        } catch (e) {
          toast.error(getErrorMessage(e, "Failed to sync subtask status"));
        }
      }
    }
  };

  // Add new Subtask / Checklist item
  const handleAddSubtask = async () => {
    if (!newSubtaskInput.trim()) return;
    const title = newSubtaskInput.trim();
    const tempId = `st-${Date.now()}`;
    const newSt: TaskSubtask = {
      id: tempId,
      title,
      completed: false
    };
    const updated = [...drawerSubtasks, newSt];
    setDrawerSubtasks(updated);
    setNewSubtaskInput("");

    if (selectedTaskId) {
      setTasks((prev) =>
        prev.map((t) => (t.id === selectedTaskId ? { ...t, subtasks: updated } : t))
      );

      // Auto-save subtask to backend if it's an existing server task
      if (!selectedTaskId.startsWith("task-")) {
        try {
          const res = await tasksApi.createSubtask(selectedTaskId, { title, completed: false });
          if (res && res.id) {
            const synced = updated.map((st) => (st.id === tempId ? { ...st, id: res.id } : st));
            setDrawerSubtasks(synced);
            setTasks((prev) =>
              prev.map((t) => (t.id === selectedTaskId ? { ...t, subtasks: synced } : t))
            );
          }
          toast.success("Checklist item added");
        } catch (e) {
          toast.error(getErrorMessage(e, "Failed to sync checklist item with server"));
        }
      }
    }
  };

  // Remove Subtask / Checklist item
  const handleRemoveSubtask = async (subtaskId?: string) => {
    if (!subtaskId) return;
    const updated = drawerSubtasks.filter((st) => st.id !== subtaskId);
    setDrawerSubtasks(updated);
    if (selectedTaskId) {
      setTasks((prev) =>
        prev.map((t) => (t.id === selectedTaskId ? { ...t, subtasks: updated } : t))
      );

      // Auto-delete from backend if it's an existing server task
      if (!selectedTaskId.startsWith("task-") && !subtaskId.startsWith("st-")) {
        try {
          await tasksApi.deleteSubtask(selectedTaskId, subtaskId);
          toast.success("Checklist item deleted");
        } catch (e) {
          toast.error(getErrorMessage(e, "Failed to remove checklist item from server"));
        }
      }
    }
  };

  // Drag & Drop handlers
  const handleDragStart = (taskId: string) => {
    setDraggedTaskId(taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDropOnColumn = (targetStatus: ColumnStatus) => {
    if (!draggedTaskId) return;
    handleMoveStatus(draggedTaskId, targetStatus);
    setDraggedTaskId(null);
  };

  // Filtered & Sorted Tasks
  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        // Project filter - strictly by active project tab
        const taskProj = task.project || "General";
        if (taskProj.toLowerCase() !== selectedProject.toLowerCase()) {
          return false;
        }
        // Scope filter
        if (!isAdmin) {
          // Regular users (role is user): ONLY see tasks assigned to them
          const userIdentifier = (loggedInUser || "").toLowerCase();
          const taskAssignee = (task.assignee || "").toLowerCase();
          if (taskAssignee !== userIdentifier) {
            return false;
          }
        } else {
          // Admin:
          // Toggle controls whether admin sees only admin's assigned tasks ("my") or all tasks ("all")
          if (activeScope === "my") {
            const adminIdentifier = (loggedInUser || "admin").toLowerCase();
            const taskAssignee = (task.assignee || "").toLowerCase();
            if (taskAssignee !== adminIdentifier && taskAssignee !== "admin") {
              return false;
            }
          }
        }
        // Search query filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesTitle = task.title.toLowerCase().includes(q);
          const matchesId = task.id.toLowerCase().includes(q);
          const matchesDesc = (task.description || "").toLowerCase().includes(q);
          const matchesCategory = (task.category || "").toLowerCase().includes(q);
          const matchesProject = (task.project || "").toLowerCase().includes(q);
          if (
            !matchesTitle &&
            !matchesId &&
            !matchesDesc &&
            !matchesCategory &&
            !matchesProject
          )
            return false;
        }
        // Priority filter
        if (
          priorityFilter !== "all" &&
          task.priority?.toLowerCase() !== priorityFilter.toLowerCase()
        ) {
          return false;
        }
        // Category filter
        if (
          categoryFilter !== "all" &&
          task.category?.toLowerCase() !== categoryFilter.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "priority") {
          const pOrder: Record<string, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 };
          return (pOrder[b.priority || "Medium"] || 0) - (pOrder[a.priority || "Medium"] || 0);
        }
        if (sortBy === "due_date") {
          return (a.due_date || "9999").localeCompare(b.due_date || "9999");
        }
        if (sortBy === "title") {
          return a.title.localeCompare(b.title);
        }
        return (b.created_at || "").localeCompare(a.created_at || "");
      });
  }, [tasks, selectedProject, activeScope, searchQuery, priorityFilter, categoryFilter, sortBy, isAdmin, loggedInUser]);

  // Telemetry Matrix Calculations
  const telemetry = useMemo(() => {
    const total = filteredTasks.length;
    const backlog = filteredTasks.filter((t) => t.status === "backlog").length;
    const todo = filteredTasks.filter((t) => t.status === "todo").length;
    const inProgress = filteredTasks.filter((t) => t.status === "in_progress").length;
    const review = filteredTasks.filter((t) => t.status === "review").length;
    const done = filteredTasks.filter((t) => t.status === "done" || t.completed).length;
    const velocity = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, backlog, todo, inProgress, review, done, velocity };
  }, [filteredTasks]);

  // Priority badge styling
  const getPriorityBadgeClass = (priority?: string) => {
    switch (priority?.toLowerCase()) {
      case "urgent":
        return "bg-rose-950/40 text-rose-400 border border-rose-800/50";
      case "high":
        return "bg-rose-500/10 text-rose-400 border border-rose-500/20";
      case "medium":
        return "bg-amber-500/10 text-amber-400 border border-amber-500/20";
      case "low":
        return "bg-slate-800/50 text-slate-400 border border-slate-700/40";
      default:
        return "bg-slate-800/30 text-slate-400 border border-slate-700/30";
    }
  };

  const getSubtasksProgress = (subtasks?: TaskSubtask[]) => {
    if (!subtasks || subtasks.length === 0) return null;
    const completed = subtasks.filter((st) => st.completed).length;
    const total = subtasks.length;
    const pct = Math.round((completed / total) * 100);
    return { completed, total, pct };
  };

  if (loading && tasks.length === 0) {
    return <PageLoading message="Loading task workspace…" />;
  }

  if (error && tasks.length === 0) {
    return (
      <div className="p-8 max-w-xl mx-auto">
        <ErrorState message={error} onRetry={() => loadTasks(dateFilterMode, selectedDate)} />
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full relative select-none pb-4">
      {/* Top Ambient Glow */}
      <div className="absolute -top-10 left-1/3 w-96 h-32 bg-emerald-500/5 blur-3xl pointer-events-none rounded-full" />

      {/* Header Section */}
      <div className="flex flex-col gap-2.5 mb-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/dashboard"
              className="w-8 h-8 rounded-lg bg-[#1c1f2a] hover:bg-[#262a35] flex items-center justify-center text-slate-400 hover:text-slate-100 transition-all cursor-pointer shadow-sm border border-slate-800/60 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-100 leading-none">
                  Task Management
                </h1>
                <span className="text-[10px] font-semibold text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  SPRINT 42
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 font-normal">
                Organize and monitor tasks across active projects.
              </p>
            </div>
          </div>

          {/* Middle: Project Switcher Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-[#0a0e18] border border-slate-800/80 rounded-xl overflow-x-auto max-w-full xl:max-w-xl custom-scrollbar shrink-0">
            {/* Individual Project Tabs */}
            {allProjects.map((proj) => {
              const count = tasks.filter(
                (t) => (t.project || "General").toLowerCase() === proj.toLowerCase()
              ).length;
              const isActive = selectedProject.toLowerCase() === proj.toLowerCase();
              return (
                <button
                  key={proj}
                  type="button"
                  onClick={() => setSelectedProject(proj)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-sm shadow-emerald-500/10"
                      : "text-slate-400 hover:text-slate-200 hover:bg-[#161a29]"
                  }`}
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>{proj}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      isActive
                        ? "bg-emerald-500/25 text-emerald-300 font-bold"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {/* + Button to Create a Project */}
            <button
              type="button"
              onClick={() => {
                setNewProjectInput("");
                setShowNewProjectModal(true);
              }}
              className="p-1.5 rounded-lg bg-[#141928] hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 border border-slate-700/60 hover:border-emerald-500/40 transition-all shrink-0 cursor-pointer"
              title="Create New Project"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>

          {/* Action Cluster */}
          <div className="flex items-center gap-2 self-start xl:self-auto shrink-0">
            {/* View Switcher Tabs */}
            <div className="flex items-center p-0.5 rounded-lg bg-[#0a0e18] border border-slate-800/60 shadow-sm">
              <button
                onClick={() => setViewMode("board")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-all ${
                  viewMode === "board"
                    ? "bg-[#262a35] text-emerald-400 shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Board</span>
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-all ${
                  viewMode === "list"
                    ? "bg-[#262a35] text-emerald-400 shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ListIcon className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
            </div>

            {/* Add Task Primary CTA Button */}
            <button
              onClick={() => handleOpenCreateDrawer("todo")}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold shadow-[0_0_18px_rgba(16,185,129,0.25)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer text-xs tracking-wider uppercase"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Counts & Toolbar (Visible only in List view) */}
      {viewMode === "list" && (
        <>
          {/* Linear style telemetry strip */}
          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#0a0e18] border border-slate-800/60 shadow-sm overflow-x-auto gap-4 mb-4">
            <div className="flex items-center gap-3.5 text-slate-400 overflow-x-auto whitespace-nowrap">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">TOTAL</span>
                <span className="text-sm font-bold text-slate-100 leading-none">{telemetry.total}</span>
              </div>
              <div className="w-1 h-3 bg-slate-800 shrink-0 rounded-full" />
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                <span className="text-[11px] font-medium text-slate-400">Todo</span>
                <span className="text-sm font-bold text-slate-100 leading-none">{telemetry.todo}</span>
              </div>
              <div className="w-1 h-3 bg-slate-800 shrink-0 rounded-full" />
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[11px] font-medium text-emerald-400 font-semibold">In Progress</span>
                <span className="text-sm font-bold text-emerald-400 leading-none">{telemetry.inProgress}</span>
              </div>
              <div className="w-1 h-3 bg-slate-800 shrink-0 rounded-full" />
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-[11px] font-medium text-slate-400">Review</span>
                <span className="text-sm font-bold text-slate-100 leading-none">{telemetry.review}</span>
              </div>
              <div className="w-1 h-3 bg-slate-800 shrink-0 rounded-full" />
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-[11px] font-medium text-slate-400">Done</span>
                <span className="text-sm font-bold text-slate-100 leading-none">{telemetry.done}</span>
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 text-slate-400 text-xs">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  Velocity:{" "}
                  <strong className="text-slate-100 font-bold">{telemetry.velocity}%</strong> completion
                </span>
              </div>
            </div>
          </div>

          {/* Filter & Operational Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
            {/* Left Filter Cluster */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Scope Pill */}
              {isAdmin ? (
                <div className="flex items-center p-0.5 rounded-lg bg-[#0a0e18] border border-slate-800/60 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setActiveScope("my")}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      activeScope === "my"
                        ? "bg-[#262a35] text-slate-100 shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    title="Show tasks assigned to me"
                  >
                    <User className="h-3 w-3" />
                    <span>My Tasks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveScope("all")}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      activeScope === "all"
                        ? "bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                    title="Admin Toggle: Show all tasks across all users"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>All Tasks</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0a0e18] border border-slate-800/60 text-xs font-medium text-slate-300">
                  <User className="h-3 w-3 text-emerald-400" />
                  <span>My Assigned Tasks</span>
                </div>
              )}

              {/* Date Filter: Today / All / Custom Date (like Notes) */}
              <div className="flex items-center gap-1.5 bg-[#0a0e18] border border-slate-800/60 rounded-xl p-1 shadow-sm">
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
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                    title="Filter tasks for today"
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
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                    title="Show tasks from all dates"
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

              {/* Quick Search Input */}
              <div className="relative flex items-center">
                <Search className="absolute left-2.5 text-slate-400 h-3.5 w-3.5 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter tasks by name or id..."
                  className="bg-[#0a0e18] border border-slate-800/60 text-slate-200 placeholder:text-slate-500 text-xs pl-8 pr-11 py-1.5 rounded-lg focus:outline-none focus:border-emerald-500/40 w-52 sm:w-60 shadow-sm transition-all"
                />
                <span className="absolute right-2 px-1 py-0.5 rounded bg-[#262a35] text-slate-400 text-[9px] font-mono leading-none pointer-events-none">
                  ⌘K
                </span>
              </div>

              {/* Priority Filter */}
              <div className="relative">
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="appearance-none flex items-center gap-1 pl-7 pr-6 py-1.5 rounded-lg bg-[#0a0e18] hover:bg-[#1c1f2a] border border-slate-800/60 text-slate-300 font-semibold text-xs shadow-sm transition-colors cursor-pointer focus:outline-none"
                >
                  <option value="all">Priority: All</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <Flag className="h-3.5 w-3.5 text-amber-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <ChevronDown className="h-3 w-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Category Filter */}
              <div className="relative">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="appearance-none flex items-center gap-1 pl-7 pr-6 py-1.5 rounded-lg bg-[#0a0e18] hover:bg-[#1c1f2a] border border-slate-800/60 text-slate-300 font-semibold text-xs shadow-sm transition-colors cursor-pointer focus:outline-none"
                >
                  <option value="all">Category: All</option>
                  <option value="engineering">Engineering</option>
                  <option value="backend api">Backend API</option>
                  <option value="inventory">Inventory</option>
                  <option value="finance">Finance</option>
                  <option value="workflow">Workflow</option>
                  <option value="infra">Infra</option>
                  <option value="security">Security</option>
                  <option value="qa / bug">QA / Bug</option>
                </select>
                <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <ChevronDown className="h-3 w-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Right Controls: Sort */}
            <div className="flex items-center gap-2">
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="appearance-none flex items-center gap-1 pl-7 pr-6 py-1.5 rounded-lg bg-[#0a0e18] hover:bg-[#1c1f2a] border border-slate-800/60 text-slate-300 font-semibold text-xs shadow-sm transition-colors cursor-pointer focus:outline-none"
                >
                  <option value="priority">Sort: Priority</option>
                  <option value="due_date">Sort: Due Date</option>
                  <option value="title">Sort: Title</option>
                  <option value="created">Sort: Created</option>
                </select>
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <ChevronDown className="h-3 w-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </>
      )}

      {/* VIEW: KANBAN BOARD (Edge-to-edge full width layout) */}
      {viewMode === "board" && (
        <div className="w-full overflow-x-auto pt-2 pb-2">
          {filteredTasks.length === 0 && !loading && (
            <div className="w-full bg-[#0a0e18]/80 border border-slate-800/80 rounded-xl p-5 text-center text-slate-400 mb-3 flex flex-col items-center justify-center gap-1.5">
              <ClipboardList className="h-6 w-6 text-slate-600" />
              <p className="text-xs font-medium text-slate-400">
                {tasks.length === 0
                  ? `No tasks found${dateFilterMode === "today" ? " for today." : dateFilterMode === "custom" ? ` on ${selectedDate}.` : "."}`
                  : "No tasks match the active filters."}
              </p>
              {dateFilterMode !== "all" && (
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
          <div className="grid grid-flow-col auto-cols-[minmax(260px,1fr)] gap-3 min-h-[540px] items-stretch w-full">
            {COLUMNS.map((col) => {
              const columnTasks = filteredTasks.filter((t) => (t.status || "todo") === col.id);
              const isInProgress = col.id === "in_progress";

              return (
                <div
                  key={col.id}
                  onDragOver={handleDragOver}
                  onDrop={() => handleDropOnColumn(col.id)}
                  className={`flex flex-col bg-[#0a0e18] rounded-xl p-2.5 shadow-sm border ${
                    isInProgress ? "border-emerald-500/30 ring-1 ring-emerald-500/20" : "border-slate-800/60"
                  } h-[calc(100vh-210px)] min-h-[520px] w-full`}
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between px-1 py-1 mb-2 shrink-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${col.dotColor} ${
                          isInProgress ? "animate-pulse" : ""
                        }`}
                      />
                      <span className="font-bold text-slate-200 tracking-tight uppercase text-xs">
                        {col.label}
                      </span>
                      {isInProgress ? (
                        <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/10 font-bold text-[10px] text-emerald-400">
                          {columnTasks.length} / {col.limit} WIP
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#1c1f2a] font-semibold text-[10px] text-slate-400">
                          {columnTasks.length}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenCreateDrawer(col.id)}
                        className="p-1 rounded hover:bg-[#1c1f2a] text-slate-400 hover:text-slate-200 transition-colors"
                        title={`Add task to ${col.label}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        className="p-1 rounded hover:bg-[#1c1f2a] text-slate-400 hover:text-slate-200 transition-colors"
                        title="Column options"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Task List (Smooth scrollable card list for infinite tasks) */}
                  <div className="flex-1 flex flex-col gap-2 overflow-y-auto overflow-x-hidden pr-1.5 kanban-scrollable min-h-0">
                    {columnTasks.map((task) => {
                      const stProg = getSubtasksProgress(task.subtasks);
                      const isOverdue =
                        task.due_date &&
                        new Date(task.due_date) < new Date(new Date().toDateString()) &&
                        !task.completed;

                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={() => handleDragStart(task.id)}
                          onClick={() => handleOpenTask(task)}
                          className={`p-3 rounded-lg bg-[#171b26] hover:bg-[#1c1f2a] border border-slate-800/60 cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-all flex flex-col gap-2 group relative overflow-hidden shrink-0 ${
                            task.completed ? "opacity-75" : ""
                          }`}
                        >
                          {/* Active highlight strip on card */}
                          {isInProgress && (
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-400" />
                          )}

                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#262a35] text-slate-300">
                                {task.category || "TASK"}
                              </span>
                              {task.project && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                  <Folder className="w-2.5 h-2.5" />
                                  {task.project}
                                </span>
                              )}
                            </div>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider shrink-0 ${getPriorityBadgeClass(
                                task.priority
                              )}`}
                            >
                              {task.priority || "MEDIUM"}
                            </span>
                          </div>

                          <h4
                            className={`font-semibold text-xs tracking-normal transition-colors line-clamp-2 ${
                              task.completed
                                ? "line-through text-slate-500"
                                : "text-slate-100 group-hover:text-emerald-400"
                            }`}
                          >
                            {task.title}
                          </h4>

                          {/* Subtasks Progress Mini Bar if any */}
                          {stProg && (
                            <div className="flex flex-col gap-1 w-full pt-0.5">
                              <div className="flex justify-between items-center text-[10px] text-slate-400 font-medium">
                                <span>Subtasks</span>
                                <span className="text-emerald-400 font-bold">
                                  {stProg.completed}/{stProg.total} ({stProg.pct}%)
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#0a0e18] overflow-hidden">
                                <div
                                  className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                                  style={{ width: `${stProg.pct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Card Footer: Due Date / Assignee Avatar */}
                          <div className="flex items-center justify-between text-slate-400 text-xs pt-1 border-t border-slate-800/40">
                            <div className="flex items-center gap-1.5">
                              {isOverdue ? (
                                <div className="flex items-center gap-1 text-rose-400 text-[10px] font-semibold">
                                  <AlertTriangle className="h-3 w-3" />
                                  <span>Overdue</span>
                                </div>
                              ) : task.completed ? (
                                <div className="flex items-center gap-1 text-emerald-400 text-[10px]">
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>Done</span>
                                </div>
                              ) : task.due_date ? (
                                <div className="flex items-center gap-1 text-[10px]">
                                  <Calendar className="h-3 w-3 text-slate-400" />
                                  <span>{task.due_date}</span>
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-500">No deadline</span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <div
                                className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-[9px] font-bold"
                                title={`Assign to: ${task.assignee || loggedInUser}`}
                              >
                                {(task.assignee || loggedInUser || "A").slice(0, 2).toUpperCase()}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Visual Dropzone Target for In Progress column */}
                    {isInProgress && draggedTaskId && (
                      <div className="p-3 rounded-lg border-2 border-dashed border-emerald-500/30 bg-emerald-500/5 flex items-center justify-center text-emerald-400/80 text-xs font-semibold gap-1.5 py-4 animate-pulse">
                        <Sparkles className="h-4 w-4" />
                        <span>Drop task here to set In Progress</span>
                      </div>
                    )}
                  </div>

                  {/* Add Task Quick Button */}
                  <button
                    onClick={() => handleOpenCreateDrawer(col.id)}
                    className="mt-2 w-full py-1.5 flex items-center justify-center gap-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#171b26] text-xs font-semibold transition-colors shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add task</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW: LIST VIEW */}
      {viewMode === "list" && (
        <div className="w-full bg-[#0a0e18] border border-slate-800/60 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#171b26] text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4 w-10">Done</th>
                  <th className="py-3 px-4">Task Name</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Subtasks</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Assign To</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredTasks.map((task) => {
                  const stProg = getSubtasksProgress(task.subtasks);
                  const isCompleted = task.status === "done" || task.completed;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => handleOpenTask(task)}
                      className="hover:bg-[#1c1f2a]/60 cursor-pointer transition-colors group"
                    >
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) =>
                            handleMoveStatus(task.id, isCompleted ? "todo" : "done", e)
                          }
                          className="text-slate-500 hover:text-emerald-400 transition-colors"
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                          ) : (
                            <Circle className="h-4.5 w-4.5" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-200 group-hover:text-emerald-400 transition-colors">
                        <div className="flex flex-col">
                          <span className={isCompleted ? "line-through text-slate-500" : ""}>
                            {task.title}
                          </span>
                          {task.description && (
                            <span className="text-[11px] text-slate-500 line-clamp-1">
                              {task.description}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                          <Folder className="w-3 h-3 shrink-0" />
                          <span>{task.project || "General"}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#262a35] text-slate-300">
                          {task.status?.replace("_", " ") || "TODO"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${getPriorityBadgeClass(
                            task.priority
                          )}`}
                        >
                          {task.priority || "MEDIUM"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400 font-semibold text-[11px]">
                        {task.category || "GENERAL"}
                      </td>
                      <td className="py-3 px-4">
                        {stProg ? (
                          <span className="text-[11px] font-semibold text-emerald-400">
                            {stProg.completed}/{stProg.total}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                        {task.due_date || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center text-[10px] font-bold">
                            {(task.assignee || loggedInUser || "A").slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-slate-300 text-[11px]">
                            {task.assignee || loggedInUser}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 rounded hover:bg-rose-950/30 text-slate-500 hover:text-rose-400 transition-colors"
                          title="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredTasks.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500 text-xs font-semibold">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <ClipboardList className="h-8 w-8 text-slate-600 mb-1" />
                        <p>
                          {tasks.length === 0
                            ? `No tasks found${dateFilterMode === "today" ? " for today." : dateFilterMode === "custom" ? ` on ${selectedDate}.` : "."}`
                            : "No tasks match the active filters."}
                        </p>
                        {dateFilterMode !== "all" && (
                          <button
                            type="button"
                            onClick={() => setDateFilterMode("all")}
                            className="text-[11px] text-emerald-400 hover:text-emerald-300 underline uppercase tracking-wider font-bold mt-1"
                          >
                            View All Dates
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Active Particles Celebration Overlay */}
      {activeParticles.map((p) => (
        <div
          key={p.id}
          className="animate-particle"
          style={
            {
              left: p.x,
              top: p.y,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: p.color,
              "--dx": p.dx,
              "--dy": p.dy,
            } as React.CSSProperties
          }
        />
      ))}

      {/* PORTALED SLIDE-OVER DRAWER (Rendered directly to document.body for true full-length edge-to-edge top to bottom) */}
      {mounted &&
        createPortal(
          <>
            {/* Backdrop: Click outside to close drawer */}
            {isDrawerOpen && (
              <div
                onClick={() => setIsDrawerOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[9998] transition-opacity duration-300"
              />
            )}

            {/* SLIDE-OVER DRAWER */}
            <aside
              className={`fixed top-0 right-0 w-[460px] max-w-[95vw] h-screen h-[100dvh] bg-[#171b26] border-l border-slate-800 shadow-[-20px_0_50px_rgba(0,0,0,0.85)] z-[9999] flex flex-col transition-all duration-300 ease-out ${
                isDrawerOpen
                  ? "translate-x-0 opacity-100 visible pointer-events-auto"
                  : "translate-x-full opacity-0 invisible pointer-events-none"
              }`}
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-5 py-4 bg-[#0a0e18] border-b border-slate-800/80 shrink-0">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {isCreatingNew ? "NEW TASK" : selectedTaskId ? selectedTaskId.toUpperCase() : "TASK-1082"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      if (navigator.clipboard && selectedTaskId) {
                        navigator.clipboard.writeText(window.location.href);
                      }
                    }}
                    className="p-1.5 rounded-lg hover:bg-[#1c1f2a] text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
                    title="Share link"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-[#1c1f2a] text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
                    title="Close drawer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4 custom-scrollbar">
                {/* Title Editor */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Title
                  </label>
                  <input
                    type="text"
                    value={drawerTitle}
                    onChange={(e) => setDrawerTitle(e.target.value)}
                    placeholder="Task title..."
                    className="w-full text-base sm:text-lg font-bold text-slate-100 bg-transparent border-b border-transparent hover:border-slate-700 focus:border-emerald-500 focus:outline-none transition-colors py-1"
                  />
                  <div className="text-[11px] text-slate-400">
                    Created by <strong className="text-slate-200">{loggedInUser}</strong> · Sprint 42
                  </div>
                </div>

                {/* Quick Metadata Grid */}
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#0a0e18] border border-slate-800/60">
                  {/* Status Selector */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      STATUS
                    </span>
                    <div className="relative">
                      <select
                        value={drawerStatus}
                        onChange={(e) => setDrawerStatus(e.target.value as ColumnStatus)}
                        className="appearance-none w-full flex items-center justify-between pl-3 pr-6 py-1.5 rounded bg-[#1c1f2a] text-emerald-400 font-semibold text-xs border border-emerald-500/20 focus:outline-none cursor-pointer"
                      >
                        <option value="todo">Todo</option>
                        <option value="in_progress">In Progress</option>
                        <option value="review">Review</option>
                        <option value="done">Done</option>
                      </select>
                      <ChevronDown className="h-3 w-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Priority Selector */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      PRIORITY
                    </span>
                    <div className="relative">
                      <select
                        value={drawerPriority}
                        onChange={(e) => setDrawerPriority(e.target.value)}
                        className="appearance-none w-full flex items-center justify-between pl-3 pr-6 py-1.5 rounded bg-[#1c1f2a] text-amber-400 font-semibold text-xs border border-amber-500/20 focus:outline-none cursor-pointer"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Urgent">Urgent</option>
                      </select>
                      <ChevronDown className="h-3 w-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Project Selector */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                      <Folder className="w-3 h-3 text-emerald-400" />
                      PROJECT
                    </span>
                    <div className="relative">
                      <select
                        value={drawerProject}
                        onChange={(e) => setDrawerProject(e.target.value)}
                        className="appearance-none w-full flex items-center justify-between pl-3 pr-6 py-1.5 rounded bg-[#1c1f2a] text-emerald-400 font-semibold text-xs border border-emerald-500/20 focus:outline-none cursor-pointer"
                      >
                        {allProjects.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                        {!allProjects.includes(drawerProject) && drawerProject && (
                          <option value={drawerProject}>{drawerProject}</option>
                        )}
                      </select>
                      <ChevronDown className="h-3 w-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Category Selector */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      CATEGORY
                    </span>
                    <div className="relative">
                      <select
                        value={drawerCategory}
                        onChange={(e) => setDrawerCategory(e.target.value)}
                        className="appearance-none w-full flex items-center justify-between pl-3 pr-6 py-1.5 rounded bg-[#1c1f2a] text-slate-300 font-semibold text-xs border border-slate-700/60 focus:outline-none cursor-pointer"
                      >
                        <option value="ENGINEERING">ENGINEERING</option>
                        <option value="SYSTEM">SYSTEM</option>
                        <option value="DATA">DATA</option>
                        <option value="GENERAL">GENERAL</option>
                        <option value="OPS">OPS</option>
                      </select>
                      <ChevronDown className="h-3 w-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Assign To */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      ASSIGN TO
                    </span>
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#1c1f2a] border border-slate-700/50">
                      <div className="w-5 h-5 rounded-full bg-emerald-500 text-[#05060f] flex items-center justify-center font-bold text-[10px] shrink-0">
                        {(drawerAssignee || loggedInUser || "U").slice(0, 1).toUpperCase()}
                      </div>
                      {isAdmin ? (
                        <div className="relative w-full">
                          <select
                            value={drawerAssignee || loggedInUser}
                            onChange={(e) => setDrawerAssignee(e.target.value)}
                            className="bg-transparent text-xs text-slate-200 focus:outline-none w-full font-medium cursor-pointer appearance-none pr-6"
                          >
                            {/* If drawerAssignee is set and not found in usersList, keep it as an option */}
                            {drawerAssignee &&
                              !usersList.some((u) => u.name?.toLowerCase() === drawerAssignee.toLowerCase()) && (
                                <option value={drawerAssignee} className="bg-[#1c1f2a] text-slate-200">
                                  {drawerAssignee}
                                </option>
                              )}
                            {usersList.length > 0 ? (
                              usersList.map((u) => (
                                <option key={u.id} value={u.name} className="bg-[#1c1f2a] text-slate-200">
                                  {u.name} ({u.role})
                                </option>
                              ))
                            ) : (
                              <>
                                <option value={loggedInUser} className="bg-[#1c1f2a] text-slate-200">
                                  {loggedInUser}
                                </option>
                                <option value="admin" className="bg-[#1c1f2a] text-slate-200">
                                  admin (admin)
                                </option>
                                <option value="user" className="bg-[#1c1f2a] text-slate-200">
                                  user (user)
                                </option>
                              </>
                            )}
                          </select>
                          <ChevronDown className="h-3 w-3 text-slate-400 absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      ) : (
                        <span className="text-xs text-slate-200 font-medium py-0.5 truncate">
                          {drawerAssignee || loggedInUser}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Due Date */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      DUE DATE
                    </span>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1c1f2a] text-emerald-400 text-xs border border-slate-700/50">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <input
                        type="date"
                        value={drawerDueDate}
                        onChange={(e) => setDrawerDueDate(e.target.value)}
                        className="bg-transparent text-xs text-slate-200 focus:outline-none w-full cursor-pointer font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* Description Block */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      DESCRIPTION
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowDescModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-[11px] font-semibold transition-all border border-emerald-500/25 hover:border-emerald-500/40 cursor-pointer shadow-sm shadow-emerald-500/10"
                      title="Open full description reader in popup"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Read</span>
                    </button>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0a0e18] border border-slate-800/80 text-slate-200 text-xs space-y-2 focus-within:border-emerald-500/40 focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all">
                    <textarea
                      value={drawerDesc}
                      onChange={(e) => setDrawerDesc(e.target.value)}
                      placeholder="Add rich description, technical specs, or execution notes..."
                      rows={3}
                      className="w-full bg-transparent border-0 text-slate-200 placeholder:text-slate-500 focus:outline-none resize-y min-h-[72px] sm:min-h-[80px] text-xs leading-relaxed font-mono"
                    />
                    {drawerDesc.includes("ROP =") && (
                      <div className="p-2.5 rounded bg-[#1c1f2a] font-mono text-xs text-emerald-400 border border-emerald-500/20 select-text">
                        ROP = (Daily Demand × Lead Time in Days) + Safety Stock
                      </div>
                    )}
                  </div>
                </div>

                {/* Subtasks / Interactive Checklist */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        CHECKLIST
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-slate-800/90 text-emerald-400 text-[10px] font-mono font-semibold border border-slate-700/60">
                        {drawerSubtasks.filter((st) => st.completed).length}/{drawerSubtasks.length}
                      </span>
                    </div>
                    {drawerSubtasks.length > 0 && (
                      <span className="text-[10px] font-mono text-slate-400">
                        {Math.round(
                          (drawerSubtasks.filter((st) => st.completed).length /
                            drawerSubtasks.length) *
                            100
                        )}% done
                      </span>
                    )}
                  </div>

                  {/* Checklist Progress Bar */}
                  {drawerSubtasks.length > 0 && (
                    <div className="w-full h-1 bg-slate-800/80 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-300"
                        style={{
                          width: `${
                            Math.round(
                              (drawerSubtasks.filter((st) => st.completed).length /
                                drawerSubtasks.length) *
                                100
                            ) || 0
                          }%`
                        }}
                      />
                    </div>
                  )}

                  {/* Checklist items list */}
                  <div className="space-y-1.5 mt-0.5">
                    {drawerSubtasks.map((st) => (
                      <div
                        key={st.id}
                        className={`group flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg border transition-all ${
                          st.completed
                            ? "bg-[#070a14]/60 border-slate-800/40 opacity-75"
                            : "bg-[#0b0f1d] border-slate-800/80 hover:border-slate-700/80 hover:bg-[#101526]"
                        }`}
                      >
                        <div
                          onClick={() => handleToggleSubtask(st.id)}
                          className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 select-none"
                        >
                          <div
                            className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-all ${
                              st.completed
                                ? "bg-emerald-500 border border-emerald-400 text-[#05060f] shadow-sm shadow-emerald-500/20"
                                : "border border-slate-600 group-hover:border-emerald-400/70 bg-[#14192b]"
                            }`}
                          >
                            {st.completed && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span
                            className={`text-xs leading-relaxed truncate transition-all ${
                              st.completed
                                ? "line-through text-slate-500"
                                : "text-slate-200 group-hover:text-white"
                            }`}
                          >
                            {st.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubtask(st.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-400 transition-all cursor-pointer shrink-0"
                          title="Delete checklist item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    {/* Add item integrated input group */}
                    <div className="flex items-center gap-1.5 p-1 bg-[#090d19] border border-slate-800/90 rounded-lg focus-within:border-emerald-500/50 focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all mt-1">
                      <div className="pl-2.5 text-slate-500">
                        <Plus className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        value={newSubtaskInput}
                        onChange={(e) => setNewSubtaskInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSubtask();
                          }
                        }}
                        placeholder="Add checklist item (press Enter)..."
                        className="flex-1 bg-transparent border-0 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none py-1"
                      />
                      <button
                        type="button"
                        onClick={handleAddSubtask}
                        disabled={!newSubtaskInput.trim()}
                        className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-30 disabled:hover:bg-emerald-500 text-[#05060f] font-semibold rounded-md text-xs transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* Recent Activity Stream */}
                <div className="flex flex-col gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    RECENT ACTIVITY
                  </span>
                  <div className="flex flex-col gap-2 p-3 rounded-xl bg-[#0a0e18] border border-slate-800/60">
                    {drawerActivity.length > 0 ? (
                      drawerActivity.map((act) => (
                        <div key={act.id} className="flex items-start gap-2.5 text-xs">
                          <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 border border-emerald-500/30">
                            {act.user.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-slate-300">
                              <strong className="font-semibold text-slate-200">{act.user}</strong>{" "}
                              {act.action}
                            </span>
                            <span className="text-[10px] text-slate-500">{act.timestamp}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-[11px] text-slate-500 italic">No recent activity logged.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Drawer Footer Actions */}
              <div className="p-4 bg-[#0a0e18] border-t border-slate-800/80 shrink-0 flex items-center justify-between gap-3">
                {selectedTaskId && !isCreatingNew ? (
                  <button
                    onClick={() => handleDeleteTask(selectedTaskId)}
                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors border border-rose-500/20 cursor-pointer"
                    title="Delete Task"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  {drawerStatus !== "done" && (
                    <button
                      onClick={() => {
                        const nextMap: Record<ColumnStatus, ColumnStatus> = {
                          backlog: "todo",
                          todo: "in_progress",
                          in_progress: "review",
                          review: "done",
                          done: "done"
                        };
                        setDrawerStatus(nextMap[drawerStatus]);
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#1c1f2a] hover:bg-[#262a35] text-slate-200 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Advance Stage</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    onClick={handleSaveDrawer}
                    disabled={savingDrawer || !drawerTitle.trim()}
                    className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold text-xs hover:brightness-110 transition-all flex items-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.3)] cursor-pointer disabled:opacity-50"
                  >
                    {savingDrawer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 stroke-[3]" />}
                    <span>{savingDrawer ? "Saving…" : isCreatingNew ? "Create Task" : "Save Changes"}</span>
                  </button>
                </div>
              </div>
            </aside>
          </>,
          document.body
        )}

      {/* Description Reader Modal */}
      {mounted &&
        showDescModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
            onClick={() => setShowDescModal(false)}
          >
            <div
              className="bg-[#0b0e1b] border border-slate-700/80 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl shadow-black/95 overflow-hidden relative z-[100001] animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#070914]/90">
                <div className="flex items-center gap-2.5 min-w-0 pr-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-100 truncate">
                      {drawerTitle || "Task Description"}
                    </h3>
                    <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                      Description Reader
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyDesc}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors border border-slate-700/50 cursor-pointer"
                    title="Copy description to clipboard"
                  >
                    {descCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-400" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDescModal(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto flex-1 font-mono text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap select-text selection:bg-emerald-500/30 selection:text-emerald-300 bg-[#05070e]/80">
                {drawerDesc.trim() ? (
                  drawerDesc
                ) : (
                  <span className="text-slate-500 italic font-sans">
                    No description provided for this task.
                  </span>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800 bg-[#070914]/90 text-[11px] text-slate-400">
                <span>
                  {drawerDesc
                    ? `${drawerDesc.length} characters • ${drawerDesc.split("\n").length} lines`
                    : "Empty description"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowDescModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* CREATE NEW PROJECT MODAL */}
      {mounted &&
        showNewProjectModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
            onClick={() => setShowNewProjectModal(false)}
          >
            <div
              className="bg-[#0b0e1b] border border-slate-700/80 rounded-2xl w-full max-w-md flex flex-col shadow-2xl shadow-black/95 overflow-hidden relative z-[100001] animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#070914]/90">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <FolderPlus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">
                      Create New Project
                    </h3>
                    <p className="text-[10px] text-slate-400 font-medium">
                      Categorize tasks under dedicated project boards
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 flex flex-col gap-4 bg-[#0a0e18]">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Project Name
                  </label>
                  <input
                    type="text"
                    value={newProjectInput}
                    onChange={(e) => setNewProjectInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleCreateProject();
                      }
                    }}
                    placeholder="e.g. Mobile App, Marketing Campaign, Infrastructure..."
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#141824] border border-slate-700/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all font-medium"
                  />
                </div>

                {allProjects.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Existing Projects ({allProjects.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                      {allProjects.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#141928] text-slate-300 border border-slate-800 flex items-center gap-1"
                        >
                          <Folder className="w-2.5 h-2.5 text-emerald-400/80" />
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-800 bg-[#070914]/90">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateProject}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold text-xs shadow-sm shadow-emerald-500/20 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Create Project</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
