"use client";

import { useEffect, useState, useMemo, useRef } from "react";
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
} from "lucide-react";
import {
  toast,
  confirmAction,
  getErrorMessage,
  PageLoading,
  EmptyState,
} from "../../components/ui/feedback";

const PRIORITY_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; border: string; dot: string }
> = {
  Critical: {
    label: "Critical",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    dot: "bg-rose-500",
  },
  High: {
    label: "High",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/30",
    dot: "bg-orange-500",
  },
  Medium: {
    label: "Medium",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    dot: "bg-amber-500",
  },
  Low: {
    label: "Low",
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    border: "border-slate-500/30",
    dot: "bg-slate-500",
  },
};

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; border: string; glow: string; icon: any }
> = {
  passed: {
    label: "Passed",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    glow: "shadow-emerald-500/20",
    icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    glow: "shadow-rose-500/20",
    icon: XCircle,
  },
  blocked: {
    label: "Blocked",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    glow: "shadow-amber-500/20",
    icon: AlertOctagon,
  },
  active: {
    label: "Active",
    color: "text-sky-400",
    bg: "bg-sky-500/10",
    border: "border-sky-500/30",
    glow: "shadow-sky-500/20",
    icon: PlayCircle,
  },
  draft: {
    label: "Draft",
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    border: "border-slate-500/30",
    glow: "shadow-slate-500/20",
    icon: Clock,
  },
};

const CATEGORIES = [
  "Functional",
  "Regression",
  "Smoke",
  "Security",
  "API",
  "UI/UX",
  "Performance",
  "Integration",
];

const ENVIRONMENTS = ["QA", "Staging", "Production", "Dev", "Local"];

const TEMPLATES: { name: string; category: string; description: string; steps: { title: string; expected_result: string }[] }[] = [
  {
    name: "REST API Endpoint",
    category: "API",
    description: "Standard API contract, HTTP status codes, validation and authorization verification.",
    steps: [
      { title: "Send request with valid authentication token & payload", expected_result: "HTTP 200/201 with matching JSON schema" },
      { title: "Send request omitting required fields", expected_result: "HTTP 422 Unprocessable Entity with error field details" },
      { title: "Send request with expired / malformed bearer token", expected_result: "HTTP 401 Unauthorized" },
      { title: "Verify response time stays under SLA threshold", expected_result: "p95 latency < 350ms" },
    ],
  },
  {
    name: "User Authentication & MFA",
    category: "Security",
    description: "Verify login credentials, MFA code challenge, and session refresh.",
    steps: [
      { title: "Navigate to auth portal and submit valid credentials", expected_result: "Redirects to MFA OTP challenge screen" },
      { title: "Input valid 6-digit OTP code", expected_result: "Issues JWT session token and redirects to dashboard" },
      { title: "Attempt replay with used OTP code", expected_result: "Code rejected with error message" },
      { title: "Trigger token refresh endpoint", expected_result: "Returns new access token; revokes prior token" },
    ],
  },
  {
    name: "UI Form & Validation",
    category: "UI/UX",
    description: "Verify form input constraints, client error tooltips, and success state.",
    steps: [
      { title: "Submit form with empty mandatory fields", expected_result: "Inline validation errors displayed under required fields" },
      { title: "Test character boundary limits and special characters", expected_result: "Inputs sanitize text without XSS or layout breaking" },
      { title: "Fill valid data and submit form", expected_result: "Displays loading spinner then success confirmation toast" },
      { title: "Verify form resets or redirects to updated resource", expected_result: "Page reflects newly created record" },
    ],
  },
  {
    name: "Payment & Idempotency",
    category: "Functional",
    description: "Verify checkout calculations, discount coupons, and webhook replay protection.",
    steps: [
      { title: "Calculate subtotal, tax rate, and shipping fees", expected_result: "Total price matches expected currency sum" },
      { title: "Apply promotional coupon discount code", expected_result: "Discount percentage subtracted cleanly from gross total" },
      { title: "Dispatch mock payment completion webhook", expected_result: "Transaction marked as PAID in database" },
      { title: "Replay duplicate webhook event with same ID", expected_result: "Returns 200 OK without creating duplicate record" },
    ],
  },
];

const INITIAL_DEMO_CASES: TestCase[] = [
  {
    id: "demo-tc-1",
    title: "Verify wholesale order generation and ROP reorder threshold",
    project: "Wholesale Ops",
    priority: "High",
    category: "Functional",
    status: "passed",
    assignee: "Admin",
    description:
      "Check that auto-replenishment calculations trigger correct supplier order drafts when inventory count drops below calculated ROP safety margin.",
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    steps: [
      {
        id: "step-1",
        title: "Fetch product current on-hand quantity and lead times",
        expected_result: "Returns current stock >= safety threshold",
        completed: true,
        position: 0,
      },
      {
        id: "step-2",
        title: "Simulate sales spike deducting 15 units below ROP trigger",
        expected_result: "Trigger flag evaluated to TRUE",
        completed: true,
        position: 1,
      },
      {
        id: "step-3",
        title: "Verify draft PO order is created with matching batch ID",
        expected_result: "Draft PO record with 200 OK created",
        completed: true,
        position: 2,
      },
      {
        id: "step-4",
        title: "Confirm email notification dispatched to procurement manager",
        expected_result: "Procurement alert logged in queue",
        completed: true,
        position: 3,
      },
    ],
    records: [
      {
        id: "rec-1",
        test_case_id: "demo-tc-1",
        status: "passed",
        tester_name: "Admin",
        environment: "QA",
        version: "v2.4.1",
        notes: "All assertions verified. Draft PO created within 140ms with proper batch metadata.",
        duration: "45s",
        executed_at: new Date(Date.now() - 3600000 * 4).toISOString(),
      },
    ],
  },
  {
    id: "demo-tc-2",
    title: "Verify OAuth 2.1 token rotation upon refresh",
    project: "Core Platform",
    priority: "Critical",
    category: "Security",
    status: "passed",
    assignee: "Admin",
    description:
      "Validate that invoking /auth/refresh invalidates previous refresh token and yields a single valid new token pair.",
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(),
    steps: [
      {
        id: "step-5",
        title: "Login as standard user and acquire refresh token",
        expected_result: "Returns 200 with JWT access and refresh token",
        completed: true,
        position: 0,
      },
      {
        id: "step-6",
        title: "Send POST /auth/refresh with valid token",
        expected_result: "Returns new access & refresh token pair",
        completed: true,
        position: 1,
      },
      {
        id: "step-7",
        title: "Attempt to reuse old refresh token",
        expected_result: "HTTP 401 Unauthorized with token_revoked error code",
        completed: true,
        position: 2,
      },
      {
        id: "step-8",
        title: "Confirm new token decodes with correct expiry claims",
        expected_result: "New token claims verified successfully",
        completed: true,
        position: 3,
      },
    ],
    records: [
      {
        id: "rec-2",
        test_case_id: "demo-tc-2",
        status: "passed",
        tester_name: "Admin",
        environment: "Staging",
        version: "v2.4.0",
        notes: "Old token properly revoked and blacklisted. Replay attack blocked.",
        duration: "1m 15s",
        executed_at: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
    ],
  },
  {
    id: "demo-tc-3",
    title: "ElasticSearch cluster memory partition load test",
    project: "Infrastructure",
    priority: "Medium",
    category: "Performance",
    status: "active",
    assignee: "DB Team",
    description:
      "Stress test ElasticSearch cluster with 50,000 continuous log writes per second and monitor memory leak thresholds.",
    created_at: new Date(Date.now() - 3600000 * 72).toISOString(),
    steps: [
      {
        id: "step-9",
        title: "Spin up mock telemetry ingestion client",
        expected_result: "Telemetry cluster connection open",
        completed: true,
        position: 0,
      },
      {
        id: "step-10",
        title: "Stream 50,000 docs/sec for 10 minutes",
        expected_result: "Ingestion throughput sustained without 429",
        completed: true,
        position: 1,
      },
      {
        id: "step-11",
        title: "Ensure node heap usage stays under 75%",
        expected_result: "Node heap does not trip OOM killer",
        completed: false,
        position: 2,
      },
      {
        id: "step-12",
        title: "Inspect query latency for historical indexing filter",
        expected_result: "p95 query latency under 250ms",
        completed: false,
        position: 3,
      },
    ],
    records: [
      {
        id: "rec-3",
        test_case_id: "demo-tc-3",
        status: "failed",
        tester_name: "Admin",
        environment: "QA",
        version: "v2.3.9",
        notes: "Node 3 exceeded 80% heap under peak spike. GC tuning required before production rollout.",
        duration: "12m",
        defects_url: "INFRA-409",
        executed_at: new Date(Date.now() - 3600000 * 20).toISOString(),
      },
    ],
  },
  {
    id: "demo-tc-4",
    title: "Payment gateway webhook replay idempotency",
    project: "Wholesale Ops",
    priority: "Critical",
    category: "API",
    status: "passed",
    assignee: "Admin",
    description:
      "Verify duplicate webhook events with same invoice event ID do not double-bill or duplicate invoice records.",
    created_at: new Date(Date.now() - 3600000 * 10).toISOString(),
    steps: [
      {
        id: "step-13",
        title: "Trigger successful checkout session webhook",
        expected_result: "Invoice marked as paid",
        completed: true,
        position: 0,
      },
      {
        id: "step-14",
        title: "Resend identical webhook event payload with duplicate timestamp",
        expected_result: "Server acknowledges with 200 OK and skips reprocessing",
        completed: true,
        position: 1,
      },
      {
        id: "step-15",
        title: "Verify database maintains exactly 1 transaction record",
        expected_result: "Count(*) query returns 1 record",
        completed: true,
        position: 2,
      },
    ],
    records: [
      {
        id: "rec-4",
        test_case_id: "demo-tc-4",
        status: "passed",
        tester_name: "Admin",
        environment: "Staging",
        version: "v2.4.0",
        notes: "Idempotency key checked in Redis cache correctly. Zero duplicate transactions recorded.",
        duration: "30s",
        executed_at: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
  },
];

export default function TestingPage() {
  const [testCases, setTestCases] = useState<TestCase[]>(INITIAL_DEMO_CASES);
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

  // Drawer / Selected Test Case State
  const [activeTestCase, setActiveTestCase] = useState<TestCase | null>(null);
  const [drawerTab, setDrawerTab] = useState<"checklist" | "records" | "details">("checklist");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitleValue, setEditTitleValue] = useState("");

  // In-place step editing inside Drawer
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepTitle, setEditStepTitle] = useState("");
  const [editStepExpected, setEditStepExpected] = useState("");

  // New Checklist Step Input inside Drawer
  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepExpected, setNewStepExpected] = useState("");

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
      if (data && data.length > 0) {
        setTestCases(data);
      }
    } catch (err) {
      console.warn("API offline or error loading test cases, keeping existing state", err);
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
        else if (activeTestCase) setActiveTestCase(null);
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
  }, [showNewRecordModal, showCreateModal, showNewProjectModal, activeTestCase]);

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

  // Open existing test case
  const handleOpenTestCase = (tc: TestCase) => {
    setActiveTestCase(tc);
    setEditTitleValue(tc.title);
    setIsEditingTitle(false);
    setEditingStepId(null);
    setDrawerTab("checklist");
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

  // Add Checklist Step to Existing Test Case
  const handleAddStepToActive = async () => {
    if (!activeTestCase) return;
    const title = newStepTitle.trim();
    if (!title) {
      toast.error("Step description cannot be empty");
      return;
    }

    try {
      const createdStep = await testingApi.createStep(activeTestCase.id, {
        title,
        expected_result: newStepExpected.trim() || undefined,
        completed: false,
      });

      const updatedSteps = [...(activeTestCase.steps || []), createdStep];
      const updatedCase: TestCase = { ...activeTestCase, steps: updatedSteps };
      setActiveTestCase(updatedCase);
      setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setNewStepTitle("");
      setNewStepExpected("");
      toast.success("Checklist step added!");
    } catch (e) {
      // Local fallback
      const mockStep: TestCaseStep = {
        id: "step-" + Date.now(),
        test_case_id: activeTestCase.id,
        title,
        expected_result: newStepExpected.trim() || undefined,
        completed: false,
        position: (activeTestCase.steps || []).length,
      };
      const updatedSteps = [...(activeTestCase.steps || []), mockStep];
      const updatedCase: TestCase = { ...activeTestCase, steps: updatedSteps };
      setActiveTestCase(updatedCase);
      setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setNewStepTitle("");
      setNewStepExpected("");
      toast.success("Checklist step added!");
    }
  };

  // Toggle Step Completion
  const handleToggleStep = async (stepId: string, currentVal: boolean) => {
    if (!activeTestCase) return;
    const nextVal = !currentVal;

    const updatedSteps = (activeTestCase.steps || []).map((s) =>
      s.id === stepId ? { ...s, completed: nextVal } : s
    );
    const updatedCase = { ...activeTestCase, steps: updatedSteps };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));

    try {
      await testingApi.updateStep(activeTestCase.id, stepId, { completed: nextVal });
    } catch (e) {}
  };

  // Reorder Step Up / Down
  const handleMoveStep = async (index: number, direction: "up" | "down") => {
    if (!activeTestCase || !activeTestCase.steps) return;
    const steps = [...activeTestCase.steps];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= steps.length) return;

    const temp = steps[index];
    steps[index] = steps[targetIndex];
    steps[targetIndex] = temp;

    const updatedSteps = steps.map((s, idx) => ({ ...s, position: idx }));
    const updatedCase = { ...activeTestCase, steps: updatedSteps };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));

    try {
      await testingApi.update(activeTestCase.id, {
        steps: updatedSteps.map((s) => ({
          id: s.id,
          title: s.title,
          expected_result: s.expected_result,
          completed: s.completed,
          position: s.position,
        })),
      });
    } catch (e) {}
  };

  // Save Step In-Place Edit
  const handleSaveStepEdit = async (stepId: string) => {
    if (!activeTestCase || !editStepTitle.trim()) return;
    const updatedSteps = (activeTestCase.steps || []).map((s) =>
      s.id === stepId
        ? { ...s, title: editStepTitle.trim(), expected_result: editStepExpected.trim() || undefined }
        : s
    );
    const updatedCase = { ...activeTestCase, steps: updatedSteps };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
    setEditingStepId(null);

    try {
      await testingApi.updateStep(activeTestCase.id, stepId, {
        title: editStepTitle.trim(),
        expected_result: editStepExpected.trim() || undefined,
      });
      toast.success("Step updated");
    } catch (e) {}
  };

  // Delete Step
  const handleDeleteStep = async (stepId: string) => {
    if (!activeTestCase) return;
    const updatedSteps = (activeTestCase.steps || []).filter((s) => s.id !== stepId);
    const updatedCase = { ...activeTestCase, steps: updatedSteps };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));

    try {
      await testingApi.deleteStep(activeTestCase.id, stepId);
      toast.success("Checklist step deleted");
    } catch (e) {
      toast.success("Checklist step removed");
    }
  };

  // Save New Execution Record
  const handleSaveRecord = async () => {
    const targetCase = recordTargetCase || activeTestCase;
    if (!targetCase) return;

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
      const createdRecord = await testingApi.createRecord(targetCase.id, payload);
      const updatedRecords = [createdRecord, ...(targetCase.records || [])];
      const updatedCase: TestCase = {
        ...targetCase,
        status: recordStatus,
        records: updatedRecords,
      };

      if (activeTestCase?.id === targetCase.id) {
        setActiveTestCase(updatedCase);
      }
      setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setShowNewRecordModal(false);
      setRecordNotes("");
      toast.success(`Execution run saved! Status updated to "${recordStatus.toUpperCase()}".`);
    } catch (e) {
      // Local fallback
      const mockRecord: TestRecord = {
        id: "rec-" + Date.now(),
        test_case_id: targetCase.id,
        status: recordStatus,
        tester_name: payload.tester_name,
        environment: payload.environment,
        version: payload.version,
        duration: payload.duration,
        defects_url: payload.defects_url,
        notes: payload.notes,
        executed_at: new Date().toISOString(),
      };
      const updatedRecords = [mockRecord, ...(targetCase.records || [])];
      const updatedCase: TestCase = {
        ...targetCase,
        status: recordStatus,
        records: updatedRecords,
      };

      if (activeTestCase?.id === targetCase.id) {
        setActiveTestCase(updatedCase);
      }
      setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setShowNewRecordModal(false);
      setRecordNotes("");
      toast.success(`Execution run recorded!`);
    }
  };

  // Delete Test Record
  const handleDeleteRecord = async (recordId: string) => {
    if (!activeTestCase) return;
    const ok = await confirmAction("Are you sure you want to delete this execution record?");
    if (!ok) return;

    const updatedRecords = (activeTestCase.records || []).filter((r) => r.id !== recordId);
    const updatedCase = { ...activeTestCase, records: updatedRecords };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));

    try {
      await testingApi.deleteRecord(activeTestCase.id, recordId);
      toast.success("Execution record deleted");
    } catch (e) {
      toast.success("Record removed");
    }
  };

  // Change Test Case Status Directly
  const handleUpdateStatus = async (newStatus: string) => {
    if (!activeTestCase) return;
    const updatedCase = { ...activeTestCase, status: newStatus };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));

    try {
      await testingApi.update(activeTestCase.id, { status: newStatus });
      toast.success(`Test case status updated to "${newStatus.toUpperCase()}"`);
    } catch (e) {}
  };

  // Move Test Case to Another Project
  const handleMoveProject = async (newProj: string) => {
    if (!activeTestCase || activeTestCase.project === newProj) return;
    const updatedCase = { ...activeTestCase, project: newProj };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));

    try {
      await testingApi.update(activeTestCase.id, { project: newProj });
      toast.success(`Test case moved to "${newProj}"`);
    } catch (e) {}
  };

  // Save Title Edit
  const handleSaveTitle = async () => {
    if (!activeTestCase || !editTitleValue.trim()) return;
    const updatedCase = { ...activeTestCase, title: editTitleValue.trim() };
    setActiveTestCase(updatedCase);
    setTestCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
    setIsEditingTitle(false);

    try {
      await testingApi.update(activeTestCase.id, { title: editTitleValue.trim() });
      toast.success("Title updated");
    } catch (e) {}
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
      handleOpenTestCase(created);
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
      handleOpenTestCase(mockCreated);
    }
  };

  // Copy Markdown Report
  const handleCopyMarkdown = (tc: TestCase) => {
    const stepsMd = (tc.steps || [])
      .map(
        (s, i) =>
          `- [${s.completed ? "x" : " "}] Step ${i + 1}: ${s.title}${
            s.expected_result ? ` (Expected: ${s.expected_result})` : ""
          }`
      )
      .join("\n");

    const runsMd = (tc.records || [])
      .map(
        (r, i) =>
          `#### Run ${i + 1} (${r.status.toUpperCase()}) - ${new Date(r.executed_at).toLocaleString()}\n- **Tester**: ${
            r.tester_name || "N/A"
          }\n- **Env**: ${r.environment || "QA"} | **Version**: ${r.version || "N/A"} | **Duration**: ${
            r.duration || "N/A"
          }${r.defects_url ? `\n- **Defect Ticket**: ${r.defects_url}` : ""}${
            r.notes ? `\n- **Observations**: ${r.notes}` : ""
          }`
      )
      .join("\n\n");

    const md = `### [TEST CASE] ${tc.title}\n\n- **Project**: ${tc.project}\n- **Suite**: ${
      tc.category
    }\n- **Priority**: ${tc.priority}\n- **Status**: ${tc.status.toUpperCase()}\n- **Assignee**: ${
      tc.assignee || "Unassigned"
    }\n\n#### Preconditions & Objective\n${tc.description || "N/A"}\n\n#### Verification Checklist\n${
      stepsMd || "None"
    }\n\n### Execution History\n${runsMd || "No runs recorded yet."}`;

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
    if (activeTestCase?.id === id) {
      setActiveTestCase(null);
    }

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

      {/* 6. TEST CASE DETAILS DRAWER (When opening an existing test case) */}
      {activeTestCase && (
        <div className="fixed inset-0 z-50 flex justify-end animate-fade-in">
          {/* Backdrop */}
          <div
            onClick={() => setActiveTestCase(null)}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity"
          />

          {/* Drawer Body */}
          <div className="relative w-full max-w-2xl bg-[#080b16] border-l border-slate-800/90 shadow-2xl h-full flex flex-col z-10 animate-in slide-in-from-right duration-200">
            {/* Drawer Top Header */}
            <div className="p-5 border-b border-slate-800/80 bg-[#0a0e1c]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  {/* Project Selector & Suite Breadcrumb */}
                  <div className="flex items-center gap-2 mb-2 text-xs flex-wrap">
                    {/* Project dropdown (allows moving test case to another project!) */}
                    <div className="relative inline-block">
                      <select
                        value={activeTestCase.project || "General"}
                        onChange={(e) => handleMoveProject(e.target.value)}
                        className="appearance-none pl-2 pr-6 py-0.5 rounded font-bold bg-slate-800 text-slate-300 border border-slate-700 text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                        title="Click to move project"
                      >
                        {allProjects.map((p) => (
                          <option key={p} value={p}>
                            📁 {p}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="h-3 w-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <span className="text-slate-600">/</span>

                    <span className="px-2 py-0.5 rounded font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {activeTestCase.category || "Functional"}
                    </span>

                    <span className="text-slate-600">/</span>

                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        (
                          PRIORITY_CONFIG[activeTestCase.priority || "Medium"] ||
                          PRIORITY_CONFIG.Medium
                        ).bg
                      } ${
                        (
                          PRIORITY_CONFIG[activeTestCase.priority || "Medium"] ||
                          PRIORITY_CONFIG.Medium
                        ).color
                      } ${
                        (
                          PRIORITY_CONFIG[activeTestCase.priority || "Medium"] ||
                          PRIORITY_CONFIG.Medium
                        ).border
                      }`}
                    >
                      {activeTestCase.priority || "Medium"}
                    </span>
                  </div>

                  {/* Title (Click to edit) */}
                  {isEditingTitle ? (
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="text"
                        value={editTitleValue}
                        onChange={(e) => setEditTitleValue(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSaveTitle()}
                        autoFocus
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#141a2c] border border-emerald-500 text-sm font-bold text-slate-100 focus:outline-none"
                      />
                      <button
                        onClick={handleSaveTitle}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setIsEditingTitle(false)}
                        className="px-2 py-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <h2
                      onClick={() => setIsEditingTitle(true)}
                      className="text-lg font-black text-slate-100 hover:text-emerald-300 transition-colors cursor-pointer flex items-center gap-2 group leading-snug"
                      title="Click to edit title"
                    >
                      <span>{activeTestCase.title}</span>
                      <Pencil className="h-3.5 w-3.5 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </h2>
                  )}
                </div>

                {/* Right controls: Share report, Close */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleCopyMarkdown(activeTestCase)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Copy full test case as Markdown"
                  >
                    <FileDown className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleCloneTestCase(activeTestCase)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Clone test case"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setActiveTestCase(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Status and Action Buttons Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-800/60">
                {/* Status selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400 font-medium">Status:</span>
                  <div className="flex items-center gap-1">
                    {(["passed", "failed", "blocked", "active", "draft"] as const).map((st) => {
                      const isCur = activeTestCase.status.toLowerCase() === st;
                      const cfg = STATUS_CONFIG[st];
                      return (
                        <button
                          key={st}
                          onClick={() => handleUpdateStatus(st)}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                            isCur
                              ? `${cfg.bg} ${cfg.color} ${cfg.border} border ring-1 ring-current shadow-sm`
                              : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                          }`}
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Prominent "+ New Record" Action Button */}
                <button
                  onClick={() => handleOpenRecordModal(activeTestCase)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                >
                  <PlayCircle className="h-4 w-4 stroke-[2.5]" />
                  <span>+ New Record</span>
                </button>
              </div>

              {/* Checklist Progress summary */}
              {activeTestCase.steps && activeTestCase.steps.length > 0 && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span>Verification Checklist Progress</span>
                    <span className="font-semibold text-emerald-400">
                      {activeTestCase.steps.filter((s) => s.completed).length} of{" "}
                      {activeTestCase.steps.length} passed (
                      {Math.round(
                        (activeTestCase.steps.filter((s) => s.completed).length /
                          activeTestCase.steps.length) *
                          100
                      )}
                      %)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-300"
                      style={{
                        width: `${
                          (activeTestCase.steps.filter((s) => s.completed).length /
                            activeTestCase.steps.length) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Navigation Tabs */}
            <div className="flex items-center gap-1 px-5 pt-2 border-b border-slate-800 bg-[#080b16]">
              <button
                onClick={() => setDrawerTab("checklist")}
                className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  drawerTab === "checklist"
                    ? "border-emerald-400 text-emerald-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Checklist ({(activeTestCase.steps || []).length})
              </button>
              <button
                onClick={() => setDrawerTab("records")}
                className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  drawerTab === "records"
                    ? "border-emerald-400 text-emerald-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Execution Records ({(activeTestCase.records || []).length})
              </button>
              <button
                onClick={() => setDrawerTab("details")}
                className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                  drawerTab === "details"
                    ? "border-emerald-400 text-emerald-300"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Preconditions & Notes
              </button>
            </div>

            {/* Drawer Tab Content */}
            <div className="flex-1 overflow-y-auto p-5 custom-scrollbar space-y-4">
              {/* TAB 1: CHECKLIST */}
              {drawerTab === "checklist" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                        Verification Steps Checklist
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Check off items as they pass validation. Reorder or edit steps anytime.
                      </p>
                    </div>

                    {/* Quick batch buttons */}
                    {(activeTestCase.steps || []).length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            const steps = (activeTestCase.steps || []).map((s) => ({
                              ...s,
                              completed: true,
                            }));
                            const updated = { ...activeTestCase, steps };
                            setActiveTestCase(updated);
                            setTestCases((prev) =>
                              prev.map((c) => (c.id === updated.id ? updated : c))
                            );
                            try {
                              await testingApi.update(activeTestCase.id, {
                                steps: steps.map((s) => ({
                                  title: s.title,
                                  expected_result: s.expected_result,
                                  completed: true,
                                })),
                              });
                            } catch (e) {}
                            toast.success("All steps marked complete!");
                          }}
                          className="text-[11px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                        >
                          Mark All Passed
                        </button>
                        <span className="text-slate-600">•</span>
                        <button
                          onClick={async () => {
                            const steps = (activeTestCase.steps || []).map((s) => ({
                              ...s,
                              completed: false,
                            }));
                            const updated = { ...activeTestCase, steps };
                            setActiveTestCase(updated);
                            setTestCases((prev) =>
                              prev.map((c) => (c.id === updated.id ? updated : c))
                            );
                            try {
                              await testingApi.update(activeTestCase.id, {
                                steps: steps.map((s) => ({
                                  title: s.title,
                                  expected_result: s.expected_result,
                                  completed: false,
                                })),
                              });
                            } catch (e) {}
                            toast.success("Checklist reset");
                          }}
                          className="text-[11px] font-semibold text-slate-400 hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Checklist Items */}
                  <div className="space-y-2">
                    {(activeTestCase.steps || []).length === 0 ? (
                      <div className="p-6 text-center rounded-xl bg-[#0d1222] border border-slate-800 text-slate-400 text-xs">
                        No checklist verification steps yet. Use the form below to add steps!
                      </div>
                    ) : (
                      (activeTestCase.steps || []).map((step, idx) => (
                        <div
                          key={step.id || idx}
                          className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 group/item ${
                            step.completed
                              ? "bg-emerald-500/5 border-emerald-500/20 text-slate-300"
                              : "bg-[#0d1222] border-slate-800 text-slate-200"
                          }`}
                        >
                          {editingStepId === step.id ? (
                            /* Step in edit mode */
                            <div className="flex-1 space-y-2">
                              <input
                                type="text"
                                value={editStepTitle}
                                onChange={(e) => setEditStepTitle(e.target.value)}
                                className="w-full px-2.5 py-1 rounded bg-[#14192b] border border-emerald-500 text-xs text-slate-100 focus:outline-none"
                              />
                              <input
                                type="text"
                                placeholder="Expected result"
                                value={editStepExpected}
                                onChange={(e) => setEditStepExpected(e.target.value)}
                                className="w-full px-2.5 py-1 rounded bg-[#14192b] border border-slate-700 text-xs text-slate-100 focus:outline-none"
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleSaveStepEdit(step.id!)}
                                  className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-xs"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => setEditingStepId(null)}
                                  className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            /* Step in view mode */
                            <div className="flex items-start gap-3 flex-1">
                              <button
                                onClick={() => handleToggleStep(step.id!, step.completed)}
                                className={`mt-0.5 p-0.5 rounded transition-colors cursor-pointer ${
                                  step.completed
                                    ? "text-emerald-400 hover:text-emerald-300"
                                    : "text-slate-500 hover:text-slate-400"
                                }`}
                              >
                                {step.completed ? (
                                  <CheckSquare className="h-4 w-4" />
                                ) : (
                                  <Square className="h-4 w-4" />
                                )}
                              </button>

                              <div className="flex-1">
                                <p
                                  onClick={() => {
                                    setEditingStepId(step.id!);
                                    setEditStepTitle(step.title);
                                    setEditStepExpected(step.expected_result || "");
                                  }}
                                  className={`text-xs font-semibold cursor-pointer hover:text-emerald-300 transition-colors ${
                                    step.completed
                                      ? "line-through text-slate-400"
                                      : "text-slate-100"
                                  }`}
                                  title="Click to edit step"
                                >
                                  {idx + 1}. {step.title}
                                </p>
                                {step.expected_result && (
                                  <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                                    <span className="text-emerald-400/80 font-medium">
                                      Expected:
                                    </span>
                                    <span>{step.expected_result}</span>
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Step reordering and delete buttons */}
                          {editingStepId !== step.id && (
                            <div className="flex items-center gap-1 opacity-0 group-hover/item:opacity-100 transition-opacity">
                              <button
                                onClick={() => handleMoveStep(idx, "up")}
                                disabled={idx === 0}
                                className="p-1 rounded text-slate-500 hover:text-slate-300 disabled:opacity-30 transition-colors cursor-pointer"
                                title="Move step up"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleMoveStep(idx, "down")}
                                disabled={idx === (activeTestCase.steps || []).length - 1}
                                className="p-1 rounded text-slate-500 hover:text-slate-300 disabled:opacity-30 transition-colors cursor-pointer"
                                title="Move step down"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => handleDeleteStep(step.id!)}
                                className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                title="Delete step"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Inline Add Step to Checklist ("to enter the checklist") */}
                  <div className="p-3.5 rounded-xl bg-[#0c1020] border border-slate-800/90 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      + Add Step to Checklist
                    </span>
                    <input
                      type="text"
                      placeholder="Step action / verification check (e.g. Enter valid OTP code)"
                      value={newStepTitle}
                      onChange={(e) => setNewStepTitle(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAddStepToActive()}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#14192b] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Expected outcome (optional, e.g. User dashboard loads with 200 OK)"
                        value={newStepExpected}
                        onChange={(e) => setNewStepExpected(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAddStepToActive()}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#14192b] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        onClick={handleAddStepToActive}
                        className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors shrink-0 cursor-pointer"
                      >
                        Add Step
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: EXECUTION RECORDS ("and add a button new records") */}
              {drawerTab === "records" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                        Execution History & Records
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Audit trail of all test executions logged for this test case.
                      </p>
                    </div>

                    <button
                      onClick={() => handleOpenRecordModal(activeTestCase)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 font-bold text-xs transition-all cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Log New Record</span>
                    </button>
                  </div>

                  {/* Records List */}
                  {(activeTestCase.records || []).length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-[#0d1222] border border-slate-800 text-slate-400 text-xs">
                      <Clock className="h-6 w-6 text-slate-600 mx-auto mb-2" />
                      <p className="font-semibold text-slate-300">No test runs recorded yet</p>
                      <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto">
                        Click "+ New Record" to record execution results, environment, and error observations.
                      </p>
                      <button
                        onClick={() => handleOpenRecordModal(activeTestCase)}
                        className="mt-3 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Log First Run Record
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(activeTestCase.records || []).map((rec, i) => {
                        const statusConfig =
                          STATUS_CONFIG[rec.status.toLowerCase()] || STATUS_CONFIG.draft;
                        const StatusIcon = statusConfig.icon;

                        return (
                          <div
                            key={rec.id}
                            className="p-4 rounded-xl bg-[#0d1222] border border-slate-800/80 space-y-2.5 relative group"
                          >
                            {/* Header row */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${statusConfig.bg} ${statusConfig.color} ${statusConfig.border}`}
                                >
                                  <StatusIcon className="h-3 w-3" />
                                  {statusConfig.label}
                                </span>

                                {rec.environment && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                    {rec.environment}
                                  </span>
                                )}

                                {rec.version && (
                                  <span className="text-[10px] font-medium text-slate-400">
                                    Build: {rec.version}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-slate-500">
                                  {new Date(rec.executed_at).toLocaleString([], {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                                <button
                                  onClick={() => handleDeleteRecord(rec.id)}
                                  className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                  title="Delete record"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Tester & Duration */}
                            <div className="flex items-center gap-3 text-xs text-slate-400 flex-wrap">
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3 text-slate-500" />
                                {rec.tester_name || "QA Tester"}
                              </span>
                              {rec.duration && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-slate-500" />
                                  {rec.duration}
                                </span>
                              )}
                              {rec.defects_url && (
                                <span className="flex items-center gap-1 text-rose-400 font-semibold">
                                  <Bug className="h-3 w-3" />
                                  Defect: {rec.defects_url}
                                </span>
                              )}
                            </div>

                            {/* Notes */}
                            {rec.notes && (
                              <div className="p-2.5 rounded-lg bg-[#070914] border border-slate-800/60 text-xs text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
                                {rec.notes}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: DETAILS & PRECONDITIONS */}
              {drawerTab === "details" && (
                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Objective & Preconditions
                    </label>
                    <textarea
                      rows={5}
                      value={activeTestCase.description || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        const updated = { ...activeTestCase, description: val };
                        setActiveTestCase(updated);
                        setTestCases((prev) =>
                          prev.map((c) => (c.id === updated.id ? updated : c))
                        );
                      }}
                      onBlur={async () => {
                        try {
                          await testingApi.update(activeTestCase.id, {
                            description: activeTestCase.description,
                          });
                          toast.success("Description saved");
                        } catch (e) {}
                      }}
                      placeholder="Preconditions, test setup requirements, or detailed objective..."
                      className="w-full p-3 rounded-xl bg-[#0c1020] border border-slate-800 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 leading-relaxed font-sans"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Assignee / Lead Tester
                      </label>
                      <input
                        type="text"
                        value={activeTestCase.assignee || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = { ...activeTestCase, assignee: val };
                          setActiveTestCase(updated);
                          setTestCases((prev) =>
                            prev.map((c) => (c.id === updated.id ? updated : c))
                          );
                        }}
                        onBlur={async () => {
                          try {
                            await testingApi.update(activeTestCase.id, {
                              assignee: activeTestCase.assignee,
                            });
                            toast.success("Assignee saved");
                          } catch (e) {}
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-[#0c1020] border border-slate-800 text-slate-200 focus:outline-none focus:border-emerald-500 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Priority
                      </label>
                      <select
                        value={activeTestCase.priority || "Medium"}
                        onChange={async (e) => {
                          const val = e.target.value;
                          const updated = { ...activeTestCase, priority: val };
                          setActiveTestCase(updated);
                          setTestCases((prev) =>
                            prev.map((c) => (c.id === updated.id ? updated : c))
                          );
                          try {
                            await testingApi.update(activeTestCase.id, { priority: val });
                            toast.success(`Priority set to ${val}`);
                          } catch (err) {}
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-[#0c1020] border border-slate-800 text-slate-200 focus:outline-none focus:border-emerald-500 text-xs cursor-pointer"
                      >
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Created: {new Date(activeTestCase.created_at).toLocaleDateString()}
                    </span>
                    <button
                      onClick={() => handleDeleteTestCase(activeTestCase.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold transition-colors cursor-pointer"
                    >
                      Delete Test Case
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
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
      {showNewRecordModal && (recordTargetCase || activeTestCase) && (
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
                    {(recordTargetCase || activeTestCase)?.title}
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
