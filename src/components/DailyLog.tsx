"use client";

// บันทึกรายวัน — สไตล์ตาม design-system/taskflow/MASTER.md (token --wt-*, คลาส .wt-*)

import { useState, type ReactNode } from "react";
import {
  Plus, Trash2, ChevronLeft, ChevronRight, ChevronDown, CircleCheck, Circle, Pencil, Search, X, Ban, RotateCcw,
  CalendarDays, CalendarRange, NotebookPen, Timer, ListTodo, Clock, type LucideIcon,
} from "lucide-react";
import { makeId } from "../lib/id";
import { Tooltip } from "./Tooltip";
import { CancelDialog } from "./CancelDialog";
import { HoursStepper } from "./HoursStepper";
import type { Category, Project } from "../types";
import type { Task } from "./KanbanBoard";
import { DatePicker } from "./DatePicker";
import { SingleSelect } from "./SingleSelect";
import { todayStr, offsetDate } from "../lib/date";
import { fmtDateTH, fmtHours } from "../lib/format";
import { useDialogFocus } from "../lib/useDialogFocus";
import { useEscapeLayer } from "../lib/useEscapeLayer";

export interface LogEntry {
  id: string;
  date: string;
  title: string;
  note?: string;
  hours: number;
  category: string;
  taskId?: string; // งาน Kanban ที่ผูกไว้ (ถ้ามี)
  projectId?: string; // โปรเจกต์ที่เกี่ยวข้อง (ถ้ามี)
  done: boolean;
  cancelledAt?: string; // วันที่ยกเลิก (null = ไม่ได้ยกเลิก)
  cancelReason?: string; // หมายเหตุการยกเลิก
}

/** หา category ตามชื่อ; ถ้าถูกลบไปแล้วคืนค่า fallback กลางๆ */
function findCat(categories: Category[], name: string): Category {
  return categories.find(c => c.name === name) ?? { id: "", name, emoji: "📌", color: "#94a3b8", isActive: true };
}

function formatDateThai(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function weekdayThai(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("th-TH", { weekday: "long" });
}

/** ไอคอน + สีของสถานะงาน Kanban (ใช้กับงานที่ผูกไว้) */
const TASK_STATUS_UI: Record<Task["status"], { icon: LucideIcon; ink: string; label: string }> = {
  todo:       { icon: ListTodo,    ink: "var(--wt-todo-ink)", label: "รอดำเนินการ" },
  inprogress: { icon: Clock,       ink: "var(--wt-prog-ink)", label: "กำลังดำเนินการ" },
  done:       { icon: CircleCheck, ink: "var(--wt-done-ink)", label: "เสร็จสิ้น" },
};

/** กรอบ popup ของฟอร์มเพิ่ม/แก้รายการ (Esc ปิดได้ — จัดการใน DailyLog) */
function EntryDialog({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const boxRef = useDialogFocus<HTMLDivElement>();
  return (
    <div className="wt-scrim" style={{ zIndex: 50 }} onClick={onClose}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="entry-form-title" className="wt-dialog flex flex-col overflow-hidden"
        style={{ maxWidth: "28rem", padding: 0, maxHeight: "90vh" }} onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

interface EntryFormProps {
  date: string;
  initial?: LogEntry;
  categories: Category[];
  tasks: Task[];
  projects: Project[];
  onSubmit: (entry: Omit<LogEntry, "id">) => void;
  onCancel: () => void;
}

function EntryForm({ date, initial, categories, tasks, projects, onSubmit, onCancel }: EntryFormProps) {
  const isEdit = !!initial;
  const [title, setTitle] = useState(initial?.title ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [hours, setHours] = useState(initial?.hours ?? 1);
  // รายการใหม่: หมวดหมู่เริ่มต้นเป็น "ยังไม่ได้เลือก" (ให้ผู้ใช้เลือกเอง ไม่เดาให้) แต่ต้องเลือกก่อนบันทึก
  const [category, setCategory] = useState(initial?.category ?? "");
  const [catError, setCatError] = useState(false);
  const [taskId, setTaskId] = useState(initial?.taskId ?? "");
  const [projectId, setProjectId] = useState(initial?.projectId ?? "");
  // แสดงเฉพาะหมวดที่เปิดใช้งาน — แต่ยังคงโชว์หมวดที่เลือกอยู่แม้ถูกปิด (กรณีแก้รายการเก่า)
  const pickable = categories.filter(c => c.isActive || c.name === category);
  // งานยังไม่เสร็จมาก่อน + คงงานที่เลือกไว้แม้เสร็จแล้ว (กรณีแก้รายการเก่า)
  const pickableTasks = tasks.filter(t => t.status !== "done" || t.id === taskId);
  // แสดงเฉพาะโปรเจกต์ที่เปิดใช้งาน + คงโปรเจกต์ที่เลือกไว้แม้ถูกปิด (กรณีแก้รายการเก่า)
  const pickableProjects = projects.filter(p => p.isActive || p.id === projectId);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (!category) {
      setCatError(true);
      document.getElementById("entry-category")?.focus();
      return;
    }
    onSubmit({ date, title: title.trim(), note: note.trim() || undefined, hours, category, taskId: taskId || undefined, projectId: projectId || undefined, done: initial?.done ?? false });
  }

  // เลือกงานแล้วถ้ายังไม่ได้พิมพ์ชื่อ ให้เติมชื่อจากงานให้อัตโนมัติ + สืบทอดโปรเจกต์ของงานถ้ายังไม่ได้เลือก
  function pickTask(id: string) {
    setTaskId(id);
    if (id) {
      const t = tasks.find(x => x.id === id);
      if (t && !title.trim()) setTitle(t.title);
      if (t?.projectId && !projectId) setProjectId(t.projectId);
    }
  }

  return (
    <>
      <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3 shrink-0" style={{ borderBottom: "1px solid var(--wt-border)" }}>
        <div className="flex items-center gap-3 min-w-0">
          <span className="wt-icon-tile">{isEdit ? <Pencil size={18} aria-hidden /> : <NotebookPen size={18} aria-hidden />}</span>
          <div className="min-w-0">
            <h3 id="entry-form-title" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.4 }}>{isEdit ? "แก้ไขรายการ" : "บันทึกงานใหม่"}</h3>
            <p style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-muted)" }}>{formatDateThai(date)}</p>
          </div>
        </div>
        <button type="button" onClick={onCancel} aria-label="ปิด" className="wt-icon-btn -mr-2">
          <X size={18} aria-hidden />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label htmlFor="entry-title" className="wt-label">ทำอะไร <span aria-hidden style={{ color: "var(--wt-danger-ink)" }}>*</span></label>
            <input id="entry-title" className="wt-input" style={{ minHeight: 44, fontWeight: 600 }} aria-required="true"
              placeholder="ทำอะไรวันนี้..." value={title} onChange={e => setTitle(e.target.value)} autoFocus />
          </div>

          <div>
            <label htmlFor="entry-note" className="wt-label">บันทึกเพิ่มเติม</label>
            <textarea id="entry-note" className="wt-input" rows={2}
              placeholder="รายละเอียด (ไม่จำเป็น)..." value={note} onChange={e => setNote(e.target.value)} />
          </div>

          {/* Category — dropdown แบบเดียวกับฟอร์มงาน · เริ่มต้นยังไม่ได้เลือก แต่ต้องเลือกก่อนบันทึก (การ์ด/รายงานไม่มีหมวด "ไม่ระบุ") */}
          <div>
            <label htmlFor="entry-category" className="wt-label">หมวดหมู่ <span aria-hidden style={{ color: "var(--wt-danger-ink)" }}>*</span></label>
            <SingleSelect id="entry-category" ariaLabel="หมวดหมู่" value={category} onChange={v => { setCategory(v); setCatError(false); }}
              placeholder="เลือกหมวดหมู่..." invalid={catError} describedBy={catError ? "entry-category-error" : undefined}
              options={pickable.map(c => ({
                value: c.name,
                label: c.name + (!c.isActive ? " (ปิดใช้งาน)" : ""),
                icon: <span style={{ fontSize: "1rem", lineHeight: 1 }}>{c.emoji}</span>,
                dim: !c.isActive,
              }))} />
            {catError && (
              <p id="entry-category-error" role="alert" className="mt-1.5" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-danger-ink)" }}>
                เลือกหมวดหมู่ก่อนบันทึก
              </p>
            )}
          </div>

          {/* Task link (optional) */}
          {tasks.length > 0 && (
            <div>
              <span className="wt-label">งานที่เกี่ยวข้อง <span style={{ color: "var(--wt-muted)", fontWeight: 600 }}>(ไม่บังคับ)</span></span>
              <SingleSelect ariaLabel="ผูกกับงาน" value={taskId} onChange={pickTask}
                options={[
                  { value: "", label: "— ไม่ผูกกับงาน —" },
                  ...pickableTasks.map(t => {
                    const st = TASK_STATUS_UI[t.status];
                    const StIcon = st.icon;
                    return { value: t.id, label: t.title, icon: <StIcon size={15} aria-label={st.label} style={{ color: st.ink }} /> };
                  }),
                ]} />
            </div>
          )}

          {/* Project link (optional) */}
          {projects.length > 0 && (
            <div>
              <span className="wt-label">โปรเจกต์ <span style={{ color: "var(--wt-muted)", fontWeight: 600 }}>(ไม่บังคับ)</span></span>
              <SingleSelect ariaLabel="โปรเจกต์" value={projectId} onChange={setProjectId}
                options={[
                  { value: "", label: "— ไม่ระบุโปรเจกต์ —" },
                  ...pickableProjects.map(p => ({
                    value: p.id,
                    label: p.name + (!p.isActive ? " (ปิดใช้งาน)" : ""),
                    icon: <span className="wt-dot" style={{ width: 10, height: 10, background: p.color }} />,
                    dim: !p.isActive,
                  })),
                ]} />
            </div>
          )}

          {/* Hours */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="flex items-center gap-1.5" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, color: "var(--wt-text)" }}>
              <Timer size={16} aria-hidden style={{ color: "var(--wt-brand-ink)" }} /> ชั่วโมงที่ใช้
            </span>
            <HoursStepper value={hours} onChange={setHours} label="ชั่วโมงที่ใช้" />
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 shrink-0" style={{ borderTop: "1px solid var(--wt-border)", background: "var(--wt-card)" }}>
          <button type="button" onClick={onCancel} className="wt-btn wt-btn--outline flex-1" style={{ minHeight: 44 }}>
            ยกเลิก
          </button>
          <button type="submit" disabled={!title.trim()} className="wt-btn wt-btn--primary flex-1" style={{ minHeight: 44 }}>
            {isEdit ? "บันทึก" : "บันทึกงาน"}
          </button>
        </div>
      </form>
    </>
  );
}

interface EntryCardProps {
  entry: LogEntry;
  categories: Category[];
  tasks: Task[];
  projects: Project[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string) => void;
  onCancel: (id: string) => void;
  onRestore: (id: string) => void;
}

function EntryCard({ entry, categories, tasks, projects, onToggle, onDelete, onEdit, onCancel, onRestore }: EntryCardProps) {
  const cat = findCat(categories, entry.category);
  const linkedTask = entry.taskId ? tasks.find(t => t.id === entry.taskId) : undefined;
  const linkedProject = entry.projectId ? projects.find(p => p.id === entry.projectId) : undefined;
  const cancelled = !!entry.cancelledAt;
  const dimmed = cancelled || entry.done;
  const linkedSt = linkedTask ? TASK_STATUS_UI[linkedTask.status] : null;
  const LinkedIcon = linkedSt?.icon;

  return (
    <div className="wt-card group flex gap-3"
      style={{
        padding: "0.875rem 1rem",
        borderColor: cancelled ? "var(--wt-danger-line)" : entry.done ? "var(--wt-done-line)" : undefined,
        // ยกเลิกแล้ว: พื้น soft + ขอบแดง + ป้าย + ขีดฆ่า (ไม่ใช้ opacity — ทำให้ตัวหนังสืออ่านยาก)
        background: cancelled ? "var(--wt-soft)" : undefined,
      }}>
      {/* Toggle */}
      <button onClick={() => onToggle(entry.id)} aria-pressed={entry.done} aria-label={`เสร็จแล้ว: ${entry.title}`}
        className="wt-icon-btn wt-icon-btn--sm shrink-0 -ml-1.5 -mt-0.5" style={{ color: entry.done ? "var(--wt-done)" : "var(--wt-muted)" }}>
        {entry.done ? <CircleCheck size={22} aria-hidden /> : <Circle size={22} aria-hidden />}
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0 pt-0.5">
        <p className={dimmed ? "line-through" : ""} style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, lineHeight: 1.45, overflowWrap: "anywhere", color: dimmed ? "var(--wt-muted)" : "var(--wt-text)" }}>
          {entry.title}
        </p>
        {entry.note && (
          <p className="mt-0.5" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", lineHeight: 1.5 }}>{entry.note}</p>
        )}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {cancelled && (
            <Tooltip label={entry.cancelReason ? `เหตุผล: ${entry.cancelReason}` : "ไม่ได้ระบุเหตุผล"}>
              <span className="wt-badge wt-badge--danger" style={{ cursor: "default" }} tabIndex={0}>
                <Ban size={12} aria-hidden /> ยกเลิกแล้ว
              </span>
            </Tooltip>
          )}
          <span className="wt-tag"><span aria-hidden>{cat.emoji}</span> {entry.category}</span>
          <span className="wt-badge" style={{ background: "var(--wt-brand-soft)", color: "var(--wt-brand-ink)" }}>
            <Timer size={12} aria-hidden /> {fmtHours(entry.hours)} ชม.
          </span>
          {linkedTask && linkedSt && LinkedIcon && (
            <span className="wt-tag" style={{ maxWidth: 200 }} title={linkedTask.title}>
              <LinkedIcon size={12} aria-hidden style={{ color: linkedSt.ink, flexShrink: 0 }} />
              <span className="sr-only">งาน ({linkedSt.label}): </span>
              <span className="truncate">{linkedTask.title}</span>
            </span>
          )}
          {linkedProject && (
            <span className="wt-tag" style={{ maxWidth: 200 }} title={linkedProject.name}>
              <span className="wt-dot" style={{ background: linkedProject.color }} />
              <span className="truncate">{linkedProject.name}</span>
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="shrink-0 flex items-start gap-0.5 -mr-1.5 opacity-60 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 transition-opacity">
        <button onClick={() => onEdit(entry.id)} aria-label="แก้ไขรายการ" title="แก้ไข" className="wt-icon-btn wt-icon-btn--sm">
          <Pencil size={16} aria-hidden />
        </button>
        {cancelled ? (
          <button onClick={() => onRestore(entry.id)} aria-label="คืนสถานะรายการ" title="คืนสถานะ" className="wt-icon-btn wt-icon-btn--sm">
            <RotateCcw size={16} aria-hidden />
          </button>
        ) : (
          <button onClick={() => onCancel(entry.id)} aria-label="ยกเลิกงาน" title="ยกเลิกงาน" className="wt-icon-btn wt-icon-btn--sm">
            <Ban size={16} aria-hidden />
          </button>
        )}
        <button onClick={() => onDelete(entry.id)} aria-label="ลบรายการ" title="ลบ" className="wt-icon-btn wt-icon-btn--sm wt-icon-btn--danger">
          <Trash2 size={16} aria-hidden />
        </button>
      </div>
    </div>
  );
}

interface DailyLogProps {
  entries: LogEntry[];
  categories: Category[];
  tasks: Task[];
  projects: Project[];
  onEntriesChange: (entries: LogEntry[]) => void;
  /** ถ้าส่งมา จะใช้แทนการลบตรงๆ (เพื่อให้มี undo) */
  onDeleteEntry?: (id: string) => void;
}

type LogMode = "day" | "range";

export function DailyLog({ entries, categories, tasks, projects, onEntriesChange, onDeleteEntry }: DailyLogProps) {
  const [mode, setMode] = useState<LogMode>("day");
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [rangeStart, setRangeStart] = useState(offsetDate(todayStr(), -6));
  const [rangeEnd, setRangeEnd] = useState(todayStr());
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [headerOpen, setHeaderOpen] = useState(false); // ย่อ/ขยายส่วนสถิติของ header (เริ่มต้น = ยุบ)
  const [cancelling, setCancelling] = useState<LogEntry | null>(null);

  // ปิด popup เพิ่ม/แก้ไขด้วย Escape (ถ้ามี dropdown เปิดอยู่ในฟอร์ม Esc แรกปิดแค่ dropdown)
  useEscapeLayer(showAdd || !!editingId, () => { setShowAdd(false); setEditingId(null); });

  const q = query.trim().toLowerCase();
  const matchSearch = (e: LogEntry) => !q || e.title.toLowerCase().includes(q) || (e.note?.toLowerCase().includes(q) ?? false) || e.category.toLowerCase().includes(q);

  // normalize range so start <= end
  const [rs, re] = rangeStart <= rangeEnd ? [rangeStart, rangeEnd] : [rangeEnd, rangeStart];

  const baseEntries = mode === "day"
    ? entries.filter(e => e.date === selectedDate)
    : entries.filter(e => e.date >= rs && e.date <= re);

  // สรุปตัวเลขไม่นับรายการที่ยกเลิก (รายการยังแสดงในลิสต์ตามเดิม)
  const activeEntries = baseEntries.filter(e => !e.cancelledAt);
  const totalHours = activeEntries.reduce((s, e) => s + e.hours, 0);
  const doneCount = activeEntries.filter(e => e.done).length;
  const completionPct = activeEntries.length > 0 ? Math.round((doneCount / activeEntries.length) * 100) : 0;

  const visibleEntries = baseEntries.filter(matchSearch);
  // range: newest day first, grouped by date
  const visibleSorted = mode === "range" ? [...visibleEntries].sort((a, b) => b.date.localeCompare(a.date)) : visibleEntries;
  const groupDates = mode === "range" ? Array.from(new Set(visibleSorted.map(e => e.date))) : [];

  const isToday = selectedDate === todayStr();
  const isPast = selectedDate < todayStr();

  function addEntry(data: Omit<LogEntry, "id">) {
    onEntriesChange([...entries, { ...data, id: makeId("log") }]);
    setShowAdd(false);
  }
  function updateEntry(id: string, data: Omit<LogEntry, "id">) {
    onEntriesChange(entries.map(e => e.id === id ? { ...e, ...data } : e));
    setEditingId(null);
  }
  function toggleEntry(id: string) { onEntriesChange(entries.map(e => e.id === id ? { ...e, done: !e.done } : e)); }
  function deleteEntry(id: string) {
    if (onDeleteEntry) onDeleteEntry(id);
    else onEntriesChange(entries.filter(e => e.id !== id));
  }
  function cancelEntry(id: string, note: string) {
    onEntriesChange(entries.map(e => e.id === id ? { ...e, cancelledAt: todayStr(), cancelReason: note || undefined } : e));
  }
  function restoreEntry(id: string) {
    onEntriesChange(entries.map(e => e.id === id ? { ...e, cancelledAt: undefined, cancelReason: undefined } : e));
  }

  const editingEntry = editingId ? entries.find(e => e.id === editingId) ?? null : null;

  function renderEntry(entry: LogEntry) {
    return <EntryCard key={entry.id} entry={entry} categories={categories} tasks={tasks} projects={projects} onToggle={toggleEntry} onDelete={deleteEntry} onEdit={setEditingId} onCancel={id => setCancelling(entries.find(e => e.id === id) ?? null)} onRestore={restoreEntry} />;
  }

  const MODES: [LogMode, string, LucideIcon][] = [["day", "รายวัน", CalendarDays], ["range", "ช่วงวันที่", CalendarRange]];

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Header card */}
      <section aria-label="เลือกวันที่และสรุป" className="wt-card shrink-0" style={{ padding: 0, overflow: "hidden" }}>
        <div className="px-5 py-4 space-y-3">
          {/* Mode toggle + collapse */}
          <div className="flex items-center justify-between gap-2">
            <div className="wt-segment" role="group" aria-label="มุมมอง">
              {MODES.map(([m, label, ModeIcon]) => (
                <button key={m} onClick={() => { setMode(m); setShowAdd(false); setEditingId(null); }} aria-pressed={mode === m}>
                  <ModeIcon size={15} aria-hidden /> {label}
                </button>
              ))}
            </div>
            <button onClick={() => setHeaderOpen(o => !o)} aria-expanded={headerOpen}
              className="wt-btn wt-btn--sm wt-btn--ghost shrink-0" style={{ color: "var(--wt-muted)", gap: "0.375rem" }}>
              <span className="sr-only">{headerOpen ? "ย่อสรุป" : "ขยายสรุป"}</span>
              {!headerOpen && <span>{activeEntries.length} งาน · {fmtHours(totalHours)} ชม.</span>}
              <ChevronDown size={16} aria-hidden style={{ transform: headerOpen ? "rotate(180deg)" : "none", transition: "transform var(--wt-dur) var(--wt-ease)" }} />
            </button>
          </div>

          {mode === "day" ? (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1 min-w-0">
                <button onClick={() => setSelectedDate(offsetDate(selectedDate, -1))} aria-label="วันก่อนหน้า" className="wt-icon-btn -ml-2">
                  <ChevronLeft size={20} aria-hidden />
                </button>
                <div className="px-1 min-w-0" aria-live="polite">
                  <h2 className="flex items-center gap-2" style={{ fontSize: "var(--wt-text-lg)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.3 }}>
                    {isToday ? "วันนี้" : weekdayThai(selectedDate)}
                    {isPast && <span className="wt-tag wt-tag--muted">ย้อนหลัง</span>}
                  </h2>
                  <p style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>{formatDateThai(selectedDate)}</p>
                </div>
                <button onClick={() => setSelectedDate(offsetDate(selectedDate, 1))} aria-label="วันถัดไป" className="wt-icon-btn">
                  <ChevronRight size={20} aria-hidden />
                </button>
              </div>
              <div className="flex items-center gap-2">
                {!isToday && (
                  <button onClick={() => setSelectedDate(todayStr())} className="wt-btn wt-btn--sm wt-btn--secondary">
                    วันนี้
                  </button>
                )}
                <DatePicker value={selectedDate} onChange={setSelectedDate} ariaLabel="เลือกวันที่" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, color: "var(--wt-text)" }}>จาก</span>
              <DatePicker value={rangeStart} max={rangeEnd} onChange={setRangeStart} ariaLabel="วันที่เริ่ม" />
              <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, color: "var(--wt-text)" }}>ถึง</span>
              <DatePicker value={rangeEnd} min={rangeStart} onChange={setRangeEnd} ariaLabel="วันที่สิ้นสุด" />
              <span style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>· {activeEntries.length} รายการ</span>
            </div>
          )}
        </div>

        {headerOpen && (
          <div style={{ borderTop: "1px solid var(--wt-border)" }}>
            {/* Stats */}
            <div className="grid grid-cols-3">
              {[
                { label: mode === "day" ? "งานทั้งหมด" : "รายการในช่วง", value: activeEntries.length, icon: NotebookPen, tile: "wt-icon-tile" },
                { label: "เสร็จแล้ว", value: doneCount,             icon: CircleCheck, tile: "wt-icon-tile wt-icon-tile--done" },
                { label: "ชั่วโมง",   value: fmtHours(totalHours),  icon: Timer,       tile: "wt-icon-tile" },
              ].map((s, i) => {
                const StatIcon = s.icon;
                return (
                  <div key={s.label} className="flex flex-col items-center gap-1 py-4 px-3 text-center" style={{ borderLeft: i ? "1px solid var(--wt-border)" : undefined }}>
                    <span className={s.tile}><StatIcon size={18} aria-hidden /></span>
                    <span style={{ fontSize: "var(--wt-text-xl)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.15 }}>{s.value}</span>
                    <span style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", fontWeight: 600 }}>{s.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Progress bar */}
            {activeEntries.length > 0 && (
              <div className="px-5 pb-4">
                <div className="flex items-center justify-between mb-1.5">
                  <span id="log-progress-label" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, color: "var(--wt-muted)" }}>ความคืบหน้า</span>
                  <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 800, color: "var(--wt-done-ink)" }}>{completionPct}%</span>
                </div>
                <div role="progressbar" aria-labelledby="log-progress-label" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPct}
                  className="h-2 rounded-full overflow-hidden" style={{ background: "var(--wt-border)" }}>
                  <div className="h-full w-full rounded-full"
                    style={{ transform: `scaleX(${completionPct / 100})`, transformOrigin: "left", background: "var(--wt-done)", transition: "transform var(--wt-dur-slow) var(--wt-ease)" }} />
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Search */}
      {baseEntries.length > 0 && (
        <div className="relative shrink-0">
          <Search size={16} aria-hidden className="absolute top-1/2 -translate-y-1/2 left-3 pointer-events-none" style={{ color: "var(--wt-muted)" }} />
          <input
            value={query} onChange={e => setQuery(e.target.value)}
            placeholder={mode === "day" ? "ค้นหารายการในวันนี้..." : "ค้นหาในช่วงที่เลือก..."}
            aria-label="ค้นหารายการ"
            className="wt-input" style={{ paddingLeft: "2.25rem", paddingRight: "2.5rem" }} />
          {query && (
            <button onClick={() => setQuery("")} aria-label="ล้างคำค้นหา"
              className="wt-icon-btn wt-icon-btn--sm absolute top-1/2 -translate-y-1/2 right-1">
              <X size={14} aria-hidden />
            </button>
          )}
        </div>
      )}

      {/* Entries */}
      <div className="flex-1 overflow-y-auto space-y-2.5" style={{ scrollbarWidth: "none" }}>
        {baseEntries.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="flex items-center justify-center mb-4" style={{ width: 72, height: 72, borderRadius: "50%", background: "var(--wt-brand-soft)", color: "var(--wt-brand-ink)" }}>
              <NotebookPen size={30} aria-hidden />
            </span>
            <p style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)" }}>{mode === "day" ? "ยังไม่มีรายการงาน" : "ไม่มีรายการในช่วงนี้"}</p>
            <p style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", marginTop: 4 }}>{mode === "day" ? "เริ่มบันทึกงานที่ทำวันนี้กันเลย!" : "ลองเลือกช่วงวันอื่น"}</p>
          </div>
        )}
        {baseEntries.length > 0 && visibleEntries.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center" style={{ color: "var(--wt-muted)" }}>
            <Search size={28} aria-hidden style={{ opacity: 0.6 }} />
            <p style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)", marginTop: 8 }}>ไม่พบรายการที่ค้นหา</p>
            <p style={{ fontSize: "var(--wt-text-sm)", marginTop: 2 }}>ลองคำอื่นดู</p>
          </div>
        )}

        {/* Day mode: flat list */}
        {mode === "day" && visibleEntries.map(renderEntry)}

        {/* Range mode: grouped by date (newest first) */}
        {mode === "range" && groupDates.map(date => {
          const items = visibleSorted.filter(e => e.date === date);
          const dayHours = items.reduce((s, e) => s + e.hours, 0);
          return (
            <div key={date} className="space-y-2.5">
              <div className="flex items-center gap-2 pt-1">
                <h3 style={{ fontSize: "var(--wt-text-sm)", fontWeight: 800, color: "var(--wt-text)" }}>{weekdayThai(date)}</h3>
                <span style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>{fmtDateTH(date)} · {items.length} รายการ · {fmtHours(dayHours)} ชม.</span>
                <div className="flex-1 h-px" style={{ background: "var(--wt-border)" }} />
              </div>
              {items.map(renderEntry)}
            </div>
          );
        })}
      </div>

      {/* Add button (day mode only) */}
      {mode === "day" && (
        <button onClick={() => { setShowAdd(true); setEditingId(null); }} className="wt-btn wt-btn--primary w-full shrink-0" style={{ minHeight: 44 }}>
          <Plus size={18} aria-hidden /> เพิ่มงาน
        </button>
      )}

      {/* Add entry popup (day mode only) */}
      {showAdd && mode === "day" && (
        <EntryDialog onClose={() => setShowAdd(false)}>
          <EntryForm onSubmit={addEntry} onCancel={() => setShowAdd(false)} date={selectedDate} categories={categories} tasks={tasks} projects={projects} />
        </EntryDialog>
      )}

      {/* Edit entry popup */}
      {editingEntry && (
        <EntryDialog onClose={() => setEditingId(null)}>
          <EntryForm initial={editingEntry} date={editingEntry.date} categories={categories} tasks={tasks} projects={projects}
            onSubmit={data => updateEntry(editingEntry.id, data)} onCancel={() => setEditingId(null)} />
        </EntryDialog>
      )}

      {/* Cancel entry popup */}
      {cancelling && (
        <CancelDialog title={cancelling.title}
          onConfirm={note => { cancelEntry(cancelling.id, note); setCancelling(null); }}
          onClose={() => setCancelling(null)} />
      )}
    </div>
  );
}
