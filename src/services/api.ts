import axios, { AxiosRequestConfig, AxiosResponse } from "axios";
import { useAuthStore } from "../stores/auth";

const GET_STALL_TIMEOUT_MS = 2000;
const DIRECT_RETRY_TIMEOUT_MS = 15000;

function resolveApiUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
    const isPrivateLan =
      hostname.startsWith("192.168.") ||
      hostname.startsWith("10.") ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
      hostname.endsWith(".local");

    // In a browser on production (e.g. vercel.app, custom domains)
    if (!isLocalhost && !isPrivateLan) {
      if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
        return envUrl;
      }
      return envUrl || "";
    }

    // On local LAN devices (e.g. testing from mobile on same Wi-Fi)
    if (isPrivateLan && (!envUrl || envUrl.includes("localhost"))) {
      return `http://${hostname}:8001`;
    }
  }

  if (envUrl && !envUrl.includes(":8000")) {
    return envUrl;
  }

  return "http://127.0.0.1:8001";
}

function resolveDirectBackendUrl(baseUrl: string): string {
  const envDirect = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  if (envDirect) {
    return envDirect;
  }
  // Prefer 127.0.0.1 over localhost on Windows to avoid IPv6 (::1) connection stalls
  if (baseUrl.includes("://localhost")) {
    return baseUrl.replace("://localhost", "://127.0.0.1");
  }
  return baseUrl;
}

export const API_URL = resolveApiUrl();
export const DIRECT_BACKEND_URL = resolveDirectBackendUrl(API_URL);

export const api = axios.create({
  baseURL: API_URL,
});

// Auto-attach authorization token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global error handler (e.g. redirect to login on 401 Unauthorized or 403 Forbidden)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      const isAuthRequest = error.config?.url?.endsWith("/auth/login") || error.config?.url?.endsWith("/auth/verify-vault");
      if (!isAuthRequest) {
        useAuthStore.getState().logout();
        if (typeof window !== "undefined" && window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  }
);

// Deduplicate concurrent identical GET requests and cancel/retry directly against the backend after 2s
const inFlightGets = new Map<string, Promise<AxiosResponse<unknown>>>();
const rawApiGet = api.get.bind(api);

function buildGetDedupKey(url: string, config?: AxiosRequestConfig): string {
  const token = useAuthStore.getState().token || "";
  const params = config?.params ? JSON.stringify(config.params) : "";
  return `${token}|${url}|${params}`;
}

api.get = function fastGet<T = unknown, R = AxiosResponse<T>, D = unknown>(
  url: string,
  config?: AxiosRequestConfig<D>
): Promise<R> {
  // Respect caller-provided AbortSignal or explicit custom timeout
  if (config?.signal || config?.timeout) {
    return rawApiGet<T, R, D>(url, config);
  }

  const dedupKey = buildGetDedupKey(url, config);
  const existing = inFlightGets.get(dedupKey);
  if (existing) {
    return existing as Promise<R>;
  }

  const runGet = async (): Promise<AxiosResponse<T>> => {
    const controller = new AbortController();
    let timedOutAt2s = false;
    const stallTimer = setTimeout(() => {
      timedOutAt2s = true;
      controller.abort();
    }, GET_STALL_TIMEOUT_MS);

    try {
      return await rawApiGet<T, AxiosResponse<T>, D>(url, {
        ...config,
        signal: controller.signal,
      });
    } catch (err) {
      if (timedOutAt2s && axios.isCancel(err)) {
        // Stalled/queued >2s: cancel and call backend server directly on a fresh connection
        return await rawApiGet<T, AxiosResponse<T>, D>(url, {
          ...config,
          baseURL: DIRECT_BACKEND_URL,
          timeout: DIRECT_RETRY_TIMEOUT_MS,
        });
      }
      throw err;
    } finally {
      clearTimeout(stallTimer);
    }
  };

  const promise = runGet().finally(() => {
    inFlightGets.delete(dedupKey);
  });

  inFlightGets.set(dedupKey, promise as Promise<AxiosResponse<unknown>>);
  return promise as Promise<R>;
};

export default api;

// Authentication APIs
export const authApi = {
  login: async (name: string, password: string) => {
    const res = await api.post("/auth/login", { name, password });
    return res.data; // returns { access_token, role, name }
  },
  verifyVault: async (passcode: string) => {
    const res = await api.post("/auth/verify-vault", { passcode });
    return res.data;
  },
};

// User Profile APIs
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatar_url: string;
  role: string;
  created_at: string;
}
let cachedProfile: { token: string | null; data: UserProfile; fetchedAt: number } | null = null;
const PROFILE_CACHE_TTL_MS = 60_000;

export const userApi = {
  getProfile: async () => {
    const token = useAuthStore.getState().token;
    if (
      cachedProfile &&
      cachedProfile.token === token &&
      Date.now() - cachedProfile.fetchedAt < PROFILE_CACHE_TTL_MS
    ) {
      return cachedProfile.data;
    }
    const res = await api.get<UserProfile>("/users/me");
    cachedProfile = { token, data: res.data, fetchedAt: Date.now() };
    return res.data;
  },
  updateProfile: async (data: Partial<UserProfile>) => {
    const res = await api.put<UserProfile>("/users/me", data);
    cachedProfile = { token: useAuthStore.getState().token, data: res.data, fetchedAt: Date.now() };
    return res.data;
  },
  listUsers: async () => {
    const res = await api.get<UserProfile[]>("/users");
    return res.data;
  },
  createUser: async (data: { name: string; password: string; email?: string; role?: string; avatar_url?: string }) => {
    const res = await api.post<UserProfile>("/users", data);
    return res.data;
  },
  deleteUser: async (userId: string) => {
    await api.delete(`/users/${userId}`);
  },
};

// Notes & Knowledge APIs
export interface NoteListItem {
  id: string;
  title: string;
  category?: string;
  collection_name?: string;
  tags?: string[];
  is_favorite: boolean;
  share_token?: string | null;
  created_at: string;
  updated_at: string;
  content?: string;
}

export interface Note extends NoteListItem {
  content: string;
}

export interface SharedNote {
  id: string;
  title: string;
  content: string;
  category?: string;
  collection_name?: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
}
export interface NoteListParams {
  collection_name?: string;
  date?: string;
}

export const notesApi = {
  list: async (params?: NoteListParams) => {
    const queryParams: Record<string, string> = {};
    if (params?.collection_name) {
      queryParams.collection_name = params.collection_name;
    }
    if (params?.date && params.date.toLowerCase() !== "all") {
      queryParams.date = params.date;
    }
    const res = await api.get<NoteListItem[]>("/notes", { params: queryParams });
    return res.data;
  },
  getCollections: async () => {
    const res = await api.get<string[]>("/notes/collections");
    return res.data;
  },
  get: async (id: string) => {
    const res = await api.get<Note>(`/notes/${id}`);
    return res.data;
  },
  getContent: async (id: string) => {
    const res = await api.get<{ id: string; content: string }>(`/notes/${id}/content`);
    return res.data;
  },
  create: async (data: Partial<Note>) => {
    const res = await api.post<Note>("/notes", data);
    return res.data;
  },
  update: async (id: string, data: Partial<Note>) => {
    const res = await api.put<Note>(`/notes/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/notes/${id}`);
  },
  importMarkdown: async (formData: FormData) => {
    const res = await api.post<Note>("/notes/import-markdown", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return res.data;
  },
  share: async (id: string) => {
    const res = await api.post<{ share_token: string }>(`/notes/${id}/share`);
    return res.data;
  },
  revokeShare: async (id: string) => {
    await api.delete(`/notes/${id}/share`);
  },
  getShared: async (shareToken: string) => {
    const res = await axios.get<SharedNote>(`${API_URL}/notes/shared/${encodeURIComponent(shareToken)}`);
    return res.data;
  },
};

export const knowledgeApi = {
  list: async () => {
    const res = await api.get<Note[]>("/knowledge");
    return res.data;
  },
  get: async (id: string) => {
    const res = await api.get<Note>(`/knowledge/${id}`);
    return res.data;
  },
  create: async (data: Partial<Note>) => {
    const res = await api.post<Note>("/knowledge", data);
    return res.data;
  },
  update: async (id: string, data: Partial<Note>) => {
    const res = await api.put<Note>(`/knowledge/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/knowledge/${id}`);
  },
  getCollections: async () => {
    const res = await api.get<string[]>("/knowledge/collections");
    return res.data;
  },
  getByCollection: async (name: string) => {
    const res = await api.get<Note[]>(`/knowledge/collection/${name}`);
    return res.data;
  },
};

// Tasks APIs
export interface TaskSubtask {
  id?: string;
  title: string;
  completed: boolean;
  position?: number;
}

export interface TaskActivity {
  id: string;
  user: string;
  action: string;
  timestamp: string;
}

export interface TaskLog {
  id: string;
  task_id: string;
  completed_date: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  due_date?: string;
  priority?: string;
  category?: string;
  assignee?: string;
  project?: string;
  status: string;
  completed: boolean;
  created_at: string;
  subtasks?: TaskSubtask[];
  activity?: TaskActivity[];
  logs: TaskLog[];
}
export interface TaskListParams {
  project?: string;
  date?: string;
}

export const tasksApi = {
  list: async (projectOrParams?: string | TaskListParams) => {
    const params: Record<string, string> = {};
    if (typeof projectOrParams === "string") {
      if (projectOrParams && projectOrParams !== "all") {
        params.project = projectOrParams;
      }
    } else if (projectOrParams) {
      if (projectOrParams.project && projectOrParams.project !== "all") {
        params.project = projectOrParams.project;
      }
      if (projectOrParams.date && projectOrParams.date.toLowerCase() !== "all") {
        params.date = projectOrParams.date;
      }
    }
    const res = await api.get<Task[]>("/tasks", { params });
    return res.data;
  },
  listProjects: async () => {
    const res = await api.get<string[]>("/tasks/projects");
    return res.data;
  },
  create: async (data: Partial<Task>) => {
    const res = await api.post<Task>("/tasks", data);
    return res.data;
  },
  update: async (id: string, data: Partial<Task>) => {
    const res = await api.put<Task>(`/tasks/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/tasks/${id}`);
  },
  complete: async (id: string) => {
    const res = await api.post<Task>(`/tasks/${id}/complete`);
    return res.data;
  },
  uncomplete: async (id: string) => {
    const res = await api.post<Task>(`/tasks/${id}/uncomplete`);
    return res.data;
  },
  createSubtask: async (taskId: string, data: { title: string; completed?: boolean; id?: string }) => {
    const res = await api.post<TaskSubtask>(`/tasks/${taskId}/subtasks`, data);
    return res.data;
  },
  updateSubtask: async (taskId: string, subtaskId: string, data: { title?: string; completed?: boolean }) => {
    const res = await api.put<TaskSubtask>(`/tasks/${taskId}/subtasks/${subtaskId}`, data);
    return res.data;
  },
  deleteSubtask: async (taskId: string, subtaskId: string) => {
    await api.delete(`/tasks/${taskId}/subtasks/${subtaskId}`);
  },
};

// Calendar APIs
export interface CalendarEvent {
  id: string;
  title?: string;
  description?: string;
  start_datetime?: string;
  end_datetime?: string;
  all_day: boolean;
  created_at: string;
}
export const calendarApi = {
  list: async () => {
    const res = await api.get<CalendarEvent[]>("/events");
    return res.data;
  },
  create: async (data: Partial<CalendarEvent>) => {
    const res = await api.post<CalendarEvent>("/events", data);
    return res.data;
  },
  update: async (id: string, data: Partial<CalendarEvent>) => {
    const res = await api.put<CalendarEvent>(`/events/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/events/${id}`);
  },
};

// Journal APIs
export interface JournalEntry {
  id: string;
  title?: string;
  content?: string;
  mood?: string;
  created_at: string;
}
export const journalApi = {
  list: async () => {
    const res = await api.get<JournalEntry[]>("/journal");
    return res.data;
  },
  create: async (data: Partial<JournalEntry>) => {
    const res = await api.post<JournalEntry>("/journal", data);
    return res.data;
  },
  update: async (id: string, data: Partial<JournalEntry>) => {
    const res = await api.put<JournalEntry>(`/journal/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/journal/${id}`);
  },
};

// Secret Notes APIs
export interface SecretNote {
  id: string;
  title?: string;
  content?: string;
  created_at: string;
}
export const secretNotesApi = {
  list: async () => {
    const res = await api.get<SecretNote[]>("/secret-notes");
    return res.data;
  },
  get: async (id: string) => {
    const res = await api.get<SecretNote>(`/secret-notes/${id}`);
    return res.data;
  },
  create: async (data: Partial<SecretNote>) => {
    const res = await api.post<SecretNote>("/secret-notes", data);
    return res.data;
  },
  update: async (id: string, data: Partial<SecretNote>) => {
    const res = await api.put<SecretNote>(`/secret-notes/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/secret-notes/${id}`);
  },
};

// Habits APIs
export interface HabitLog {
  id: string;
  habit_id: string;
  completed_date: string;
}
export interface Habit {
  id: string;
  name: string;
  created_at: string;
  logs: HabitLog[];
  streak: number;
}
export const habitsApi = {
  list: async () => {
    const res = await api.get<Habit[]>("/habits");
    return res.data;
  },
  create: async (data: Partial<Habit>) => {
    const res = await api.post<Habit>("/habits", data);
    return res.data;
  },
  check: async (id: string) => {
    const res = await api.post<Habit>(`/habits/${id}/check`);
    return res.data;
  },
  uncheck: async (id: string) => {
    const res = await api.post<Habit>(`/habits/${id}/uncheck`);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/habits/${id}`);
  },
};

// Goals APIs
export interface Goal {
  id: string;
  title: string;
  target_value?: number;
  current_value: number;
  created_at: string;
}
export const goalsApi = {
  list: async () => {
    const res = await api.get<Goal[]>("/goals");
    return res.data;
  },
  create: async (data: Partial<Goal>) => {
    const res = await api.post<Goal>("/goals", data);
    return res.data;
  },
  update: async (id: string, data: Partial<Goal>) => {
    const res = await api.put<Goal>(`/goals/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/goals/${id}`);
  },
};

// Dashboard Summary APIs
export interface DashboardSummary {
  pending_tasks: number;
  completed_today: number;
  upcoming_events: number;
  journal_entries: number;
  habit_streak: number;
  goal_progress: number;
  knowledge_notes: number;
  knowledge_collections: number;
  recent_knowledge_notes: number;
}
export const dashboardApi = {
  getSummary: async () => {
    const res = await api.get<DashboardSummary>("/dashboard");
    return res.data;
  },
};

// Global Search APIs
export interface SearchResult {
  id: string;
  type: string;
  title: string;
  snippet?: string;
}
export const searchApi = {
  query: async (q: string) => {
    const res = await api.get<SearchResult[]>(`/search?q=${encodeURIComponent(q)}`);
    return res.data;
  },
};

// Expense Tracker APIs
export interface ExpenseTransaction {
  id: string;
  type: "credit" | "debit";
  amount: number;
  payer: "Vat" | "Sagar" | "Joint Account" | string;
  category: string;
  description?: string;
  date: string;
  created_at: string;
  balance_after?: number;
}
export interface ExpenseSummary {
  total_credits: number;
  total_debits: number;
  credits_by_me: number;
  credits_by_friend: number;
  joint_account_balance: number;
  net_balance_status: string;
  net_balance_amount: number;
}
export interface ExpenseTransactionList {
  items: ExpenseTransaction[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}
export const expensesApi = {
  list: async (year?: number, month?: number, type?: string, page: number = 1, limit: number = 10) => {
    const params = new URLSearchParams();
    if (year) params.append("year", year.toString());
    if (month) params.append("month", month.toString());
    if (type && type !== "all") params.append("type", type);
    params.append("page", page.toString());
    params.append("limit", limit.toString());
    
    const res = await api.get<ExpenseTransactionList>(`/expenses?${params.toString()}`);
    return res.data;
  },
  create: async (data: Partial<ExpenseTransaction>) => {
    const res = await api.post<ExpenseTransaction>("/expenses", data);
    return res.data;
  },
  update: async (id: string, data: Partial<ExpenseTransaction>) => {
    const res = await api.patch<ExpenseTransaction>(`/expenses/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/expenses/${id}`);
  },
  getSummary: async (year?: number, month?: number) => {
    const params = year && month ? `?year=${year}&month=${month}` : "";
    const res = await api.get<ExpenseSummary>(`/expenses/summary${params}`);
    return res.data;
  },
};

// Academy APIs
export interface Topic {
  id: string;
  title: string;
  order: number;
  estimated_hours: number;
  status: "completed" | "current" | "locked";
  completed_date?: string;
  quiz_score?: number;
  time_spent?: number;
}

export interface Phase {
  id: string;
  title: string;
  order: number;
  description?: string;
  topics: Topic[];
}

export interface DailyLesson {
  id: string;
  topic_id?: string;
  is_revision: boolean;
  title: string;
  markdown_content: string;
  generated_date: string;
  completed: boolean;
  completed_at?: string;
  quiz_score?: number;
  time_spent: number;
}

export interface LessonNote {
  id: string;
  lesson_id: string;
  note_id?: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface Concept {
  id: string;
  concept_name: string;
  category: string;
  lesson_id: string;
  completion_date: string;
  notes?: string;
  lesson_title: string;
}

export interface HistoryItem {
  id: string;
  title: string;
  generated_date: string;
  completed: boolean;
  completed_at?: string;
  time_spent: number;
  quiz_score?: number;
  is_revision: boolean;
}

export interface AcademySummary {
  today_topic?: string;
  estimated_time?: string;
  current_phase?: string;
  progress_percentage: number;
  lesson_id?: string;
  has_active_lesson: boolean;
  is_revision_day: boolean;
}

export const academyApi = {
  getSummary: async () => {
    const res = await api.get<AcademySummary>("/academy/summary");
    return res.data;
  },
  getRoadmap: async () => {
    const res = await api.get<Phase[]>("/academy/roadmap");
    return res.data;
  },
  getTodayLesson: async () => {
    const res = await api.get<DailyLesson>("/academy/today");
    return res.data;
  },
  getLesson: async (id: string) => {
    const res = await api.get<DailyLesson>(`/academy/lessons/${id}`);
    return res.data;
  },
  completeLesson: async (id: string, quiz_score: number, time_spent: number) => {
    const res = await api.post<DailyLesson>(`/academy/lessons/${id}/complete`, {
      quiz_score,
      time_spent,
    });
    return res.data;
  },
  updateProgress: async (id: string, seconds: number) => {
    const res = await api.post(`/academy/lessons/${id}/progress?seconds=${seconds}`);
    return res.data;
  },
  getNotes: async (id: string) => {
    const res = await api.get<LessonNote | null>(`/academy/lessons/${id}/notes`);
    return res.data;
  },
  saveNotes: async (id: string, content: string) => {
    const res = await api.put<LessonNote>(`/academy/lessons/${id}/notes`, { content });
    return res.data;
  },
  getHistory: async () => {
    const res = await api.get<HistoryItem[]>("/academy/history");
    return res.data;
  },
  getConcepts: async () => {
    const res = await api.get<Concept[]>("/academy/concepts");
    return res.data;
  },
  regenerateLesson: async (id: string) => {
    const res = await api.post<DailyLesson>(`/academy/lessons/${id}/regenerate`);
    return res.data;
  },
  generateNextSession: async () => {
    const res = await api.post<DailyLesson>("/academy/next-session");
    return res.data;
  },
};

// Calculations & Billing / Firebase Transactions API
export interface CalculationRecord {
  id: string;
  label: string;
  amount: number;
  type: "credit" | "debit" | string;
  sender: string;
  timestamp?: string;
  balance_before?: number;
  balance_after?: number;
  notes?: string;
}

export interface CalculationListResponse {
  items: CalculationRecord[];
  total: number;
  account_balance: number;
  total_credit: number;
  total_debit: number;
}

export interface CalculationCreateInput {
  label: string;
  amount: number;
  type: "credit" | "debit";
  sender?: string;
  timestamp?: string;
  balance_before?: number;
  balance_after?: number;
  notes?: string;
}

export interface CalculationUpdateInput {
  label?: string;
  amount?: number;
  type?: "credit" | "debit" | string;
  sender?: string;
  timestamp?: string;
  balance_before?: number;
  balance_after?: number;
  notes?: string;
}

export const calculationsApi = {
  getCalculations: async (params?: { type?: string; sender?: string; recalculate?: boolean }) => {
    const res = await api.get<CalculationListResponse>("/calculations", { params });
    return res.data;
  },
  getCalculation: async (id: string) => {
    const res = await api.get<CalculationRecord>(`/calculations/${id}`);
    return res.data;
  },
  createCalculation: async (data: CalculationCreateInput) => {
    const res = await api.post<CalculationRecord>("/calculations", data);
    return res.data;
  },
  patchCalculation: async (id: string, data: CalculationUpdateInput) => {
    const res = await api.patch<CalculationRecord>(`/calculations/${id}`, data);
    return res.data;
  },
  deleteCalculation: async (id: string) => {
    const res = await api.delete(`/calculations/${id}`);
    return res.data;
  },
};

// Testing APIs
export interface TestCaseStep {
  id?: string;
  test_case_id?: string;
  title: string;
  expected_result?: string;
  completed: boolean;
  position?: number;
}

export interface TestRecord {
  id: string;
  test_case_id: string;
  user_id?: string;
  tester_name?: string;
  status: "passed" | "failed" | "blocked" | "skipped" | string;
  environment?: string;
  version?: string;
  notes?: string;
  defects_url?: string;
  duration?: string;
  executed_at: string;
}

export interface TestCase {
  id: string;
  user_id?: string;
  project: string;
  title: string;
  description?: string;
  priority?: "Low" | "Medium" | "High" | "Critical" | string;
  category?: string;
  status: "draft" | "active" | "passed" | "failed" | "blocked" | string;
  assignee?: string;
  created_at: string;
  updated_at?: string;
  steps: TestCaseStep[];
  records: TestRecord[];
}

export const testingApi = {
  listProjects: async () => {
    const res = await api.get<string[]>("/testing/projects");
    return res.data;
  },
  list: async (params?: { project?: string; status?: string; search?: string }) => {
    const res = await api.get<TestCase[]>("/testing/test-cases", { params });
    return res.data;
  },
  get: async (id: string) => {
    const res = await api.get<TestCase>(`/testing/test-cases/${id}`);
    return res.data;
  },
  create: async (data: Partial<TestCase>) => {
    const res = await api.post<TestCase>("/testing/test-cases", data);
    return res.data;
  },
  update: async (id: string, data: Partial<TestCase>) => {
    const res = await api.put<TestCase>(`/testing/test-cases/${id}`, data);
    return res.data;
  },
  delete: async (id: string) => {
    await api.delete(`/testing/test-cases/${id}`);
  },
  createStep: async (testCaseId: string, data: Partial<TestCaseStep>) => {
    const res = await api.post<TestCaseStep>(`/testing/test-cases/${testCaseId}/steps`, data);
    return res.data;
  },
  updateStep: async (testCaseId: string, stepId: string, data: Partial<TestCaseStep>) => {
    const res = await api.put<TestCaseStep>(`/testing/test-cases/${testCaseId}/steps/${stepId}`, data);
    return res.data;
  },
  deleteStep: async (testCaseId: string, stepId: string) => {
    await api.delete(`/testing/test-cases/${testCaseId}/steps/${stepId}`);
  },
  createRecord: async (testCaseId: string, data: Partial<TestRecord>) => {
    const res = await api.post<TestRecord>(`/testing/test-cases/${testCaseId}/records`, data);
    return res.data;
  },
  deleteRecord: async (testCaseId: string, recordId: string) => {
    await api.delete(`/testing/test-cases/${testCaseId}/records/${recordId}`);
  },
};




