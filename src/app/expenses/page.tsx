"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { expensesApi, ExpenseTransaction, ExpenseSummary } from "../../services/api";
import { 
  Plus, 
  Trash2, 
  ArrowLeft, 
  TrendingUp, 
  CreditCard, 
  User, 
  Users, 
  Loader2 
} from "lucide-react";
import { 
  PageLoading, 
  LoadingState, 
  toast, 
  getErrorMessage, 
  confirmAction 
} from "../../components/ui/feedback";

export default function ExpensesPage() {
  const [transactions, setTransactions] = useState<ExpenseTransaction[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);

  const [creatingTransaction, setCreatingTransaction] = useState(false);
  const [pendingDeleteTransactionIds, setPendingDeleteTransactionIds] = useState<Set<string>>(new Set());

  // Month navigation state
  const [currentYear, setCurrentYear] = useState<number>(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(new Date().getMonth() + 1);

  // Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  
  // Add Transaction Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [type, setType] = useState<"credit" | "debit">("debit");
  const [amount, setAmount] = useState("");
  const [payer, setPayer] = useState<string>("Joint Account");
  const [category, setCategory] = useState("Rent");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);

  // Filters
  const [filterType, setFilterType] = useState<"all" | "credit" | "debit">("all");

  // Reset page to 1 when filters or date change
  useEffect(() => {
    setPage(1);
  }, [currentYear, currentMonth, filterType, limit]);

  // Load data whenever month, filters, page, or limit changes
  useEffect(() => {
    loadData(currentYear, currentMonth, filterType, page, limit);
  }, [currentYear, currentMonth, filterType, page, limit]);

  // Handle modal date prefill based on selected month
  useEffect(() => {
    if (showAddModal) {
      const today = new Date();
      if (today.getFullYear() === currentYear && today.getMonth() + 1 === currentMonth) {
        setDate(today.toISOString().split("T")[0]);
      } else {
        const formattedMonth = currentMonth < 10 ? `0${currentMonth}` : `${currentMonth}`;
        setDate(`${currentYear}-${formattedMonth}-01`);
      }
    }
  }, [showAddModal, currentYear, currentMonth]);

  // Update default payer when type changes
  useEffect(() => {
    if (type === "credit") {
      setPayer("Vat");
      setCategory("Salary Funding");
    } else {
      setPayer("Joint Account");
      setCategory("Rent");
    }
  }, [type]);

  async function loadData(
    y: number,
    m: number,
    typeFilter: string,
    currentPage: number,
    currentLimit: number
  ) {
    try {
      setLoading(true);
      const [txList, sum] = await Promise.all([
        expensesApi.list(y, m, typeFilter, currentPage, currentLimit),
        expensesApi.getSummary(y, m)
      ]);
      
      // Gracefully handle both old (array) and new (paginated object) backend responses
      if (Array.isArray(txList)) {
        setTransactions(txList);
        setTotalPages(1);
        setTotalItems(txList.length);
      } else if (txList && typeof txList === "object") {
        setTransactions(txList.items || []);
        setTotalPages(txList.pages || 1);
        setTotalItems(txList.total || 0);
      } else {
        setTransactions([]);
        setTotalPages(1);
        setTotalItems(0);
      }
      
      setSummary(sum);
    } catch (err) {
      console.error("Failed to load room expenses data", err);
      toast.error(getErrorMessage(err, "Failed to load room expenses"));
    } finally {
      setLoading(false);
      setInitialLoading(false);
    }
  }

  async function handleCreateTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;

    setCreatingTransaction(true);
    try {
      let apiPayer = payer;
      if (type === "debit") {
        if (payer === "Vat (Personal)") {
          apiPayer = "Vat";
        } else if (payer === "Sagar (Personal)") {
          apiPayer = "Sagar";
        }
      }

      await expensesApi.create({
        type,
        amount: parseFloat(amount),
        payer: apiPayer as any,
        category,
        description: description.trim() || undefined,
        date
      });

      setAmount("");
      setDescription("");
      setShowAddModal(false);
      toast.success("Expense transaction logged successfully");
      
      if (page === 1) {
        await loadData(currentYear, currentMonth, filterType, 1, limit);
      } else {
        setPage(1);
      }
    } catch (err) {
      console.error("Failed to create room transaction", err);
      toast.error(getErrorMessage(err, "Failed to create transaction"));
    } finally {
      setCreatingTransaction(false);
    }
  }

  async function handleDeleteTransaction(id: string) {
    if (pendingDeleteTransactionIds.has(id)) return;

    const ok = await confirmAction({
      title: "Delete Transaction",
      message: "Are you sure you want to delete this expense record? This will adjust joint and personal balances.",
      confirmLabel: "Delete Transaction",
      variant: "danger",
    });
    if (!ok) return;

    setPendingDeleteTransactionIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    try {
      await expensesApi.delete(id);
      toast.success("Transaction deleted");
      if (page === 1) {
        await loadData(currentYear, currentMonth, filterType, 1, limit);
      } else {
        setPage(1);
      }
    } catch (err) {
      console.error("Failed to delete transaction", err);
      toast.error(getErrorMessage(err, "Failed to delete transaction"));
    } finally {
      setPendingDeleteTransactionIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  const getPayerColor = (p: string) => {
    switch (p) {
      case "Vat": return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      case "Sagar": return "text-cyan-400 bg-cyan-500/10 border-cyan-500/20";
      case "Joint Account": return "text-violet-400 bg-violet-500/10 border-violet-500/20";
      default: return "text-slate-400 bg-slate-800/10 border-slate-700/25";
    }
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case "Rent": return "text-rose-400 bg-rose-500/10 border-rose-500/20";
      case "Groceries": return "text-amber-400 bg-amber-500/10 border-amber-500/20";
      case "Food": return "text-orange-400 bg-orange-500/10 border-orange-500/20";
      case "Curd": return "text-teal-400 bg-teal-500/10 border-teal-500/20";
      case "Utilities":
      case "Electricity":
      case "Water":
        return "text-cyan-400 bg-cyan-500/10 border-cyan-500/20";
      case "Internet": return "text-indigo-400 bg-indigo-500/10 border-indigo-500/20";
      case "Salary Funding": return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
      default: return "text-slate-400 bg-slate-800/10 border-slate-700/25";
    }
  };

  const filteredTransactions = transactions || [];

  if (initialLoading) {
    return <PageLoading message="Loading room expense tracker..." />;
  }

  return (
    <div className="space-y-6 animate-fade-in-up w-full">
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
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent flex items-center gap-2">
              <span>Room Expense Tracker</span>
            </h1>
            <p className="text-slate-400 text-xs md:text-sm font-medium mt-1">Track shared room spending, joint deposits, and roommate split balances.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 w-fit">
          {/* Month Dropdown */}
          <select
            value={`${currentYear}-${currentMonth}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              setCurrentYear(y);
              setCurrentMonth(m);
            }}
            className="glass-input text-xs bg-[#05060f]/90 text-slate-300 focus:outline-none px-3 py-2.5 rounded-xl border border-slate-800/80 hover:border-slate-700 cursor-pointer font-semibold"
          >
            {(() => {
              const options = [];
              const now = new Date();
              for (let i = -2; i <= 0; i++) {
                const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
                const y = d.getFullYear();
                const m = d.getMonth() + 1;
                const label = `${monthNames[d.getMonth()]} ${y}`;
                options.push(
                  <option key={`${y}-${m}`} value={`${y}-${m}`}>
                    {label}
                  </option>
                );
              }
              return options;
            })()}
          </select>

          {/* Add Transaction Button */}
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Joint Account Card */}
        <div className="glass-panel p-5 border border-slate-800/80 rounded-2xl flex items-center justify-between shadow-lg relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Joint Balance</p>
            <h2 className="text-2xl font-black text-slate-100">₹{summary?.joint_account_balance?.toFixed(2) || "0.00"}</h2>
            <p className="text-[10px] text-slate-400 font-medium">Available shared room cash</p>
          </div>
          <div className="h-10 w-10 bg-violet-500/10 border border-violet-500/20 text-violet-400 rounded-xl flex items-center justify-center shrink-0 z-10">
            <CreditCard className="h-5 w-5" />
          </div>
        </div>

        {/* Total Credits Card */}
        <div className="glass-panel p-5 border border-slate-800/80 rounded-2xl flex items-center justify-between shadow-lg relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Monthly Credits</p>
            <h2 className="text-2xl font-black text-slate-100">₹{summary?.total_credits?.toFixed(2) || "0.00"}</h2>
            <p className="text-[10px] text-emerald-400 font-bold">This Month's Funding</p>
          </div>
          <div className="h-10 w-10 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl flex items-center justify-center shrink-0 z-10">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        {/* Credits by Me */}
        <div className="glass-panel p-5 border border-slate-800/80 rounded-2xl flex items-center justify-between shadow-lg relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Vat Monthly Credits</p>
            <h2 className="text-2xl font-black text-slate-100">₹{summary?.credits_by_me?.toFixed(2) || "0.00"}</h2>
            <p className="text-[10px] text-slate-400 font-medium">Vat's contribution</p>
          </div>
          <div className="h-10 w-10 bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 rounded-xl flex items-center justify-center shrink-0 z-10">
            <User className="h-5 w-5" />
          </div>
        </div>

        {/* Credits by Friend */}
        <div className="glass-panel p-5 border border-slate-800/80 rounded-2xl flex items-center justify-between shadow-lg relative overflow-hidden group">
          <div className="space-y-1 z-10">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sagar Monthly Credits</p>
            <h2 className="text-2xl font-black text-slate-100">₹{summary?.credits_by_friend?.toFixed(2) || "0.00"}</h2>
            <p className="text-[10px] text-slate-400 font-medium">Sagar's contribution</p>
          </div>
          <div className="h-10 w-10 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 rounded-xl flex items-center justify-center shrink-0 z-10">
            <Users className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Transaction Log Table Section */}
      <div className="glass-panel border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
        {/* Table Toolbar */}
        <div className="p-4 border-b border-slate-800/60 flex flex-col sm:flex-row justify-between items-center bg-slate-950/20 gap-3">
          {/* Tabs */}
          <div className="flex gap-1.5 bg-slate-950/40 p-1 border border-slate-800/60 rounded-xl w-full sm:w-auto">
            <button
              onClick={() => setFilterType("all")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterType === "all"
                  ? "bg-slate-900 text-emerald-400 border border-slate-800"
                  : "text-slate-450 hover:text-slate-200 border border-transparent"
              }`}
            >
              All Logs
            </button>
            <button
              onClick={() => setFilterType("credit")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterType === "credit"
                  ? "bg-slate-900 text-emerald-400 border border-slate-800"
                  : "text-slate-450 hover:text-slate-200 border border-transparent"
              }`}
            >
              Credits (Funding)
            </button>
            <button
              onClick={() => setFilterType("debit")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterType === "debit"
                  ? "bg-slate-900 text-emerald-400 border border-slate-800"
                  : "text-slate-450 hover:text-slate-200 border border-transparent"
              }`}
            >
              Debits (Expenses)
            </button>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Per Page:</span>
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="glass-input text-[10px] bg-[#05060f]/90 text-slate-350 focus:outline-none px-2 py-1 rounded-lg border border-slate-800/80 hover:border-slate-700 cursor-pointer font-bold"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div className="text-[10px] text-slate-450 font-bold uppercase tracking-widest">
              {totalItems} logs found
            </div>
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto min-h-[220px]">
          {loading ? (
            <div className="py-16">
              <LoadingState message="Fetching room expense sheets..." />
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="p-16 text-center text-slate-500 rounded-2xl flex flex-col items-center justify-center space-y-3">
              <CreditCard className="h-10 w-10 text-slate-650" />
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider">No Transactions Found</p>
                <p className="text-[11px] text-slate-550 max-w-xs mx-auto">No records match this selection. Deposit funding or create debits to see stats.</p>
              </div>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs text-slate-350">
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-950/40 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Date</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Source/Payer</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-900/30 transition-colors">
                    <td className="py-3.5 px-5 font-medium whitespace-nowrap">{tx.date}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${
                        tx.type === "credit"
                          ? "text-emerald-450 bg-emerald-500/5 border-emerald-500/20"
                          : "text-rose-455 bg-rose-500/5 border-rose-500/20"
                      }`}>
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider border ${getPayerColor(tx.payer)}`}>
                        {tx.payer}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider border ${getCategoryColor(tx.category)}`}>
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-[200px] truncate text-slate-200">{tx.description || "-"}</td>
                    <td className={`py-3.5 px-4 text-right font-bold whitespace-nowrap text-sm ${
                      tx.type === "credit" ? "text-emerald-400" : "text-slate-100"
                    }`}>
                      {tx.type === "credit" ? "+" : "-"}₹{tx.amount.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-5 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleDeleteTransaction(tx.id)}
                        disabled={pendingDeleteTransactionIds.has(tx.id)}
                        className="p-1.5 border border-transparent hover:border-slate-800 text-slate-600 hover:text-rose-455 hover:bg-rose-950/10 rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                        title="Delete Log"
                      >
                        {pendingDeleteTransactionIds.has(tx.id) ? (
                          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-800/60 flex flex-col sm:flex-row justify-between items-center bg-slate-950/25 gap-4">
            <div className="text-xs text-slate-450 font-medium">
              Showing <span className="font-bold text-slate-200">{totalItems === 0 ? 0 : (page - 1) * limit + 1}</span> to{" "}
              <span className="font-bold text-slate-200">{Math.min(page * limit, totalItems)}</span> of{" "}
              <span className="font-bold text-slate-200">{totalItems}</span> entries
            </div>
            
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:hover:text-slate-400 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Previous
              </button>
              
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
                const isNearCurrent = Math.abs(p - page) <= 1;
                const isFirstOrLast = p === 1 || p === totalPages;
                
                if (!isNearCurrent && !isFirstOrLast) {
                  if (p === 2 || p === totalPages - 1) {
                    return <span key={`ell-${p}`} className="text-slate-600 px-1 select-none">...</span>;
                  }
                  return null;
                }
                
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                      page === p
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-405 font-extrabold"
                        : "bg-slate-900 border-slate-800/80 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
              
              <button
                onClick={() => setPage(p => Math.min(p + 1, totalPages))}
                disabled={page === totalPages}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800/80 text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:hover:text-slate-400 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Transaction Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <Plus className="h-4.5 w-4.5 text-emerald-400" />
              <span>Log Room Transaction</span>
            </h2>

            <form onSubmit={handleCreateTransaction} className="space-y-4">
              {/* Type Selection */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Transaction Type</label>
                <div className="grid grid-cols-2 gap-2 bg-slate-950/40 p-1 border border-slate-800/60 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setType("debit")}
                    className={`py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      type === "debit"
                        ? "bg-slate-900 text-emerald-400 border border-slate-800"
                        : "text-slate-450 border border-transparent"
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
                        : "text-slate-450 border border-transparent"
                    }`}
                  >
                    Credit (Deposit)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Amount */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full glass-input text-xs"
                  />
                </div>

                {/* Date */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full glass-input text-xs text-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Payer / Funding Method */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    {type === "credit" ? "Contributor" : "Payer / Method"}
                  </label>
                  <select
                    value={payer}
                    onChange={(e) => setPayer(e.target.value)}
                    className="w-full glass-input text-xs bg-[#05060f]/90 text-slate-300 focus:outline-none"
                  >
                    {type === "credit" ? (
                      <>
                        <option value="Vat">Vat (My contribution)</option>
                        <option value="Sagar">Sagar (Roommate contribution)</option>
                      </>
                    ) : (
                      <>
                        <option value="Joint Account">Joint Shared Account</option>
                        <option value="Vat (Personal)">Vat (My Personal Account)</option>
                        <option value="Sagar (Personal)">Sagar (Friend Personal Account)</option>
                      </>
                    )}
                  </select>
                </div>

                {/* Category */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full glass-input text-xs bg-[#05060f]/90 text-slate-300 focus:outline-none"
                  >
                    {type === "credit" ? (
                      <>
                        <option value="Salary Funding">Salary Funding</option>
                        <option value="Other">Other Deposit</option>
                      </>
                    ) : (
                      <>
                        <option value="Rent">Rent</option>
                        <option value="Groceries">Groceries</option>
                        <option value="Food">Food</option>
                        <option value="Curd">Curd</option>
                        <option value="Electricity">Electricity</option>
                        <option value="Internet">Internet</option>
                        <option value="Water">Water</option>
                        <option value="Other">Other Expense</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Description (Optional)</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Monthly room rent share, grocery items"
                  className="w-full glass-input text-xs"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTransaction}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {creatingTransaction ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Posting...
                    </span>
                  ) : (
                    "Post Transaction"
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
