import {
  CheckCircle2,
  XCircle,
  AlertOctagon,
  PlayCircle,
  Clock,
} from "lucide-react";
import { TestCase } from "../../services/api";

export const PRIORITY_CONFIG: Record<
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

export const STATUS_CONFIG: Record<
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

export const CATEGORIES = [
  "Functional",
  "Regression",
  "Smoke",
  "Security",
  "API",
  "UI/UX",
  "Performance",
  "Integration",
];

export const ENVIRONMENTS = ["QA", "Staging", "Production", "Dev", "Local"];

export const TEMPLATES: {
  name: string;
  category: string;
  description: string;
  steps: { title: string; expected_result: string }[];
}[] = [
  {
    name: "REST API Endpoint",
    category: "API",
    description: "Standard API contract, HTTP status codes, validation and authorization verification.",
    steps: [
      {
        title: "Send request with valid authentication token & payload",
        expected_result: "HTTP 200/201 with matching JSON schema",
      },
      {
        title: "Send request omitting required fields",
        expected_result: "HTTP 422 Unprocessable Entity with error field details",
      },
      {
        title: "Send request with expired / malformed bearer token",
        expected_result: "HTTP 401 Unauthorized",
      },
      {
        title: "Verify response time stays under SLA threshold",
        expected_result: "p95 latency < 350ms",
      },
    ],
  },
  {
    name: "User Authentication & MFA",
    category: "Security",
    description: "Verify login credentials, MFA code challenge, and session refresh.",
    steps: [
      {
        title: "Navigate to auth portal and submit valid credentials",
        expected_result: "Redirects to MFA OTP challenge screen",
      },
      {
        title: "Input valid 6-digit OTP code",
        expected_result: "Issues JWT session token and redirects to dashboard",
      },
      {
        title: "Attempt replay with used OTP code",
        expected_result: "Code rejected with error message",
      },
      {
        title: "Trigger token refresh endpoint",
        expected_result: "Returns new access token; revokes prior token",
      },
    ],
  },
  {
    name: "UI Form & Validation",
    category: "UI/UX",
    description: "Verify form input constraints, client error tooltips, and success state.",
    steps: [
      {
        title: "Submit form with empty mandatory fields",
        expected_result: "Inline validation errors displayed under required fields",
      },
      {
        title: "Test character boundary limits and special characters",
        expected_result: "Inputs sanitize text without XSS or layout breaking",
      },
      {
        title: "Fill valid data and submit form",
        expected_result: "Displays loading spinner then success confirmation toast",
      },
      {
        title: "Verify form resets or redirects to updated resource",
        expected_result: "Page reflects newly created record",
      },
    ],
  },
  {
    name: "Payment & Idempotency",
    category: "Functional",
    description: "Verify checkout calculations, discount coupons, and webhook replay protection.",
    steps: [
      {
        title: "Calculate subtotal, tax rate, and shipping fees",
        expected_result: "Total price matches expected currency sum",
      },
      {
        title: "Apply promotional coupon discount code",
        expected_result: "Discount percentage subtracted cleanly from gross total",
      },
      {
        title: "Dispatch mock payment completion webhook",
        expected_result: "Transaction marked as PAID in database",
      },
      {
        title: "Replay duplicate webhook event with same ID",
        expected_result: "Returns 200 OK without creating duplicate record",
      },
    ],
  },
];

export function generateMarkdownReport(tc: TestCase): string {
  const stepsText =
    (tc.steps || []).length > 0
      ? (tc.steps || [])
          .map(
            (s, idx) =>
              `${idx + 1}. [${s.completed ? "x" : " "}] **${s.title}**${
                s.expected_result ? `\n   - *Expected:* ${s.expected_result}` : ""
              }`
          )
          .join("\n")
      : "_No verification steps recorded._";

  const recordsText =
    (tc.records || []).length > 0
      ? (tc.records || [])
          .map(
            (r) =>
              `- **[${r.status.toUpperCase()}]** by ${r.tester_name || "QA"} on ${new Date(
                r.executed_at
              ).toLocaleString()} (${r.environment || "QA"})${
                r.notes ? `\n  - Notes: ${r.notes}` : ""
              }${r.defects_url ? `\n  - Defect: ${r.defects_url}` : ""}`
          )
          .join("\n")
      : "_No execution runs logged._";

  return `### Test Case: ${tc.title}
- **Project:** ${tc.project || "General"}
- **Category:** ${tc.category || "Functional"}
- **Status:** ${tc.status.toUpperCase()}
- **Priority:** ${tc.priority || "Medium"}
- **Assignee:** ${tc.assignee || "Unassigned"}

#### Preconditions & Objective
${tc.description || "N/A"}

#### Verification Checklist
${stepsText}

#### Execution History
${recordsText}
`;
}
