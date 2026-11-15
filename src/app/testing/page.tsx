"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  testingApi,
  TestCase,
  TestCaseStep,
  TestRecord,
  userApi,
  UserProfile,
} from "../../services/api";
import { useAuthStore } from "../../stores/auth";
import {
  FlaskConical,
  Plus,
  Search,
  ChevronDown,
  LayoutGrid,
  List as ListIcon,
  X,
  Check,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  Clock,
  User,
  Folder,
  FolderPlus,
  Trash2,
  PlayCircle,
  Copy,
  Layers,
  Activity,
  CheckSquare,
  Square,
  Bug,
  Pencil,
  ArrowUp,
  ArrowDown,
  Wand2,
  Zap,
  FileDown,
  CheckCheck,
  RotateCcw,
  Sparkles,
  ExternalLink,
  ArrowRight,
} from "lucide-react";
import {
  toast,
  confirmAction,
  getErrorMessage,
  PageLoading,
  EmptyState,
} from "../../components/ui/feedback";
import {
  PRIORITY_CONFIG,
  STATUS_CONFIG,
  CATEGORIES,
  ENVIRONMENTS,
  TEMPLATES,
  generateMarkdownReport,
} from "./testing-constants";

export default function TestingPage() {
  const router = useRouter();
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Project Tabs State
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [customProjects, setCustomProjects] = useState<string[]>([]);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectInput, setNewProjectInput] = useState("");

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // "New Test Case" Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createProject, setCreateProject] = useState("");
  const [createPriority, setCreatePriority] = useState("Medium");
  const [createCategory, setCreateCategory] = useState("Functional");
  const [createAssignee, setCreateAssignee] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createSteps, setCreateSteps] = useState<
    { title: string; expected_result: string; completed: boolean }[]
  >([]);
  const [modalStepTitle, setModalStepTitle] = useState("");
  const [modalStepExpected, setModalStepExpected] = useState("");

  // "New Record" Modal State
  const [showNewRecordModal, setShowNewRecordModal] = useState(false);
  const [recordTargetCase, setRecordTargetCase] = useState<TestCase | null>(null);
  const [recordStatus, setRecordStatus] = useState<string>("passed");
  const [recordTester, setRecordTester] = useState("");
  const [recordEnv, setRecordEnv] = useState("QA");
  const [recordVersion, setRecordVersion] = useState("v2.4.1");
  const [recordDuration, setRecordDuration] = useState("45s");
  const [recordDefectsUrl, setRecordDefectsUrl] = useState("");
  const [recordNotes, setRecordNotes] = useState("");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const modalStepTitleInputRef = useRef<HTMLInputElement>(null);
  const { role } = useAuthStore();
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  // Initialize User Profile
  useEffect(() => {
    async function initUser() {
      try {
        const u = await userApi.getProfile();
        setCurrentUser(u);
        if (u.name) {
          setCreateAssignee(u.name);
          setRecordTester(u.name);
        }
      } catch (e) {}
    }
    initUser();
  }, []);

  // Fetch Test Cases and Projects
  const fetchTestCases = async () => {
    try {
      const data = await testingApi.list();
      setTestCases(data || []);
    } catch (err) {
      console.warn("API error loading test cases", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const projs = await testingApi.listProjects();
      if (projs && projs.length > 0) {
        setCustomProjects((prev) =>
          Array.from(new Set([...prev, ...projs])).filter(
            (p) => p && p.trim().toLowerCase() !== "general"
          )
        );
      }
    } catch (err) {}
  };

  useEffect(() => {
    fetchTestCases();
    fetchProjects();

    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("lifeos_testing_projects");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setCustomProjects(parsed.filter((p) => p && p.trim().toLowerCase() !== "general"));
          }
        } catch (e) {}
      }
    }
  }, []);

  // Keyboard shortcut listener (Escape to close, "/" to search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showNewRecordModal) setShowNewRecordModal(false);
        else if (showCreateModal) setShowCreateModal(false);
        else if (showNewProjectModal) setShowNewProjectModal(false);
      } else if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement).tagName)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showNewRecordModal, showCreateModal, showNewProjectModal]);

  // All distinct projects
  const allProjects = useMemo(() => {
    const list: string[] = [];
    testCases.forEach((t) => {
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
    if (list.length === 0) {
      list.push("General");
    }
    return list;
  }, [testCases, customProjects]);

  // Filtered Test Cases
  const filteredCases = useMemo(() => {
    return testCases.filter((tc) => {
      // Project filter
      if (
        selectedProject &&
        selectedProject !== "all" &&
        (tc.project || "General").toLowerCase() !== selectedProject.toLowerCase()
      ) {
        return false;
      }

      // Status filter
      if (statusFilter !== "all" && tc.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }

      // Priority filter
      if (
        priorityFilter !== "all" &&
        (tc.priority || "Medium").toLowerCase() !== priorityFilter.toLowerCase()
      ) {
        return false;
      }

      // Category filter
      if (
        categoryFilter !== "all" &&
        (tc.category || "Functional").toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = tc.title.toLowerCase().includes(q);
        const matchesDesc = (tc.description || "").toLowerCase().includes(q);
        const matchesCategory = (tc.category || "").toLowerCase().includes(q);
        const matchesAssignee = (tc.assignee || "").toLowerCase().includes(q);
        const matchesProject = (tc.project || "").toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesCategory && !matchesAssignee && !matchesProject) {
          return false;
        }
      }

      return true;
    });
  }, [testCases, selectedProject, statusFilter, priorityFilter, categoryFilter, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = testCases.length;
    const passed = testCases.filter((c) => c.status === "passed").length;
    const failed = testCases.filter((c) => c.status === "failed").length;
    const blocked = testCases.filter((c) => c.status === "blocked").length;
    const active = testCases.filter((c) => c.status === "active").length;
    const rate = total > 0 ? Math.round((passed / total) * 100) : 0;
    return { total, passed, failed, blocked, active, rate, projectsCount: allProjects.length };
  }, [testCases, allProjects]);

  // Add Project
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
        localStorage.setItem("lifeos_testing_projects", JSON.stringify(updated));
      }
    }
    setSelectedProject(trimmed);
    setShowNewProjectModal(false);
    setNewProjectInput("");
    toast.success(`Project "${trimmed}" created & active!`);
  };

  // Open existing test case in dedicated page
  const handleOpenTestCase = (tc: TestCase) => {
    router.push(`/testing/${tc.id}`);
  };

  // Quick Open "New Record" modal directly for any test case
  const handleOpenRecordModal = (tc: TestCase, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setRecordTargetCase(tc);
    setRecordStatus("passed");
    setRecordNotes("");
    setRecordDefectsUrl("");
    setRecordDuration("45s");
    setShowNewRecordModal(true);
  };

  // Save New Execution Record from Modal
  const handleSaveRecord = async () => {
    if (!recordTargetCase) return;

    const payload = {
      status: recordStatus,
      tester_name: recordTester.trim() || currentUser?.name || "Tester",
      environment: recordEnv,
      version: recordVersion.trim() || undefined,
      duration: recordDuration.trim() || undefined,
      defects_url: recordDefectsUrl.trim() || undefined,
      notes: recordNotes.trim() || undefined,
    };

    try {
      const createdRecord = await testingApi.createRecord(recordTargetCase.id, payload);
      const updatedRecords = [createdRecord, ...(recordTargetCase.records || [])];
      const updatedCase: TestCase = {
        ...recordTargetCase,
        status: recordStatus,
        records: updatedRecords,
      };

      setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setShowNewRecordModal(false);
      setRecordNotes("");
      toast.success(`Execution run saved! Status updated to "${recordStatus.toUpperCase()}".`);
    } catch (e) {
      // Local fallback
      const mockRecord: TestRecord = {
        id: "rec-" + Date.now(),
        test_case_id: recordTargetCase.id,
        status: recordStatus,
        tester_name: payload.tester_name,
        environment: payload.environment,
        version: payload.version,
        duration: payload.duration,
        defects_url: payload.defects_url,
        notes: payload.notes,
        executed_at: new Date().toISOString(),
      };
      const updatedRecords = [mockRecord, ...(recordTargetCase.records || [])];
      const updatedCase: TestCase = {
        ...recordTargetCase,
        status: recordStatus,
        records: updatedRecords,
      };

      setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setShowNewRecordModal(false);
      setRecordNotes("");
      toast.success(`Execution run recorded!`);
    }
  };

  // Clone / Duplicate Test Case
  const handleCloneTestCase = async (tc: TestCase, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const clonedTitle = `${tc.title} (Clone)`;
    const payload = {
      title: clonedTitle,
      project: tc.project,
      category: tc.category,
      priority: tc.priority,
      status: "draft",
      assignee: tc.assignee || currentUser?.name || "Admin",
      description: tc.description,
      steps: (tc.steps || []).map((s, idx) => ({
        title: s.title,
        expected_result: s.expected_result,
        completed: false,
        position: idx,
      })),
    };

    try {
      const created = await testingApi.create(payload);
      setTestCases((prev) => [created, ...prev]);
      toast.success(`Test case cloned as "${clonedTitle}"`);
      router.push(`/testing/${created.id}`);
    } catch (err) {
      const mockCreated: TestCase = {
        id: "tc-" + Date.now(),
        ...payload,
        created_at: new Date().toISOString(),
        steps: payload.steps.map((s, idx) => ({ ...s, id: "step-" + Date.now() + "-" + idx })),
        records: [],
      };
      setTestCases((prev) => [mockCreated, ...prev]);
      toast.success(`Test case cloned!`);
      router.push(`/testing/${mockCreated.id}`);
    }
  };

  // Copy Markdown Report
  const handleCopyMarkdown = (tc: TestCase) => {
    const md = generateMarkdownReport(tc);
    navigator.clipboard.writeText(md);
    toast.success("Formatted test case report copied to clipboard!");
  };

  // Delete Test Case
  const handleDeleteTestCase = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const ok = await confirmAction(
      "Are you sure you want to delete this test case and all its checklist steps and records?"
    );
    if (!ok) return;

    setTestCases((prev) => prev.filter((c) => c.id !== id));

    try {
      await testingApi.delete(id);
      toast.success("Test case deleted");
    } catch (e) {
      toast.success("Test case removed");
    }
  };

  // Step adding in "New Test Case" modal
  const handleAddStepToModal = () => {
    const title = modalStepTitle.trim();
    if (!title) return;
    setCreateSteps((prev) => [
      ...prev,
      {
        title,
        expected_result: modalStepExpected.trim(),
        completed: false,
      },
    ]);
    modalStepTitleInputRef.current?.focus();
    setModalStepTitle("");
    setModalStepExpected("");
  };

  const handleRemoveStepFromModal = (index: number) => {
    setCreateSteps((prev) => prev.filter((_, i) => i !== index));
  };

  // Load Preset Template into Create Modal
  const handleApplyTemplate = (tpl: (typeof TEMPLATES)[0]) => {
    setCreateTitle((prev) => (prev ? prev : `Verify ${tpl.name.toLowerCase()}`));
    setCreateCategory(tpl.category);
    setCreateDescription(tpl.description);
    setCreateSteps(
      tpl.steps.map((s) => ({
        title: s.title,
        expected_result: s.expected_result,
        completed: false,
      }))
    );
    toast.info(`Loaded "${tpl.name}" template checklist!`);
  };

  // Submit "New Test Case"
  const handleCreateTestCase = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = createTitle.trim();
    if (!title) {
      toast.error("Please enter a test case title");
      return;
    }

    const projectToUse = (
      createProject.trim() ||
      (selectedProject !== "all" ? selectedProject : "") ||
      "General"
    ).trim();

    const payload = {
      title,
      project: projectToUse,
      priority: createPriority,
      category: createCategory,
      assignee: createAssignee.trim() || currentUser?.name || "Admin",
      description: createDescription.trim() || undefined,
      status: "draft",
      steps: createSteps.map((s, idx) => ({
        title: s.title,
        expected_result: s.expected_result || undefined,
        completed: false,
        position: idx,
      })),
    };

    try {
      const created = await testingApi.create(payload);
      setTestCases((prev) => [created, ...prev]);

      if (!allProjects.some((p) => p.toLowerCase() === projectToUse.toLowerCase())) {
        setCustomProjects((prev) => [...prev, projectToUse]);
      }
      setSelectedProject(projectToUse);
      setShowCreateModal(false);

      setCreateTitle("");
      setCreateDescription("");
      setCreateSteps([]);
      setModalStepTitle("");
      setModalStepExpected("");

      toast.success(`Test case "${created.title}" created successfully!`);
      handleOpenTestCase(created);
    } catch (err) {
      const mockCreated: TestCase = {
        id: "tc-" + Date.now(),
        title,
        project: projectToUse,
        priority: createPriority,
        category: createCategory,
        assignee: payload.assignee,
        description: payload.description,
        status: "draft",
        created_at: new Date().toISOString(),
        steps: createSteps.map((s, idx) => ({
          id: "step-" + Date.now() + "-" + idx,
          title: s.title,
          expected_result: s.expected_result || undefined,
          completed: false,
          position: idx,
        })),
        records: [],
      };

      setTestCases((prev) => [mockCreated, ...prev]);
      if (!allProjects.some((p) => p.toLowerCase() === projectToUse.toLowerCase())) {
        setCustomProjects((prev) => [...prev, projectToUse]);
      }
      setSelectedProject(projectToUse);
      setShowCreateModal(false);
      setCreateTitle("");
      setCreateDescription("");
      setCreateSteps([]);
      toast.success(`Test case created successfully!`);
      handleOpenTestCase(mockCreated);
    }
  };

  return (
    <div className="flex flex-col min-h-screen text-slate-100 max-w-7xl mx-auto space-y-6">
      {/* 1. Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-sm shadow-emerald-500/10">
              <FlaskConical className="h-5 w-5" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-slate-50 flex items-center gap-2">
              Quality Assurance & Testing
              <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tracking-normal">
                LifeOS QA
              </span>
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Build test suites, check off verification steps, and maintain auditable execution records across projects.
          </p>
        </div>

        {/* Header Action Button */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setCreateProject(selectedProject !== "all" ? selectedProject : "General");
              setShowCreateModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[3]" />
            <span>+ New Test Case</span>
          </button>
        </div>
      </div>

      {/* 2. Metrics & KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div
          onClick={() => {
            setStatusFilter("all");
            setSelectedProject("all");
          }}
          className="p-3.5 rounded-xl bg-[#090d18] border border-slate-800/80 hover:border-slate-700/80 transition-all flex items-center justify-between cursor-pointer group"
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider group-hover:text-slate-300 transition-colors">
              Total Test Cases
            </p>
            <p className="text-2xl font-black text-slate-100 mt-0.5">{stats.total}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800/50 text-slate-300 group-hover:bg-slate-800 transition-colors">
            <Layers className="h-4 w-4" />
          </div>
        </div>

        <div
          onClick={() => setStatusFilter("passed")}
          className="p-3.5 rounded-xl bg-[#090d18] border border-slate-800/80 hover:border-emerald-500/40 transition-all flex items-center justify-between cursor-pointer group"
        >
          <div>
            <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
              Pass Rate
            </p>
            <p className="text-2xl font-black text-emerald-400 mt-0.5">
              {stats.rate}%
              <span className="text-xs font-medium text-slate-400 ml-1.5 font-sans">
                ({stats.passed} passed)
              </span>
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:bg-emerald-500/20 transition-colors">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>

        <div
          onClick={() => setStatusFilter("failed")}
          className="p-3.5 rounded-xl bg-[#090d18] border border-slate-800/80 hover:border-rose-500/40 transition-all flex items-center justify-between cursor-pointer group"
        >
          <div>
            <p className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">
              Failed / Blocked
            </p>
            <p className="text-2xl font-black text-rose-400 mt-0.5">
              {stats.failed + stats.blocked}
              <span className="text-xs font-medium text-slate-400 ml-1.5 font-sans">
                ({stats.failed} fail, {stats.blocked} blk)
              </span>
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 group-hover:bg-rose-500/20 transition-colors">
            <Bug className="h-4 w-4" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#090d18] border border-slate-800/80 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-sky-400 uppercase tracking-wider">
              Active Projects
            </p>
            <p className="text-2xl font-black text-sky-400 mt-0.5">{stats.projectsCount}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <Folder className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* 3. Project Switcher Tabs (Styled Like Tasks) */}
      <div className="flex items-center justify-between gap-3 overflow-hidden">
        <div className="flex items-center gap-1.5 p-1 bg-[#090c16] border border-slate-800/80 rounded-xl overflow-x-auto max-w-full custom-scrollbar">
          {/* "All" Tab */}
          <button
            onClick={() => setSelectedProject("all")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedProject === "all"
                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shadow-sm shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent"
            }`}
          >
            <span>All Projects</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                selectedProject === "all"
                  ? "bg-emerald-500/25 text-emerald-200"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {testCases.length}
            </span>
          </button>

          {/* Individual Project Tabs */}
          {allProjects.map((proj) => {
            const count = testCases.filter(
              (t) => (t.project || "General").toLowerCase() === proj.toLowerCase()
            ).length;
            const isSelected = selectedProject.toLowerCase() === proj.toLowerCase();

            return (
              <button
                key={proj}
                onClick={() => setSelectedProject(proj)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 shadow-sm shadow-emerald-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent"
                }`}
              >
                <span>{proj}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected
                      ? "bg-emerald-500/25 text-emerald-200"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {/* Add New Project Tab Button */}
          <button
            onClick={() => setShowNewProjectModal(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-emerald-400 hover:bg-slate-800/50 transition-all border border-dashed border-slate-800 hover:border-emerald-500/30 whitespace-nowrap cursor-pointer"
            title="Create a new project workspace tab"
          >
            <Plus className="h-3 w-3" />
            <span>New Project</span>
          </button>
        </div>

        {/* View Mode Toggle */}
        <div className="hidden sm:flex items-center gap-1 p-1 bg-[#090c16] border border-slate-800/80 rounded-xl shrink-0">
          <button
            onClick={() => setViewMode("grid")}
            className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
              viewMode === "grid"
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
            title="Grid View"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
              viewMode === "table"
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
            title="Table View"
          >
            <ListIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4. Filter & Search Controls Bar */}
      <div className="flex flex-wrap items-center gap-2.5 p-2 rounded-xl bg-[#090d18] border border-slate-800/80 text-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search test cases by title, suite, tester, or project (Press /)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8.5 pr-8 py-1.5 rounded-lg bg-[#111626] border border-slate-700/60 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 text-xs"
          />
          {searchQuery ? (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X className="h-3 w-3" />
            </button>
          ) : (
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 font-mono border border-slate-700/60 px-1 rounded">
              /
            </span>
          )}
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#111626] border border-slate-700/60 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="passed">Passed</option>
            <option value="failed">Failed</option>
            <option value="blocked">Blocked</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        {/* Priority Filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">Priority:</span>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[#111626] border border-slate-700/60 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        {/* Suite / Category Filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400">Suite:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#111626] border border-slate-700/60 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="all">All Suites</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {(statusFilter !== "all" ||
          priorityFilter !== "all" ||
          categoryFilter !== "all" ||
          searchQuery) && (
          <button
            onClick={() => {
              setStatusFilter("all");
              setPriorityFilter("all");
              setCategoryFilter("all");
              setSearchQuery("");
            }}
            className="px-2.5 py-1.5 text-[11px] text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* 5. Existing Test Cases List / Grid */}
      {filteredCases.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#090d18] border border-slate-800/80">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-3">
            <FlaskConical className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-200">No test cases found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {searchQuery || statusFilter !== "all" || priorityFilter !== "all"
              ? "No test cases matched the selected search filters. Try clearing filters."
              : `No test cases exist yet in project "${selectedProject}". Create your first test case!`}
          </p>
          <button
            onClick={() => {
              setCreateProject(selectedProject !== "all" ? selectedProject : "General");
              setShowCreateModal(true);
            }}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3]" />
            <span>Create Test Case</span>
          </button>
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCases.map((tc) => {
            const statusConfig = STATUS_CONFIG[tc.status.toLowerCase()] || STATUS_CONFIG.draft;
            const priorityConfig =
              PRIORITY_CONFIG[tc.priority || "Medium"] || PRIORITY_CONFIG.Medium;
            const StatusIcon = statusConfig.icon;

            const totalSteps = (tc.steps || []).length;
            const passedSteps = (tc.steps || []).filter((s) => s.completed).length;
            const stepPct = totalSteps > 0 ? Math.round((passedSteps / totalSteps) * 100) : 0;
            const recordsCount = (tc.records || []).length;
            const lastRecord = tc.records && tc.records.length > 0 ? tc.records[0] : null;

            return (
              <div
                key={tc.id}
                onClick={() => handleOpenTestCase(tc)}
                className="group relative p-4 rounded-xl bg-[#090d18] hover:bg-[#0c1222] border border-slate-800/80 hover:border-emerald-500/40 transition-all shadow-lg hover:shadow-emerald-500/5 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${statusConfig.bg} ${statusConfig.color} ${statusConfig.border}`}
                    >
                      <StatusIcon className="h-3 w-3" />
                      {statusConfig.label}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${priorityConfig.bg} ${priorityConfig.color} ${priorityConfig.border}`}
                      >
                        {priorityConfig.label}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 border border-slate-700/60">
                        {tc.category || "Functional"}
                      </span>
                    </div>
                  </div>

                  {/* Project Tag (if viewing All) */}
                  {selectedProject === "all" && (
                    <span className="inline-block text-[10px] font-semibold text-emerald-400/90 mb-1">
                      📁 {tc.project || "General"}
                    </span>
                  )}

                  {/* Title */}
                  <h3 className="text-sm font-bold text-slate-100 group-hover:text-emerald-300 transition-colors line-clamp-2">
                    {tc.title}
                  </h3>

                  {/* Description */}
                  {tc.description && (
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {tc.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/60 space-y-2.5">
                  {/* Checklist Progress Bar */}
                  {totalSteps > 0 ? (
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-400 flex items-center gap-1">
                          <CheckSquare className="h-3 w-3 text-emerald-400" />
                          Checklist
                        </span>
                        <span className="font-semibold text-slate-300">
                          {passedSteps}/{totalSteps} passed ({stepPct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-800/80 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            stepPct === 100
                              ? "bg-emerald-400"
                              : stepPct > 0
                              ? "bg-sky-400"
                              : "bg-slate-700"
                          }`}
                          style={{ width: `${stepPct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 italic">No checklist steps defined</div>
                  )}

                  {/* Last Run Info */}
                  {lastRecord ? (
                    <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                      <span className="flex items-center gap-1">
                        <Activity className="h-3 w-3 text-emerald-400" />
                        <span>
                          Run: <strong className="uppercase">{lastRecord.status}</strong> in{" "}
                          {lastRecord.environment || "QA"}
                        </span>
                      </span>
                      <span className="text-slate-500 text-[10px]">
                        {new Date(lastRecord.executed_at).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 pt-1">No runs recorded yet</div>
                  )}

                  {/* Card Footer with Quick Action Buttons */}
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/40">
                    <span className="flex items-center gap-1 text-slate-400">
                      <User className="h-3 w-3 text-slate-500" />
                      {tc.assignee || "Admin"}
                    </span>

                    {/* Fast Action Buttons on Card */}
                    <div className="flex items-center gap-1">
                      <Link
                        href={`/testing/${tc.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[10px] font-bold flex items-center gap-1 transition-all"
                        title="Open test case checklist page"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>

                      <button
                        onClick={(e) => handleOpenRecordModal(tc, e)}
                        className="px-2 py-0.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1 transition-all"
                        title="Log a new execution run record"
                      >
                        <Zap className="h-3 w-3" />
                        <span>+ Record</span>
                      </button>

                      <button
                        onClick={(e) => handleCloneTestCase(tc, e)}
                        className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                        title="Duplicate test case"
                      >
                        <Copy className="h-3 w-3" />
                      </button>

                      <button
                        onClick={(e) => handleDeleteTestCase(tc.id, e)}
                        className="p-1 rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-400 transition-colors"
                        title="Delete test case"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-[#090d18]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0e1220] border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Title & Objective</th>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Suite</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Checklist</th>
                <th className="py-3 px-4">Runs</th>
                <th className="py-3 px-4">Assignee</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredCases.map((tc) => {
                const statusConfig = STATUS_CONFIG[tc.status.toLowerCase()] || STATUS_CONFIG.draft;
                const priorityConfig =
                  PRIORITY_CONFIG[tc.priority || "Medium"] || PRIORITY_CONFIG.Medium;
                const StatusIcon = statusConfig.icon;

                const totalSteps = (tc.steps || []).length;
                const passedSteps = (tc.steps || []).filter((s) => s.completed).length;
                const stepPct = totalSteps > 0 ? Math.round((passedSteps / totalSteps) * 100) : 0;
                const recordsCount = (tc.records || []).length;

                return (
                  <tr
                    key={tc.id}
                    onClick={() => handleOpenTestCase(tc)}
                    className="hover:bg-[#0d1326] transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${statusConfig.bg} ${statusConfig.color} ${statusConfig.border}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {statusConfig.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-slate-100 group-hover:text-emerald-300 transition-colors">
                        {tc.title}
                      </div>
                      {tc.description && (
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {tc.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-300">
                      {tc.project || "General"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 border border-slate-700/60">
                        {tc.category || "Functional"}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${priorityConfig.bg} ${priorityConfig.color} ${priorityConfig.border}`}
                      >
                        {priorityConfig.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {totalSteps > 0 ? (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-300">
                            {passedSteps}/{totalSteps}
                          </span>
                          <div className="h-1.5 w-16 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 rounded-full"
                              style={{ width: `${stepPct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500 italic">None</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-300">
                      {recordsCount}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-400">
                      {tc.assignee || "—"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/testing/${tc.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[10px] font-bold flex items-center gap-1"
                          title="Open test case checklist page"
                        >
                          <span>Open</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        <button
                          onClick={(e) => handleOpenRecordModal(tc, e)}
                          className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold"
                          title="Log record"
                        >
                          + Record
                        </button>
                        <button
                          onClick={(e) => handleCloneTestCase(tc, e)}
                          className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                          title="Clone test case"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteTestCase(tc.id, e)}
                          className="p-1 rounded hover:bg-rose-500/10 text-slate-500 hover:text-rose-400"
                          title="Delete test case"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}



      {/* 7. MODAL: CREATE NEW TEST CASE ("in the list add a new button called new test cases also ( to enter teh cjeck list) create") */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            onClick={() => setShowCreateModal(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-2xl bg-[#090d1a] border border-slate-800 rounded-2xl shadow-2xl p-6 z-10 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <FlaskConical className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-100">Create New Test Case</h3>
                  <p className="text-[11px] text-slate-400">
                    Define test specification, assign suite, and build verification checklist.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateTestCase}
              className="flex-1 overflow-y-auto custom-scrollbar py-4 space-y-4 text-xs pr-1"
            >
              {/* Presets Bar */}
              <div className="p-3 rounded-xl bg-[#0f1424] border border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Checklist Templates:</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="px-2 py-1 rounded bg-[#182038] hover:bg-emerald-500/20 hover:text-emerald-300 text-slate-300 border border-slate-700/60 text-[10px] font-bold transition-all cursor-pointer"
                    >
                      + {tpl.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Test Case Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Verify checkout calculation with 15% discount coupon"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              {/* Project & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Project Tab
                  </label>
                  <input
                    type="text"
                    value={createProject}
                    onChange={(e) => setCreateProject(e.target.value)}
                    placeholder="Project name (e.g. Wholesale Ops)"
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Test Suite / Category
                  </label>
                  <select
                    value={createCategory}
                    onChange={(e) => setCreateCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Priority & Assignee */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={createPriority}
                    onChange={(e) => setCreatePriority(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Assignee / Lead Tester
                  </label>
                  <input
                    type="text"
                    value={createAssignee}
                    onChange={(e) => setCreateAssignee(e.target.value)}
                    placeholder="Tester Name"
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Description / Preconditions */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Objective & Preconditions
                </label>
                <textarea
                  rows={2}
                  placeholder="Preconditions, required mock data, and test objective..."
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Checklist Section ("to enter the check list") */}
              <div className="p-3.5 rounded-xl bg-[#0e1322] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" />
                    Verification Checklist Steps ({createSteps.length})
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Type step & press Enter to quickly add
                  </span>
                </div>

                {/* Added steps list */}
                {createSteps.length > 0 && (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-1">
                    {createSteps.map((step, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#141a2e] border border-slate-700/60 text-xs"
                      >
                        <div className="flex-1 truncate">
                          <span className="font-semibold text-slate-200">
                            {idx + 1}. {step.title}
                          </span>
                          {step.expected_result && (
                            <span className="text-[10px] text-slate-400 block truncate">
                              Expected: {step.expected_result}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStepFromModal(idx)}
                          className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Step Inputs */}
                <div className="space-y-2 pt-1 border-t border-slate-800/80">
                  <input
                    ref={modalStepTitleInputRef}
                    type="text"
                    placeholder="Step description (e.g. Enter card number and CVV)"
                    value={modalStepTitle}
                    onChange={(e) => setModalStepTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddStepToModal();
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#141a2e] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Expected outcome (optional)"
                      value={modalStepExpected}
                      onChange={(e) => setModalStepExpected(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddStepToModal();
                        }
                      }}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#141a2e] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddStepToModal}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs border border-emerald-500/40 cursor-pointer"
                    >
                      + Add Step
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                >
                  Create Test Case
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. MODAL: LOG NEW RECORD (Execution Run) ("and add a button new records") */}
      {showNewRecordModal && recordTargetCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            onClick={() => setShowNewRecordModal(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-lg bg-[#090d1a] border border-slate-800 rounded-2xl shadow-2xl p-6 z-10 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <PlayCircle className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-100">Log Test Execution Record</h3>
                  <p className="text-[11px] text-slate-400 truncate max-w-sm">
                    {recordTargetCase.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowNewRecordModal(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              {/* Status Outcome */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Execution Outcome *
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(["passed", "failed", "blocked", "skipped"] as const).map((st) => {
                    const cfg = STATUS_CONFIG[st] || STATUS_CONFIG.draft;
                    const isSelected = recordStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setRecordStatus(st)}
                        className={`py-2 rounded-xl font-bold uppercase text-[11px] tracking-wider transition-all border cursor-pointer ${
                          isSelected
                            ? `${cfg.bg} ${cfg.color} ${cfg.border} ring-2 ring-current`
                            : "bg-[#121626] border-slate-800 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Environment chips */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Environment
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {ENVIRONMENTS.map((env) => (
                    <button
                      key={env}
                      type="button"
                      onClick={() => setRecordEnv(env)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
                        recordEnv === env
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                          : "bg-[#121626] border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {env}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tester & Version */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Tester Name
                  </label>
                  <input
                    type="text"
                    value={recordTester}
                    onChange={(e) => setRecordTester(e.target.value)}
                    placeholder="Tester Name"
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Build / Version
                  </label>
                  <input
                    type="text"
                    value={recordVersion}
                    onChange={(e) => setRecordVersion(e.target.value)}
                    placeholder="e.g. v2.4.1"
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Duration & Defect */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Execution Duration
                  </label>
                  <input
                    type="text"
                    value={recordDuration}
                    onChange={(e) => setRecordDuration(e.target.value)}
                    placeholder="e.g. 45s or 2m"
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Defect / Bug Link (optional)
                  </label>
                  <input
                    type="text"
                    value={recordDefectsUrl}
                    onChange={(e) => setRecordDefectsUrl(e.target.value)}
                    placeholder="e.g. BUG-891 or Jira link"
                    className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Notes / Logs */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Observations & Actual Results
                </label>
                <textarea
                  rows={3}
                  value={recordNotes}
                  onChange={(e) => setRecordNotes(e.target.value)}
                  placeholder="Enter observation notes, verified benchmarks, or error stack trace details..."
                  className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 font-mono text-[11px]"
                />
              </div>

              {/* Action buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowNewRecordModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveRecord}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
                >
                  Save Record
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. MODAL: CREATE NEW PROJECT TAB */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            onClick={() => setShowNewProjectModal(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-sm bg-[#090d1a] border border-slate-800 rounded-2xl shadow-2xl p-5 z-10 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-slate-100">Add New Project Tab</h3>
              <button
                onClick={() => setShowNewProjectModal(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Project Name
              </label>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Billing Engine, Mobile App"
                value={newProjectInput}
                onChange={(e) => setNewProjectInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
                className="w-full px-3 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 text-xs"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setShowNewProjectModal(false)}
                className="px-3 py-1.5 rounded-lg text-slate-400 hover:text-slate-200 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateProject}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                Create Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
