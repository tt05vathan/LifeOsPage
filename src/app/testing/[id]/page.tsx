"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  testingApi,
  TestCase,
  TestCaseStep,
  TestRecord,
  userApi,
  UserProfile,
} from "../../../services/api";
import { useAuthStore } from "../../../stores/auth";
import {
  ArrowLeft,
  FlaskConical,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  PlayCircle,
  Clock,
  User,
  Trash2,
  Copy,
  CheckSquare,
  Square,
  Bug,
  Pencil,
  ArrowUp,
  ArrowDown,
  FileDown,
  Sparkles,
  ExternalLink,
  ChevronDown,
  Plus,
  X,
  Check,
  RotateCcw,
  CheckCheck,
  Calendar,
  Layers,
  ShieldCheck,
  Filter,
} from "lucide-react";
import {
  toast,
  confirmAction,
  getErrorMessage,
  PageLoading,
  EmptyState,
} from "../../../components/ui/feedback";
import {
  PRIORITY_CONFIG,
  STATUS_CONFIG,
  CATEGORIES,
  ENVIRONMENTS,
  TEMPLATES,
  generateMarkdownReport,
} from "../testing-constants";

export default function TestCaseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;
  const userName = useAuthStore((s) => s.name);

  const [testCase, setTestCase] = useState<TestCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [allProjects, setAllProjects] = useState<string[]>(["General"]);
  const [teamProfiles, setTeamProfiles] = useState<UserProfile[]>([]);

  // Checklist Filter (All / Pending / Passed)
  const [checklistFilter, setChecklistFilter] = useState<"all" | "pending" | "passed">("all");

  // Inline Title Editing
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitleValue, setEditTitleValue] = useState("");

  // In-place Step Editing
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepTitle, setEditStepTitle] = useState("");
  const [editStepExpected, setEditStepExpected] = useState("");

  // Add Step Form
  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepExpected, setNewStepExpected] = useState("");
  const newStepTitleInputRef = useRef<HTMLInputElement>(null);

  // Objective / Preconditions editing
  const [preconditions, setPreconditions] = useState("");
  const [isSavingPreconditions, setIsSavingPreconditions] = useState(false);

  // New Record Modal
  const [showNewRecordModal, setShowNewRecordModal] = useState(false);
  const [recordStatus, setRecordStatus] = useState<"passed" | "failed" | "blocked">("passed");
  const [recordEnvironment, setRecordEnvironment] = useState("QA");
  const [recordNotes, setRecordNotes] = useState("");
  const [recordDefectsUrl, setRecordDefectsUrl] = useState("");
  const [recordDuration, setRecordDuration] = useState("45s");
  const [recordVersion, setRecordVersion] = useState("v1.0.0");
  const [recordTesterName, setRecordTesterName] = useState("");

  // Load Test Case
  const loadTestCase = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await testingApi.get(id);
      setTestCase(data);
      setEditTitleValue(data.title);
      setPreconditions(data.description || "");
    } catch (err: any) {
      toast.error("Failed to load test case: " + getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTestCase();
  }, [id]);

  useEffect(() => {
    // Fetch project list & profiles for quick dropdowns
    testingApi
      .listProjects()
      .then((projs) => {
        if (projs && projs.length > 0) {
          setAllProjects(Array.from(new Set([...projs, "General"])));
        }
      })
      .catch(() => {});

    userApi
      .listUsers()
      .then((res) => {
        setTeamProfiles(res || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (userName) {
      setRecordTesterName(userName);
    }
  }, [userName]);

  // Statistics
  const steps = useMemo(() => testCase?.steps || [], [testCase?.steps]);
  const totalSteps = steps.length;
  const passedSteps = useMemo(() => steps.filter((s) => s.completed).length, [steps]);
  const pendingSteps = totalSteps - passedSteps;
  const progressPercent = totalSteps > 0 ? Math.round((passedSteps / totalSteps) * 100) : 0;

  // Filtered steps
  const visibleSteps = useMemo(() => {
    if (checklistFilter === "passed") return steps.filter((s) => s.completed);
    if (checklistFilter === "pending") return steps.filter((s) => !s.completed);
    return steps;
  }, [steps, checklistFilter]);

  // Save Title
  const handleSaveTitle = async () => {
    if (!testCase || !editTitleValue.trim()) {
      setIsEditingTitle(false);
      return;
    }
    const updated = { ...testCase, title: editTitleValue.trim() };
    setTestCase(updated);
    setIsEditingTitle(false);
    try {
      await testingApi.update(testCase.id, { title: editTitleValue.trim() });
      toast.success("Title updated");
    } catch (e: any) {
      toast.error("Failed to save title: " + getErrorMessage(e));
    }
  };

  // Update Status
  const handleUpdateStatus = async (status: string) => {
    if (!testCase) return;
    const updated = { ...testCase, status };
    setTestCase(updated);
    try {
      await testingApi.update(testCase.id, { status });
      toast.success(`Status updated to ${status.toUpperCase()}`);
    } catch (e: any) {
      toast.error("Failed to update status: " + getErrorMessage(e));
    }
  };

  // Move Project
  const handleMoveProject = async (project: string) => {
    if (!testCase) return;
    const updated = { ...testCase, project };
    setTestCase(updated);
    try {
      await testingApi.update(testCase.id, { project });
      toast.success(`Moved to project "${project}"`);
    } catch (e: any) {
      toast.error("Failed to move project: " + getErrorMessage(e));
    }
  };

  // Update Priority
  const handleUpdatePriority = async (priority: string) => {
    if (!testCase) return;
    const updated = { ...testCase, priority };
    setTestCase(updated);
    try {
      await testingApi.update(testCase.id, { priority });
      toast.success(`Priority set to ${priority}`);
    } catch (e: any) {
      toast.error("Failed to update priority: " + getErrorMessage(e));
    }
  };

  // Update Category
  const handleUpdateCategory = async (category: string) => {
    if (!testCase) return;
    const updated = { ...testCase, category };
    setTestCase(updated);
    try {
      await testingApi.update(testCase.id, { category });
      toast.success(`Category set to ${category}`);
    } catch (e: any) {
      toast.error("Failed to update category: " + getErrorMessage(e));
    }
  };

  // Save Preconditions & Notes
  const handleSavePreconditions = async () => {
    if (!testCase) return;
    setIsSavingPreconditions(true);
    try {
      await testingApi.update(testCase.id, { description: preconditions });
      setTestCase({ ...testCase, description: preconditions });
      toast.success("Objective & preconditions saved");
    } catch (e: any) {
      toast.error("Failed to save preconditions: " + getErrorMessage(e));
    } finally {
      setIsSavingPreconditions(false);
    }
  };

  // Step Toggle Checkmark
  const handleToggleStep = async (stepId: string, currentVal: boolean) => {
    if (!testCase) return;
    const nextVal = !currentVal;
    const updatedSteps = (testCase.steps || []).map((s) =>
      s.id === stepId ? { ...s, completed: nextVal } : s
    );
    const updatedCase = { ...testCase, steps: updatedSteps };
    setTestCase(updatedCase);

    try {
      await testingApi.updateStep(testCase.id, stepId, { completed: nextVal });
    } catch (e) {
      // fallback sync
      try {
        await testingApi.update(testCase.id, {
          steps: updatedSteps.map((s) => ({
            title: s.title,
            expected_result: s.expected_result,
            completed: s.completed,
          })),
        });
      } catch (err) {}
    }
  };

  // Step Add
  const handleAddStep = async () => {
    if (!testCase || !newStepTitle.trim()) return;

    try {
      const createdStep = await testingApi.createStep(testCase.id, {
        title: newStepTitle.trim(),
        expected_result: newStepExpected.trim() || undefined,
        completed: false,
        position: (testCase.steps || []).length,
      });

      const updatedSteps = [...(testCase.steps || []), createdStep];
      setTestCase({ ...testCase, steps: updatedSteps });
      setNewStepTitle("");
      setNewStepExpected("");
      toast.success("Verification step added to checklist!");
      newStepTitleInputRef.current?.focus();
    } catch (e) {
      // Local fallback
      const mockStep: TestCaseStep = {
        id: "step-" + Date.now(),
        test_case_id: testCase.id,
        title: newStepTitle.trim(),
        expected_result: newStepExpected.trim() || undefined,
        completed: false,
        position: (testCase.steps || []).length,
      };
      const updatedSteps = [...(testCase.steps || []), mockStep];
      setTestCase({ ...testCase, steps: updatedSteps });
      setNewStepTitle("");
      setNewStepExpected("");
      toast.success("Verification step added to checklist!");
      newStepTitleInputRef.current?.focus();
    }
  };

  // Step Move (Reorder)
  const handleMoveStep = async (index: number, direction: "up" | "down") => {
    if (!testCase || !testCase.steps) return;
    const stepsList = [...testCase.steps];
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= stepsList.length) return;

    const temp = stepsList[index];
    stepsList[index] = stepsList[targetIdx];
    stepsList[targetIdx] = temp;

    const updatedSteps = stepsList.map((s, idx) => ({ ...s, position: idx }));
    setTestCase({ ...testCase, steps: updatedSteps });

    try {
      await testingApi.update(testCase.id, {
        steps: updatedSteps.map((s) => ({
          title: s.title,
          expected_result: s.expected_result,
          completed: s.completed,
        })),
      });
      toast.success("Checklist reordered");
    } catch (e) {}
  };

  // Step Edit Save
  const handleSaveStepEdit = async (stepId: string) => {
    if (!testCase || !editStepTitle.trim()) return;
    const updatedSteps = (testCase.steps || []).map((s) =>
      s.id === stepId
        ? { ...s, title: editStepTitle.trim(), expected_result: editStepExpected.trim() || undefined }
        : s
    );
    setTestCase({ ...testCase, steps: updatedSteps });
    setEditingStepId(null);

    try {
      await testingApi.updateStep(testCase.id, stepId, {
        title: editStepTitle.trim(),
        expected_result: editStepExpected.trim() || undefined,
      });
      toast.success("Checklist step updated");
    } catch (e) {}
  };

  // Step Delete
  const handleDeleteStep = async (stepId: string) => {
    if (!testCase) return;
    const updatedSteps = (testCase.steps || []).filter((s) => s.id !== stepId);
    setTestCase({ ...testCase, steps: updatedSteps });

    try {
      await testingApi.deleteStep(testCase.id, stepId);
      toast.success("Checklist step deleted");
    } catch (e) {
      toast.success("Checklist step removed");
    }
  };

  // Batch Mark All Completed
  const handleMarkAllPassed = async () => {
    if (!testCase || (testCase.steps || []).length === 0) return;
    const updatedSteps = (testCase.steps || []).map((s) => ({ ...s, completed: true }));
    setTestCase({ ...testCase, steps: updatedSteps });

    try {
      await testingApi.update(testCase.id, {
        steps: updatedSteps.map((s) => ({
          title: s.title,
          expected_result: s.expected_result,
          completed: true,
        })),
      });
      toast.success("All checklist steps marked as PASSED!");
    } catch (e) {}
  };

  // Batch Reset All
  const handleResetChecklist = async () => {
    if (!testCase || (testCase.steps || []).length === 0) return;
    const updatedSteps = (testCase.steps || []).map((s) => ({ ...s, completed: false }));
    setTestCase({ ...testCase, steps: updatedSteps });

    try {
      await testingApi.update(testCase.id, {
        steps: updatedSteps.map((s) => ({
          title: s.title,
          expected_result: s.expected_result,
          completed: false,
        })),
      });
      toast.success("Checklist reset to pending");
    } catch (e) {}
  };

  // Append Template Steps
  const handleApplyTemplate = async (tpl: (typeof TEMPLATES)[number]) => {
    if (!testCase) return;
    const newStepsToAppend = tpl.steps.map((st, idx) => ({
      id: `tpl-${Date.now()}-${idx}`,
      test_case_id: testCase.id,
      title: st.title,
      expected_result: st.expected_result,
      completed: false,
      position: (testCase.steps || []).length + idx,
    }));

    const combined = [...(testCase.steps || []), ...newStepsToAppend];
    setTestCase({ ...testCase, steps: combined });

    try {
      await testingApi.update(testCase.id, {
        steps: combined.map((s) => ({
          title: s.title,
          expected_result: s.expected_result,
          completed: s.completed,
        })),
      });
      toast.success(`Appended ${tpl.steps.length} steps from "${tpl.name}"!`);
    } catch (e) {
      toast.success(`Appended ${tpl.steps.length} steps`);
    }
  };

  // Copy Markdown
  const handleCopyMarkdown = () => {
    if (!testCase) return;
    const md = generateMarkdownReport(testCase);
    navigator.clipboard.writeText(md);
    toast.success("Test case Markdown copied to clipboard!");
  };

  // Clone Test Case
  const handleCloneTestCase = async () => {
    if (!testCase) return;
    try {
      const cloned = await testingApi.create({
        title: `${testCase.title} (Clone)`,
        description: testCase.description,
        project: testCase.project,
        category: testCase.category,
        priority: testCase.priority,
        status: "draft",
        assignee: testCase.assignee,
        steps: (testCase.steps || []).map((s) => ({
          title: s.title,
          expected_result: s.expected_result,
          completed: false,
        })),
      });
      toast.success("Test case cloned successfully!");
      router.push(`/testing/${cloned.id}`);
    } catch (e: any) {
      toast.error("Failed to clone: " + getErrorMessage(e));
    }
  };

  // Delete Test Case
  const handleDeleteTestCase = async () => {
    if (!testCase) return;
    const confirmed = await confirmAction({
      title: "Delete Test Case?",
      message: `Are you sure you want to permanently delete "${testCase.title}" and its checklist?`,
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await testingApi.delete(testCase.id);
      toast.success("Test case deleted");
      router.push("/testing");
    } catch (e: any) {
      toast.error("Failed to delete: " + getErrorMessage(e));
    }
  };

  // Submit New Record
  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testCase) return;

    try {
      const createdRecord = await testingApi.createRecord(testCase.id, {
        status: recordStatus,
        environment: recordEnvironment,
        notes: recordNotes.trim() || undefined,
        defects_url: recordDefectsUrl.trim() || undefined,
        duration: recordDuration.trim() || undefined,
        version: recordVersion.trim() || undefined,
        tester_name: recordTesterName.trim() || userName || "QA Tester",
      });

      const updatedRecords = [createdRecord, ...(testCase.records || [])];
      setTestCase({
        ...testCase,
        status: recordStatus,
        records: updatedRecords,
      });

      setShowNewRecordModal(false);
      toast.success(`Execution run recorded as ${recordStatus.toUpperCase()}!`);
    } catch (err: any) {
      // Fallback
      const mockRecord: TestRecord = {
        id: "rec-" + Date.now(),
        test_case_id: testCase.id,
        status: recordStatus,
        environment: recordEnvironment,
        notes: recordNotes.trim() || undefined,
        defects_url: recordDefectsUrl.trim() || undefined,
        duration: recordDuration.trim() || undefined,
        version: recordVersion.trim() || undefined,
        tester_name: recordTesterName.trim() || userName || "QA Tester",
        executed_at: new Date().toISOString(),
      };
      setTestCase({
        ...testCase,
        status: recordStatus,
        records: [mockRecord, ...(testCase.records || [])],
      });
      setShowNewRecordModal(false);
      toast.success(`Execution run recorded as ${recordStatus.toUpperCase()}!`);
    }
  };

  // Delete Record
  const handleDeleteRecord = async (recordId: string) => {
    if (!testCase) return;
    const confirmed = await confirmAction({
      title: "Delete Test Record?",
      message: "Are you sure you want to delete this test execution record?",
      confirmLabel: "Delete",
      variant: "danger",
    });
    if (!confirmed) return;

    const updatedRecords = (testCase.records || []).filter((r) => r.id !== recordId);
    setTestCase({ ...testCase, records: updatedRecords });
    try {
      await testingApi.deleteRecord(testCase.id, recordId);
      toast.success("Execution record deleted");
    } catch (e) {
      toast.success("Execution record removed");
    }
  };

  if (loading) {
    return <PageLoading message="Loading test case specifications and checklist..." />;
  }

  if (!testCase) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <div className="p-8 rounded-2xl bg-[#090d1a] border border-slate-800 text-slate-400">
          <FlaskConical className="h-12 w-12 text-slate-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-100 mb-2">Test Case Not Found</h2>
          <p className="text-sm text-slate-400 mb-6">
            The requested test case may have been deleted or you do not have permission to view it.
          </p>
          <Link
            href="/testing"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Testing Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  const currentStatusConfig =
    STATUS_CONFIG[testCase.status.toLowerCase()] || STATUS_CONFIG.draft;
  const currentPriorityConfig =
    PRIORITY_CONFIG[testCase.priority || "Medium"] || PRIORITY_CONFIG.Medium;
  const StatusIcon = currentStatusConfig.icon;

  return (
    <div className="max-w-7xl mx-auto pb-16 space-y-6">
      {/* 1. TOP BREADCRUMB & ACTION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/testing"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800/90 hover:border-slate-700 text-slate-300 hover:text-white transition-all text-xs font-semibold cursor-pointer shadow-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Test Cases</span>
          </Link>

          <span className="text-slate-600">/</span>

          {/* Project Dropdown */}
          <div className="relative inline-block">
            <select
              value={testCase.project || "General"}
              onChange={(e) => handleMoveProject(e.target.value)}
              className="appearance-none pl-2.5 pr-7 py-1 rounded-lg font-bold bg-[#0d1222] text-slate-300 border border-slate-800 hover:border-emerald-500/50 text-xs focus:outline-none focus:border-emerald-500 cursor-pointer transition-colors"
              title="Click to move project"
            >
              {allProjects.map((p) => (
                <option key={p} value={p}>
                  📁 {p}
                </option>
              ))}
            </select>
            <ChevronDown className="h-3 w-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <span className="text-slate-600">/</span>

          {/* Category Dropdown */}
          <div className="relative inline-block">
            <select
              value={testCase.category || "Functional"}
              onChange={(e) => handleUpdateCategory(e.target.value)}
              className="appearance-none pl-2.5 pr-6 py-1 rounded-lg font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:border-emerald-500/50 text-xs focus:outline-none cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-slate-900 text-slate-200">
                  {c}
                </option>
              ))}
            </select>
            <ChevronDown className="h-3 w-3 text-emerald-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowNewRecordModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <PlayCircle className="h-4 w-4 stroke-[2.5]" />
            <span>+ Log Test Run</span>
          </button>

          <button
            onClick={handleCopyMarkdown}
            className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-emerald-400 border border-slate-800 transition-colors cursor-pointer"
            title="Export Markdown Report"
          >
            <FileDown className="h-4 w-4" />
          </button>

          <button
            onClick={handleCloneTestCase}
            className="p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 transition-colors cursor-pointer"
            title="Duplicate Test Case"
          >
            <Copy className="h-4 w-4" />
          </button>

          <button
            onClick={handleDeleteTestCase}
            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-colors cursor-pointer"
            title="Delete Test Case"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2. HERO TITLE & STATUS HEADER CARD */}
      <div className="p-6 rounded-2xl bg-[#090d18] border border-slate-800/90 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          {/* Title Area */}
          <div className="flex-1 min-w-[280px]">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                TC-{testCase.id.slice(0, 8)}
              </span>

              {/* Priority Selector */}
              <div className="relative inline-block">
                <select
                  value={testCase.priority || "Medium"}
                  onChange={(e) => handleUpdatePriority(e.target.value)}
                  className={`appearance-none pl-2 pr-5 py-0.5 rounded text-[10px] font-bold uppercase border cursor-pointer ${currentPriorityConfig.bg} ${currentPriorityConfig.color} ${currentPriorityConfig.border}`}
                >
                  <option value="Critical" className="bg-slate-900 text-rose-400 font-bold">
                    Critical Priority
                  </option>
                  <option value="High" className="bg-slate-900 text-orange-400 font-bold">
                    High Priority
                  </option>
                  <option value="Medium" className="bg-slate-900 text-amber-400 font-bold">
                    Medium Priority
                  </option>
                  <option value="Low" className="bg-slate-900 text-slate-400 font-bold">
                    Low Priority
                  </option>
                </select>
                <ChevronDown className="h-2.5 w-2.5 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {testCase.assignee && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  <User className="h-3 w-3 text-slate-500" />
                  {testCase.assignee}
                </span>
              )}
            </div>

            {/* Editable Title */}
            {isEditingTitle ? (
              <div className="flex items-center gap-2 mt-2">
                <input
                  type="text"
                  value={editTitleValue}
                  onChange={(e) => setEditTitleValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSaveTitle()}
                  autoFocus
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#14192b] border border-emerald-500 text-lg font-bold text-slate-100 focus:outline-none"
                />
                <button
                  onClick={handleSaveTitle}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Save
                </button>
                <button
                  onClick={() => setIsEditingTitle(false)}
                  className="px-3 py-2 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <h1
                onClick={() => setIsEditingTitle(true)}
                className="text-2xl font-black text-slate-100 hover:text-emerald-300 transition-colors cursor-pointer flex items-center gap-2.5 group leading-snug tracking-tight"
                title="Click to edit title"
              >
                <span>{testCase.title}</span>
                <Pencil className="h-4 w-4 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </h1>
            )}
          </div>

          {/* Status Switcher Bar */}
          <div className="flex flex-col items-end gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Test Case Status
            </span>
            <div className="flex items-center gap-1.5 bg-[#060912] p-1.5 rounded-xl border border-slate-800">
              {(["passed", "failed", "blocked", "active", "draft"] as const).map((st) => {
                const isCur = testCase.status.toLowerCase() === st;
                const cfg = STATUS_CONFIG[st];
                const Icon = cfg.icon;
                return (
                  <button
                    key={st}
                    onClick={() => handleUpdateStatus(st)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      isCur
                        ? `${cfg.bg} ${cfg.color} ${cfg.border} border ring-1 ring-current shadow-md`
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{cfg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. MAIN WORKSPACE: TWO COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* ========================================================
            LEFT COLUMN (2/3 width): THE VERIFICATION CHECKLIST
            (HIGH CLARITY, PROMINENT, SPACIOUS)
           ======================================================== */}
        <div className="lg:col-span-2 space-y-6">
          {/* A. CHECKLIST PROGRESS & CONTROL BANNER */}
          <div className="p-5 rounded-2xl bg-[#090d1a] border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-100 tracking-tight">
                      Verification Checklist
                    </h2>
                    <p className="text-xs text-slate-400">
                      Validate each step and check off items as they pass validation.
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Batch Controls */}
              {totalSteps > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleMarkAllPassed}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark All Passed</span>
                  </button>

                  <button
                    onClick={handleResetChecklist}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset All</span>
                  </button>
                </div>
              )}
            </div>

            {/* Visual Progress Bar & Summary Stats */}
            <div className="p-4 rounded-xl bg-[#070b16] border border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-sm text-slate-100">
                    {progressPercent}% Complete
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-emerald-400 font-semibold">
                    {passedSteps} of {totalSteps} Passed
                  </span>
                  {pendingSteps > 0 && (
                    <>
                      <span className="text-slate-500">•</span>
                      <span className="text-amber-400/90 font-medium">
                        {pendingSteps} Remaining
                      </span>
                    </>
                  )}
                </div>

                {/* Filter Pills */}
                {totalSteps > 0 && (
                  <div className="flex items-center gap-1 bg-[#0b1020] p-1 rounded-lg border border-slate-800 text-[11px]">
                    <button
                      onClick={() => setChecklistFilter("all")}
                      className={`px-2.5 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        checklistFilter === "all"
                          ? "bg-slate-700 text-white"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      All ({totalSteps})
                    </button>
                    <button
                      onClick={() => setChecklistFilter("pending")}
                      className={`px-2.5 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        checklistFilter === "pending"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Pending ({pendingSteps})
                    </button>
                    <button
                      onClick={() => setChecklistFilter("passed")}
                      className={`px-2.5 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                        checklistFilter === "passed"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Passed ({passedSteps})
                    </button>
                  </div>
                )}
              </div>

              {/* Progress track */}
              <div className="h-3 w-full bg-slate-900 rounded-full overflow-hidden p-0.5 border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPercent === 100
                      ? "bg-gradient-to-r from-emerald-500 to-teal-400 shadow-md shadow-emerald-500/30"
                      : progressPercent > 0
                      ? "bg-gradient-to-r from-emerald-500 to-sky-400"
                      : "bg-slate-700"
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* B. CHECKLIST ITEMS LIST (CLEAR, SPACIOUS & HIGH VISIBILITY) */}
          <div className="space-y-3">
            {totalSteps === 0 ? (
              <div className="p-10 text-center rounded-2xl bg-[#090d18] border border-slate-800 text-slate-400 space-y-3">
                <CheckSquare className="h-10 w-10 text-slate-600 mx-auto" />
                <h3 className="text-base font-bold text-slate-200">No Checklist Steps Defined</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Build your verification checklist below by typing step actions and expected
                  outcomes, or click any template preset to get started quickly.
                </p>
              </div>
            ) : visibleSteps.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#090d18] border border-slate-800 text-slate-400 text-xs">
                No checklist steps match the active filter "{checklistFilter}".
              </div>
            ) : (
              visibleSteps.map((step, idx) => {
                const stepIndex = steps.findIndex((s) => s.id === step.id);
                const isFirst = stepIndex === 0;
                const isLast = stepIndex === steps.length - 1;

                return (
                  <div
                    key={step.id || idx}
                    className={`p-4 rounded-2xl border transition-all duration-200 group/step shadow-md ${
                      step.completed
                        ? "bg-emerald-950/15 border-emerald-500/30 hover:border-emerald-500/50"
                        : "bg-[#090d18] border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    {editingStepId === step.id ? (
                      /* EDITING MODE FOR STEP */
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                            Editing Step #{stepIndex + 1}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Update action & expected result
                          </span>
                        </div>
                        <input
                          type="text"
                          value={editStepTitle}
                          onChange={(e) => setEditStepTitle(e.target.value)}
                          placeholder="Verification check / step action"
                          className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-emerald-500 text-xs font-semibold text-slate-100 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editStepExpected}
                          onChange={(e) => setEditStepExpected(e.target.value)}
                          placeholder="Expected result / outcome (optional)"
                          className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-xs text-slate-100 focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleSaveStepEdit(step.id!)}
                            className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                          >
                            Save Step
                          </button>
                          <button
                            onClick={() => setEditingStepId(null)}
                            className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* VIEW MODE FOR STEP (CLEAR & SPACIOUS) */
                      <div className="flex items-start gap-3.5">
                        {/* Interactive Checkbox */}
                        <button
                          onClick={() => handleToggleStep(step.id!, step.completed)}
                          className={`mt-0.5 p-1 rounded-lg transition-all transform active:scale-90 cursor-pointer ${
                            step.completed
                              ? "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30 hover:bg-emerald-400"
                              : "bg-[#101526] border-2 border-slate-700 text-transparent hover:border-emerald-400"
                          }`}
                          title={step.completed ? "Mark as pending" : "Mark as passed"}
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                        </button>

                        {/* Step Details & Clear Expected Result */}
                        <div className="flex-1 min-w-0">
                          {/* Step Header Badge row */}
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span
                              className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${
                                step.completed
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  : "bg-slate-800 text-slate-400 border border-slate-700"
                              }`}
                            >
                              STEP {String(stepIndex + 1).padStart(2, "0")}
                            </span>

                            {step.completed ? (
                              <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>PASSED</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500">
                                PENDING
                              </span>
                            )}
                          </div>

                          {/* Step Title / Action */}
                          <p
                            onClick={() => {
                              setEditingStepId(step.id!);
                              setEditStepTitle(step.title);
                              setEditStepExpected(step.expected_result || "");
                            }}
                            className={`text-sm font-semibold cursor-pointer hover:text-emerald-300 transition-colors leading-relaxed ${
                              step.completed ? "line-through text-slate-400" : "text-slate-100"
                            }`}
                            title="Click to edit step"
                          >
                            {step.title}
                          </p>

                          {/* CLEAR EXPECTED RESULT CALLOUT */}
                          {step.expected_result && (
                            <div className="mt-2.5 px-3.5 py-2 rounded-xl bg-[#060a14] border border-emerald-500/20 text-xs flex items-start gap-2.5">
                              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0 mt-0.5">
                                Expected Result
                              </span>
                              <span className="text-slate-300 font-mono text-[11px] leading-relaxed">
                                {step.expected_result}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Step Action Controls (Reorder, Edit, Delete) */}
                        <div className="flex items-center gap-1 opacity-60 group-hover/step:opacity-100 transition-opacity shrink-0">
                          <button
                            onClick={() => handleMoveStep(stepIndex, "up")}
                            disabled={isFirst}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-20 transition-colors cursor-pointer"
                            title="Move step up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleMoveStep(stepIndex, "down")}
                            disabled={isLast}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-20 transition-colors cursor-pointer"
                            title="Move step down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingStepId(step.id!);
                              setEditStepTitle(step.title);
                              setEditStepExpected(step.expected_result || "");
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-300 hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Edit step"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteStep(step.id!)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title="Delete step"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* C. PROMINENT "+ ADD STEP TO CHECKLIST" SECTION */}
          <div className="p-5 rounded-2xl bg-[#090d18] border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Plus className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-200 uppercase tracking-wider">
                  Add Verification Step
                </h3>
              </div>
              <span className="text-[11px] text-slate-500">
                Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">Enter</kbd>{" "}
                to quickly append
              </span>
            </div>

            {/* Quick Template Presets Bar */}
            <div className="p-3 rounded-xl bg-[#060912] border border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-slate-400 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span>Append Step Presets:</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className="px-2.5 py-1 rounded-lg bg-[#0e1322] hover:bg-emerald-500/20 hover:text-emerald-300 text-slate-300 border border-slate-800 text-[11px] font-bold transition-all cursor-pointer"
                  >
                    + {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Step Inputs */}
            <div className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Step Action / Verification Check *
                </label>
                <input
                  ref={newStepTitleInputRef}
                  type="text"
                  placeholder="e.g. Enter invalid password format and click login"
                  value={newStepTitle}
                  onChange={(e) => setNewStepTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddStep()}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#101526] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Expected Result / Outcome (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Inline error 'Password must contain at least 8 characters' is displayed"
                    value={newStepExpected}
                    onChange={(e) => setNewStepExpected(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddStep()}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#101526] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    onClick={handleAddStep}
                    disabled={!newStepTitle.trim()}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs transition-all shrink-0 cursor-pointer shadow-md shadow-emerald-500/20"
                  >
                    + Add Step
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================
            RIGHT COLUMN (1/3 width): PRECONDITIONS & AUDIT HISTORY
           ======================================================== */}
        <div className="space-y-6">
          {/* A. OBJECTIVE & PRECONDITIONS CARD */}
          <div className="p-5 rounded-2xl bg-[#090d18] border border-slate-800 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Objective & Preconditions
              </h3>
              <button
                onClick={handleSavePreconditions}
                disabled={isSavingPreconditions}
                className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                {isSavingPreconditions ? "Saving..." : "Save"}
              </button>
            </div>
            <textarea
              rows={5}
              value={preconditions}
              onChange={(e) => setPreconditions(e.target.value)}
              onBlur={handleSavePreconditions}
              placeholder="Preconditions, required test data, environment requirements, mock accounts..."
              className="w-full p-3.5 rounded-xl bg-[#060a14] border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 leading-relaxed font-sans"
            />
          </div>

          {/* B. EXECUTION RECORDS & AUDIT TRAIL */}
          <div className="p-5 rounded-2xl bg-[#090d18] border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                  Execution Records
                </h3>
                <p className="text-[11px] text-slate-500">
                  Audit trail of all logged test runs.
                </p>
              </div>
              <button
                onClick={() => setShowNewRecordModal(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log Run</span>
              </button>
            </div>

            {/* List of records */}
            {(testCase.records || []).length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-[#060a14] border border-slate-800/80 text-slate-400 text-xs space-y-2">
                <Clock className="h-5 w-5 text-slate-600 mx-auto" />
                <p className="font-semibold text-slate-300">No execution runs yet</p>
                <p className="text-[11px] text-slate-500">
                  Click "+ Log Run" to record QA test runs, environment, and error logs.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {(testCase.records || []).map((rec) => {
                  const statusCfg =
                    STATUS_CONFIG[rec.status.toLowerCase()] || STATUS_CONFIG.draft;
                  const RecIcon = statusCfg.icon;

                  return (
                    <div
                      key={rec.id}
                      className="p-3.5 rounded-xl bg-[#060a14] border border-slate-800/80 space-y-2 relative group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border ${statusCfg.bg} ${statusCfg.color} ${statusCfg.border}`}
                          >
                            <RecIcon className="h-3 w-3" />
                            {statusCfg.label}
                          </span>
                          {rec.environment && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                              {rec.environment}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500">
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
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {/* Tester, duration, defect */}
                      <div className="flex items-center gap-2.5 text-[11px] text-slate-400 flex-wrap">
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
                          <span className="flex items-center gap-1 text-rose-400 font-semibold truncate max-w-[180px]">
                            <Bug className="h-3 w-3 shrink-0" />
                            {rec.defects_url}
                          </span>
                        )}
                      </div>

                      {/* Notes */}
                      {rec.notes && (
                        <div className="p-2 rounded-lg bg-[#0a0f1d] border border-slate-800/60 text-[11px] text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
                          {rec.notes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* C. METADATA INFO CARD */}
          <div className="p-5 rounded-2xl bg-[#090d18] border border-slate-800 text-xs text-slate-400 space-y-2.5">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Specification Details
            </h4>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-500">Project:</span>
              <span className="font-semibold text-slate-200">{testCase.project || "General"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-500">Category:</span>
              <span className="font-semibold text-emerald-400">{testCase.category || "Functional"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-500">Priority:</span>
              <span className="font-semibold text-slate-200">{testCase.priority || "Medium"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/60">
              <span className="text-slate-500">Assignee:</span>
              <span className="font-semibold text-slate-200">{testCase.assignee || "Unassigned"}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Created:</span>
              <span>{new Date(testCase.created_at).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. MODAL: LOG NEW EXECUTION RECORD */}
      {showNewRecordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            onClick={() => setShowNewRecordModal(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-lg bg-[#090d1a] border border-slate-800 rounded-2xl shadow-2xl p-6 z-10 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <PlayCircle className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-100">Log Test Execution Run</h3>
                  <p className="text-[11px] text-slate-400">
                    Record verification verdict, test environment, and notes.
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

            <form
              onSubmit={handleCreateRecord}
              className="flex-1 overflow-y-auto custom-scrollbar py-4 space-y-4 text-xs"
            >
              {/* Outcome status selector */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Test Execution Result *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["passed", "failed", "blocked"] as const).map((st) => {
                    const cfg = STATUS_CONFIG[st];
                    const Icon = cfg.icon;
                    const isSelected = recordStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setRecordStatus(st)}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          isSelected
                            ? `${cfg.bg} ${cfg.color} ${cfg.border} ring-2 ring-current font-black`
                            : "bg-[#0f1424] border-slate-800 text-slate-400 hover:bg-[#141b30]"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span className="uppercase text-[11px]">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Environment & Duration */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Environment
                  </label>
                  <select
                    value={recordEnvironment}
                    onChange={(e) => setRecordEnvironment(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {ENVIRONMENTS.map((env) => (
                      <option key={env} value={env}>
                        {env}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Run Duration
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 45s, 3m 20s"
                    value={recordDuration}
                    onChange={(e) => setRecordDuration(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Build Version & Defect Ticket */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Build / Version
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. v2.1.0-rc3"
                    value={recordVersion}
                    onChange={(e) => setRecordVersion(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                    Defect URL / Issue Link
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. #BUG-142 or Jira link"
                    value={recordDefectsUrl}
                    onChange={(e) => setRecordDefectsUrl(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Tester Name */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Tester / Verified By
                </label>
                <input
                  type="text"
                  value={recordTesterName}
                  onChange={(e) => setRecordTesterName(e.target.value)}
                  placeholder="e.g. John Doe (QA)"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Observations & Logs */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1">
                  Execution Notes & Observations
                </label>
                <textarea
                  rows={3}
                  value={recordNotes}
                  onChange={(e) => setRecordNotes(e.target.value)}
                  placeholder="Observed actual results, stack traces, console warnings..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#121626] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowNewRecordModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black transition-all cursor-pointer shadow-md shadow-emerald-500/20"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
