"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  calculationsApi,
  CalculationRecord,
  CalculationListResponse,
  CalculationCreateInput,
  CalculationUpdateInput
} from "../../services/api";
import {
  Plus,
  Trash2,
  Edit2,
  ArrowLeft,
  DollarSign,
  TrendingUp,
  TrendingDown,
  CreditCard,
  RefreshCw,
  Loader2,
  X
} from "lucide-react";
import { 
  PageLoading, 
  LoadingState, 
  toast, 
  getErrorMessage, 
  confirmAction 
} from "../../components/ui/feedback";

export default function CalculationsPage() {
  const [data, setData] = useState<CalculationListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filter state (All / Credit / Debit)
  const [filterType, setFilterType] = useState<"all" | "credit" | "debit">("all");

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<CalculationRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Form Fields (Minimal: Type tab, Label, Amount, Date, Notes)
  const [type, setType] = useState<"credit" | "debit">("debit");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const loadData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else if (!data) setLoading(true);

    try {
      const res = await calculationsApi.getCalculations(isManual ? { recalculate: true } : undefined);
      setData(res);
      if (isManual) {
        toast.info("Synced & recalculated Firebase transactions");
      }
    } catch (err) {
      console.error("Failed to load Firebase transactions", err);
      toast.error(getErrorMessage(err, "Failed to load Firebase transactions"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    calculationsApi
      .getCalculations()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        console.error("Failed to load Firebase transactions", err);
        toast.error(getErrorMessage(err, "Failed to load Firebase transactions"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Open Create Modal
  const handleOpenAdd = () => {
    setEditingItem(null);
    setType("debit");
    setLabel("");
    setAmount("");
    setDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setShowModal(true);
  };

  // Open Edit / Patch Modal
  const handleOpenEdit = (item: CalculationRecord) => {
    setEditingItem(item);
    setType(item.type?.toLowerCase() === "credit" ? "credit" : "debit");
    setLabel(item.label || "");
    setAmount(item.amount ? item.amount.toString() : "");
    
    if (item.timestamp) {
      try {
        setDate(new Date(item.timestamp).toISOString().split("T")[0]);
      } catch {
        setDate(new Date().toISOString().split("T")[0]);
      }
    } else {
      setDate(new Date().toISOString().split("T")[0]);
    }
    
    setNotes(item.notes || "");
    setShowModal(true);
  };

  // Submit Handler (POST or PATCH)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !amount) return;

    setSubmitting(true);
    const parsedAmount = parseFloat(amount) || 0.0;
    const originalDate = editingItem?.timestamp
      ? (() => {
          try {
            return new Date(editingItem.timestamp).toISOString().split("T")[0];
          } catch {
            return "";
          }
        })()
      : "";
    const isoTimestamp =
      editingItem && editingItem.timestamp && date === originalDate
        ? editingItem.timestamp
        : new Date(date).toISOString();

    try {
      if (editingItem) {
        // PATCH
        const patchPayload: CalculationUpdateInput = {
          label: label.trim(),
          amount: parsedAmount,
          type,
          timestamp: isoTimestamp,
          notes: notes.trim()
        };
        await calculationsApi.patchCalculation(editingItem.id, patchPayload);
        toast.success("Transaction updated & balance recalculated");
      } else {
        // POST
        const createPayload: CalculationCreateInput = {
          label: label.trim(),
          amount: parsedAmount,
          type,
          sender: "web",
          timestamp: isoTimestamp,
          notes: notes.trim() || undefined
        };
        await calculationsApi.createCalculation(createPayload);
        toast.success("Transaction logged to Firebase");
      }

      setShowModal(false);
      await loadData(false);
    } catch (err) {
      console.error("Failed to save transaction", err);
      toast.error(getErrorMessage(err, "Failed to save transaction to Firebase"));
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Handler
  const handleDelete = async (tx: CalculationRecord) => {
    const ok = await confirmAction({
      title: "Delete Transaction",
      message: `Are you sure you want to delete "${tx.label || "this transaction"}"? This will modify your live account balance.`,
      confirmLabel: "Delete Transaction",
      variant: "danger",
    });
    if (!ok) return;

    setPendingDeleteId(tx.id);
    try {
      await calculationsApi.deleteCalculation(tx.id);
      toast.success("Transaction deleted & balance recalculated");
      await loadData(false);
    } catch (err) {
      console.error("Failed to delete transaction", err);
      toast.error(getErrorMessage(err, "Failed to delete transaction"));
    } finally {
      setPendingDeleteId(null);
    }
  };

  // Paginated and Filtered items
  const allItems = useMemo(() => data?.items || [], [data]);
  const filteredItems = useMemo(() => {
    if (filterType === "all") return allItems;
    return allItems.filter((item) => item.type?.toLowerCase() === filterType);
  }, [allItems, filterType]);
  const totalItems = filteredItems.length;
  const totalPages = Math.ceil(totalItems / limit) || 1;
  const safePage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const startIndex = (safePage - 1) * limit;
    return filteredItems.slice(startIndex, startIndex + limit);
  }, [filteredItems, safePage, limit]);

  if (loading && !data) {
    return <PageLoading message="Connecting to Firebase billing & transactions..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in-up w-full max-w-7xl mx-auto p-4 md:p-8">
      {/* Header */}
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
              <span>Firebase Transactions</span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">
              Live records synced from <code className="text-blue-400 font-mono text-xs">/billing/account/transactions</code>
            </p>
          </div>
        </div>

        {/* Sync and Add Transaction Buttons */}
        <div className="flex items-center gap-2 w-fit">
          <button
            onClick={() => loadData(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition cursor-pointer"
            title="Refresh Firebase"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-emerald-400" : ""}`} />
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-slate-950 font-extrabold rounded-xl shadow-lg shadow-emerald-500/10 hover:shadow-emerald-500/20 text-xs uppercase tracking-wider transition transform active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Account Balance */}
        <div className="p-5 rounded-2xl bg-[#090b16]/80 border border-slate-800/80 backdrop-blur-xl relative overflow-hidden shadow-xl">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Account Balance</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl md:text-3xl font-black text-slate-100">
            ₹{(data?.account_balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Live Firestore balance</p>
        </div>

        {/* Total Credit */}
        <div className="p-5 rounded-2xl bg-[#090b16]/80 border border-slate-800/80 backdrop-blur-xl relative overflow-hidden shadow-xl">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Credits</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl md:text-3xl font-black text-emerald-400">
            +₹{(data?.total_credit || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">
            {allItems.filter((i) => i.type === "credit").length} deposits / incoming
          </p>
        </div>

        {/* Total Debit */}
        <div className="p-5 rounded-2xl bg-[#090b16]/80 border border-slate-800/80 backdrop-blur-xl relative overflow-hidden shadow-xl">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Debits</span>
            <TrendingDown className="h-4 w-4 text-rose-400" />
          </div>
          <div className="text-2xl md:text-3xl font-black text-rose-400">
            −₹{(data?.total_debit || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">
            {allItems.filter((i) => i.type !== "credit").length} withdrawals / expenses
          </p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-[#090b16]/80 border border-slate-800/80 rounded-2xl shadow-xl overflow-hidden backdrop-blur-xl">
        {/* Table Filter Tabs */}
        <div className="p-4 border-b border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-1 bg-slate-950/60 p-1 border border-slate-800/80 rounded-xl w-full sm:w-auto">
            <button
              onClick={() => { setFilterType("all"); setPage(1); }}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterType === "all"
                  ? "bg-slate-900 text-emerald-400 border border-slate-800"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              All Logs
            </button>
            <button
              onClick={() => { setFilterType("credit"); setPage(1); }}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterType === "credit"
                  ? "bg-slate-900 text-emerald-400 border border-slate-800"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              Credits
            </button>
            <button
              onClick={() => { setFilterType("debit"); setPage(1); }}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterType === "debit"
                  ? "bg-slate-900 text-emerald-400 border border-slate-800"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              Debits
            </button>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Per Page:</span>
              <select
                value={limit}
                onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                className="bg-[#05060f]/90 text-slate-300 text-[10px] font-bold px-2 py-1 rounded-lg border border-slate-800/80 focus:outline-none cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
              {totalItems} logs found
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto min-h-[200px]">
          {loading ? (
            <div className="py-16">
              <LoadingState message="Loading Firebase transactions..." />
            </div>
          ) : paginatedItems.length === 0 ? (
            <div className="p-16 text-center text-slate-500 rounded-2xl flex flex-col items-center justify-center space-y-3">
              <CreditCard className="h-10 w-10 text-slate-700" />
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-300">No Transactions Found</p>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  Click &apos;Add Transaction&apos; to create your first credit or debit in Firebase.
                </p>
              </div>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-950/40 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Date</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Label</th>
                  <th className="py-3.5 px-4">Notes</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-right">Balance</th>
                  <th className="py-3.5 px-5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {paginatedItems.map((tx) => {
                  const isCredit = tx.type?.toLowerCase() === "credit";
                  const displayDate = tx.timestamp
                    ? new Date(tx.timestamp).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric"
                      })
                    : "—";

                  return (
                    <tr key={tx.id} className="hover:bg-slate-900/30 transition-colors">
                      {/* Date */}
                      <td className="py-3.5 px-5 font-medium whitespace-nowrap text-slate-300">
                        {displayDate}
                      </td>

                      {/* Type Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${
                            isCredit
                              ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
                              : "text-rose-400 bg-rose-500/10 border-rose-500/20"
                          }`}
                        >
                          {isCredit ? "Credit" : "Debit"}
                        </span>
                      </td>

                      {/* Label */}
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-100 capitalize">
                        {tx.label}
                      </td>

                      {/* Notes */}
                      <td className="py-3.5 px-4 max-w-[240px] truncate text-slate-400">
                        {tx.notes || "—"}
                      </td>

                      {/* Amount */}
                      <td
                        className={`py-3.5 px-4 text-right font-bold whitespace-nowrap text-sm ${
                          isCredit ? "text-emerald-400" : "text-slate-100"
                        }`}
                      >
                        {isCredit ? "+" : "−"} ₹
                        {tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Running Balance */}
                      <td className="py-3.5 px-4 text-right font-semibold whitespace-nowrap text-xs text-slate-300">
                        {typeof tx.balance_after === "number"
                          ? `₹${tx.balance_after.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : "—"}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenEdit(tx)}
                            className="p-1.5 text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition cursor-pointer"
                            title="Edit (PATCH)"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(tx)}
                            disabled={pendingDeleteId === tx.id}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition disabled:opacity-50 cursor-pointer"
                            title="Delete"
                          >
                            {pendingDeleteId === tx.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-500" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-800/80 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              Page {safePage} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(Math.min(p, totalPages) - 1, 1))}
                disabled={safePage === 1}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-slate-200 disabled:opacity-30 rounded-lg text-[11px] font-bold uppercase transition cursor-pointer"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={safePage === totalPages}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-slate-200 disabled:opacity-30 rounded-lg text-[11px] font-bold uppercase transition cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ADD / EDIT TRANSACTION MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <Plus className="h-4.5 w-4.5 text-emerald-400" />
                <span>{editingItem ? "Edit Transaction (PATCH)" : "Log Transaction (POST)"}</span>
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type Selection (Credit / Debit Tab) */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Transaction Type
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-950/40 p-1 border border-slate-800/60 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setType("debit")}
                    className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      type === "debit"
                        ? "bg-slate-900 text-emerald-400 border border-slate-800"
                        : "text-slate-400 border border-transparent hover:text-slate-200"
                    }`}
                  >
                    Debit (Expense)
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("credit")}
                    className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      type === "credit"
                        ? "bg-slate-900 text-emerald-400 border border-slate-800"
                        : "text-slate-400 border border-transparent hover:text-slate-200"
                    }`}
                  >
                    Credit (Deposit)
                  </button>
                </div>
              </div>

              {/* Label */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Label
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. instamart, rapido, grocery, recharge"
                  className="w-full bg-[#05060f]/90 border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              {/* Amount & Date Grid */}
              <div className="grid grid-cols-2 gap-4">
                {/* Amount */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full bg-[#05060f]/90 border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>

                {/* Date */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#05060f]/90 border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional remarks..."
                  className="w-full bg-[#05060f]/90 border border-slate-800/80 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-slate-950 text-xs font-extrabold uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/10 transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingItem ? "Patch Record" : "Save Record"}</span>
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
