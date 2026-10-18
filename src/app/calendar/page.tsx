"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import { calendarApi, CalendarEvent } from "../../services/api";
import { 
  Plus, 
  Trash2, 
  Clock, 
  Calendar as CalendarIcon,
  ArrowLeft,
  Check,
  Loader2
} from "lucide-react";
import { 
  PageLoading, 
  ErrorState, 
  toast, 
  getErrorMessage, 
  confirmAction 
} from "../../components/ui/feedback";

export default function CalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // Form values
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [allDay, setAllDay] = useState(false);

  const [pendingDayCheckDateStrs, setPendingDayCheckDateStrs] = useState<Set<string>>(new Set());
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [updatingEvent, setUpdatingEvent] = useState(false);
  const [deletingEvent, setDeletingEvent] = useState(false);

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    setLoading(true);
    setError(null);
    try {
      const data = await calendarApi.list();
      setEvents(data);
    } catch (err) {
      console.error("Failed to load events", err);
      const msg = getErrorMessage(err, "Failed to load calendar events");
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const getLocalDateString = (date: Date) => {
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - (offset * 60 * 1000));
    return localDate.toISOString().split('T')[0];
  };

  const getCompletedEventForDate = (date: Date) => {
    const dateStr = getLocalDateString(date);
    return events.find((ev) => ev.title === "Completed" && ev.start_datetime?.startsWith(dateStr));
  };

  const playCheckSound = (isChecked: boolean) => {
    if (typeof window === "undefined") return;
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const audioCtx = new AudioContext();
      const now = audioCtx.currentTime;
      
      if (isChecked) {
        // Satisfying positive chime (C5 -> E5 -> G5)
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(now + 0.35);
      } else {
        // Soft negative popup pop
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(329.63, now); // E4
        osc.frequency.exponentialRampToValueAtTime(164.81, now + 0.12); // E3
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(now + 0.15);
      }
    } catch (err) {
      console.error("Audio error", err);
    }
  };

  const handleDayCheckToggle = async (date: Date, isChecked: boolean) => {
    const dateStr = getLocalDateString(date);
    if (pendingDayCheckDateStrs.has(dateStr)) return;

    setPendingDayCheckDateStrs((prev) => {
      const next = new Set(prev);
      next.add(dateStr);
      return next;
    });

    // Play sound asynchronously so it doesn't block the React thread
    setTimeout(() => playCheckSound(isChecked), 0);
    
    try {
      if (isChecked) {
        // Optimistic update: immediately show checkmark
        const tempId = `temp-${Date.now()}`;
        const tempEvent: CalendarEvent = {
          id: tempId,
          title: "Completed",
          start_datetime: `${dateStr}T00:00:00`,
          all_day: true,
          created_at: new Date().toISOString()
        };
        
        setEvents((prev) => [...prev, tempEvent]);
        
        try {
          const created = await calendarApi.create({
            title: "Completed",
            start_datetime: `${dateStr}T00:00:00`,
            all_day: true,
          });
          // Swap temp event for database-persisted event
          setEvents((prev) => prev.map((ev) => (ev.id === tempId ? created : ev)));
          toast.success(`Marked ${dateStr} as completed! ✨`);
        } catch (err) {
          console.error("Failed to create completed event", err);
          // Rollback optimistic update
          setEvents((prev) => prev.filter((ev) => ev.id !== tempId));
          toast.error(getErrorMessage(err, "Failed to save day completion"));
        }
      } else {
        const existing = getCompletedEventForDate(date);
        if (existing) {
          const originalId = existing.id;
          // Optimistic update: immediately remove checkmark
          setEvents((prev) => prev.filter((ev) => ev.id !== originalId));
          
          try {
            await calendarApi.delete(originalId);
            toast.info(`Unmarked completion for ${dateStr}`);
          } catch (err) {
            console.error("Failed to delete completed event", err);
            // Rollback optimistic update
            setEvents((prev) => [...prev, existing]);
            toast.error(getErrorMessage(err, "Failed to remove day completion"));
          }
        }
      }
    } finally {
      setPendingDayCheckDateStrs((prev) => {
        const next = new Set(prev);
        next.delete(dateStr);
        return next;
      });
    }
  };

  const currentMonthStr = new Date().toISOString().substring(0, 7);
  const completedThisMonth = events.filter((ev) => ev.title === "Completed" && ev.start_datetime?.startsWith(currentMonthStr)).length;

  // Format events to FullCalendar spec, hiding "Completed" checklist items from rendering as bars
  const formattedEvents = events
    .filter((ev) => ev.title !== "Completed")
    .map((ev) => ({
      id: ev.id,
      title: ev.title || "Untitled Event",
      start: ev.start_datetime,
      end: ev.end_datetime,
      allDay: ev.all_day,
      extendedProps: {
        description: ev.description,
      },
    }));

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setCreatingEvent(true);
    try {
      const created = await calendarApi.create({
        title: title.trim(),
        description: description.trim() || undefined,
        start_datetime: startDate || undefined,
        end_datetime: endDate || undefined,
        all_day: allDay,
      });
      setEvents((prev) => [...prev, created]);
      toast.success("Event created successfully");
      closeAddModal();
    } catch (err) {
      console.error("Failed to create event", err);
      toast.error(getErrorMessage(err, "Failed to create event"));
    } finally {
      setCreatingEvent(false);
    }
  }

  async function handleUpdateEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEvent || !title.trim()) return;

    setUpdatingEvent(true);
    try {
      const updated = await calendarApi.update(selectedEvent.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        start_datetime: startDate || undefined,
        end_datetime: endDate || undefined,
        all_day: allDay,
      });
      setEvents((prev) => prev.map((ev) => (ev.id === selectedEvent.id ? updated : ev)));
      toast.success("Event updated successfully");
      closeEditModal();
    } catch (err) {
      console.error("Failed to update event", err);
      toast.error(getErrorMessage(err, "Failed to update event"));
    } finally {
      setUpdatingEvent(false);
    }
  }

  async function handleDeleteEvent() {
    if (!selectedEvent) return;
    const ok = await confirmAction({
      title: "Delete Event",
      message: `Are you sure you want to delete "${selectedEvent.title}"? This cannot be undone.`,
      confirmLabel: "Delete Event",
      variant: "danger",
    });
    if (!ok) return;

    setDeletingEvent(true);
    try {
      await calendarApi.delete(selectedEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== selectedEvent.id));
      toast.success("Event deleted");
      closeEditModal();
    } catch (err) {
      console.error("Failed to delete event", err);
      toast.error(getErrorMessage(err, "Failed to delete event"));
    } finally {
      setDeletingEvent(false);
    }
  }

  function handleDateClick(arg: { dateStr: string; jsEvent: MouseEvent }) {
    // Prevent opening modal when clicking on the checkbox or inside it
    const target = arg.jsEvent.target as HTMLElement;
    if (target && target.closest('button[title="Mark Day Work Completed"]')) {
      return;
    }
    
    // Open create modal with prefilled date
    setStartDate(`${arg.dateStr}T10:00:00`);
    setEndDate(`${arg.dateStr}T11:00:00`);
    setAllDay(false);
    setTitle("");
    setDescription("");
    setShowAddModal(true);
  }

  function handleEventClick(arg: { event: any }) {
    const evId = arg.event.id;
    const ev = events.find((e) => e.id === evId);
    if (!ev) return;

    setSelectedEvent(ev);
    setTitle(ev.title || "");
    setDescription(ev.description || "");
    setStartDate(ev.start_datetime ? ev.start_datetime.substring(0, 16) : "");
    setEndDate(ev.end_datetime ? ev.end_datetime.substring(0, 16) : "");
    setAllDay(ev.all_day);
    setShowEditModal(true);
  }

  function closeAddModal() {
    setShowAddModal(false);
    setTitle("");
    setDescription("");
    setStartDate("");
    setEndDate("");
    setAllDay(false);
  }

  function closeEditModal() {
    setShowEditModal(false);
    setSelectedEvent(null);
    setTitle("");
    setDescription("");
    setStartDate("");
    setEndDate("");
    setAllDay(false);
  }

  if (loading) {
    return <PageLoading message="Loading calendar events..." />;
  }

  if (error) {
    return (
      <ErrorState 
        title="Could not load calendar" 
        message={error} 
        onRetry={loadEvents} 
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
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
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              Calendar Schedule
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              <p className="text-slate-400 text-xs md:text-sm font-medium">Manage reviews, work meetings, and deadlines.</p>
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[10px] uppercase tracking-wider animate-pulse shrink-0">
                {completedThisMonth} Days Checked Complete This Month
              </span>
            </div>
          </div>
        </div>
        <button
          onClick={() => {
            const todayStr = new Date().toISOString().substring(0, 10);
            setStartDate(`${todayStr}T10:00:00`);
            setEndDate(`${todayStr}T11:00:00`);
            setShowAddModal(true);
          }}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 active:scale-[0.98] w-fit cursor-pointer"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>New Event</span>
        </button>
      </div>

      {/* Calendar Area */}
      <div className="glass-panel p-4 md:p-6 border border-slate-800/80 rounded-2xl text-slate-200 shadow-2xl">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "dayGridMonth,timeGridWeek,timeGridDay",
          }}
          events={formattedEvents}
          editable={true}
          selectable={true}
          dateClick={handleDateClick}
          eventClick={handleEventClick}
          themeSystem="standard"
          height="70vh"
          dayCellContent={(arg) => {
            const isChecked = !!getCompletedEventForDate(arg.date);
            const dateStr = getLocalDateString(arg.date);
            const isPending = pendingDayCheckDateStrs.has(dateStr);
            return (
              <div className="flex flex-col items-center justify-center p-2 w-full h-full min-h-[70px] gap-2 select-none">
                <span className={`text-base md:text-lg font-black transition-all duration-200 ${
                  isChecked 
                    ? "text-emerald-450 scale-110" 
                    : "text-slate-350 hover:text-slate-100"
                }`}>
                  {arg.dayNumberText}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPending) return;
                    handleDayCheckToggle(arg.date, !isChecked);
                  }}
                  disabled={isPending}
                  className={`h-5 w-5 rounded-md border flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-90 shrink-0 ${
                    isPending ? "disabled:opacity-60 disabled:cursor-not-allowed" : ""
                  } ${
                    isChecked
                      ? "bg-emerald-500 border-emerald-450 text-[#05060f] shadow-[0_0_8px_rgba(16,185,129,0.3)] animate-pop"
                      : "border-slate-800 bg-slate-950/80 text-transparent hover:border-emerald-500/30 hover:bg-slate-900"
                  }`}
                  title="Mark Day Work Completed"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                  ) : (
                    <Check className={`h-3.5 w-3.5 stroke-[3px] transition-transform duration-200 ${isChecked ? "scale-100" : "scale-0"}`} />
                  )}
                </button>
              </div>
            );
          }}
          dayCellClassNames={(arg) => {
            const isChecked = !!getCompletedEventForDate(arg.date);
            return isChecked ? ["bg-emerald-500/5", "border-emerald-500/20"] : [];
          }}
        />
      </div>

      {/* Add Event Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <CalendarIcon className="h-4.5 w-4.5 text-emerald-400" />
              <span>Create Calendar Event</span>
            </h2>
            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Event Name"
                  className="w-full glass-input text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Notes/details..."
                  className="w-full glass-input text-xs h-20 resize-none"
                />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="allDayAdd"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="rounded border-slate-850 bg-slate-950 text-emerald-500 focus:ring-0 focus:ring-offset-0 h-4 w-4"
                />
                <label htmlFor="allDayAdd" className="text-[11px] font-bold uppercase tracking-wider text-slate-450 cursor-pointer">All Day Event</label>
              </div>

              {!allDay && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Start Date/Time</label>
                    <input
                      type="datetime-local"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-350 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">End Date/Time</label>
                    <input
                      type="datetime-local"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-350 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500/30"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingEvent}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {creatingEvent ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating...
                    </span>
                  ) : (
                    "Create Event"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Event Modal */}
      {showEditModal && selectedEvent && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in-up">
          <div className="w-full max-w-md bg-[#090b16]/95 border border-slate-800 p-6 rounded-2xl shadow-2xl shadow-black/85 backdrop-blur-xl">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4 flex items-center gap-2">
              <Clock className="h-4.5 w-4.5 text-emerald-400" />
              <span>Edit Calendar Event</span>
            </h2>
            <form onSubmit={handleUpdateEvent} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Event Name"
                  className="w-full glass-input text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Notes/details..."
                  className="w-full glass-input text-xs h-20 resize-none"
                />
              </div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="allDayEdit"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="rounded border-slate-850 bg-slate-950 text-emerald-500 focus:ring-0 focus:ring-offset-0 h-4 w-4"
                />
                <label htmlFor="allDayEdit" className="text-[11px] font-bold uppercase tracking-wider text-slate-450 cursor-pointer">All Day Event</label>
              </div>

              {!allDay && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Start Date/Time</label>
                    <input
                      type="datetime-local"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-350 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">End Date/Time</label>
                    <input
                      type="datetime-local"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800/80 text-slate-350 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500/30"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center pt-2 text-xs">
                <button
                  type="button"
                  onClick={handleDeleteEvent}
                  disabled={deletingEvent}
                  className="px-4 py-2 bg-slate-900 border border-rose-950/20 text-rose-400 hover:bg-rose-950/15 rounded-xl transition-all flex items-center gap-1.5 font-bold uppercase tracking-wider disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {deletingEvent ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  <span>{deletingEvent ? "Deleting..." : "Delete Event"}</span>
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeEditModal}
                    className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-xl transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingEvent}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#05060f] font-bold rounded-xl transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {updatingEvent ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </span>
                    ) : (
                      "Save"
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
