"use client";

// Kanban — สไตล์ตาม design-system/taskflow/MASTER.md (token --wt-*, คลาส .wt-*)

import { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  Plus, MoreHorizontal, Trash2, X, Sparkles, Pencil, Search, ChevronDown, Check, Ban, RotateCcw,
  ListTodo, Clock, CircleCheck, Timer, CalendarDays, type LucideIcon,
} from "lucide-react";
import { makeId } from "../lib/id";
import { DatePicker } from "./DatePicker";
import { SingleSelect } from "./SingleSelect";
import { Tooltip } from "./Tooltip";
import { CancelDialog } from "./CancelDialog";
import { HoursStepper } from "./HoursStepper";
import { todayStr, toDateStr } from "../lib/date";
import { fmtDateTH, fmtHours } from "../lib/format";
import { useDialogFocus } from "../lib/useDialogFocus";
import { useMenuFocus } from "../lib/useMenuFocus";
import { useEscapeLayer } from "../lib/useEscapeLayer";
import { useListboxFocus } from "../lib/useListboxFocus";
import type { LogEntry } from "./DailyLog";
import type { Project, Category } from "../types";

export type Priority = "low" | "medium" | "high";
export type Status = "todo" | "inprogress" | "done";

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  status: Status;
  tags: string[];
  createdAt: string;
  dueDate?: string;
  projectId?: string; // โปรเจกต์ที่งานนี้สังกัด (ถ้ามี)
  categoryId?: string; // หมวดหมู่ของงานนี้ (ถ้ามี)
  completedAt?: string; // วันที่ย้ายเข้า "เสร็จสิ้น" (ใช้ซ่อนงานที่เสร็จเกิน 5 วัน)
  updatedAt?: string;   // เวลาที่แก้ล่าสุด (ISO) — server เซ็ตให้ อ่านอย่างเดียว
  cancelledAt?: string; // วันที่ยกเลิกงาน (null = ไม่ได้ยกเลิก)
  cancelReason?: string; // หมายเหตุ/เหตุผลในการยกเลิก
}

// คอลัมน์ "เสร็จสิ้น" แสดงเฉพาะงานที่เสร็จภายในกี่วันล่าสุด (นับจากวันที่เสร็จ)
const DONE_VISIBLE_DAYS = 5;

// สีความสำคัญ: ป้ายใช้ .wt-badge--pri-* ส่วนจุดใช้ค่าด้านล่าง ("ต่ำ" เป็นเทา ไม่ใช้เขียว เพราะเขียว = เสร็จสิ้น)
const PRIORITY_CONFIG: Record<Priority, { label: string; dot: string }> = {
  low:    { label: "ต่ำ",  dot: "var(--wt-muted)" },
  medium: { label: "กลาง", dot: "var(--wt-pending)" },
  high:   { label: "สูง",  dot: "var(--wt-danger)" },
};

type Tone = "todo" | "prog" | "done";
const COLUMN_CONFIG: Record<Status, { label: string; icon: LucideIcon; tone: Tone }> = {
  todo:       { label: "รอดำเนินการ",    icon: ListTodo,    tone: "todo" },
  inprogress: { label: "กำลังดำเนินการ", icon: Clock,       tone: "prog" },
  done:       { label: "เสร็จสิ้น",      icon: CircleCheck, tone: "done" },
};
/** token สีสถานะ เช่น tok("todo", "ink") → var(--wt-todo-ink) */
const tok = (tone: Tone, part?: "soft" | "ink" | "line") => `var(--wt-${tone}${part ? `-${part}` : ""})`;

const STATUSES: Status[] = ["todo", "inprogress", "done"];

function isOverdue(task: Task) { return !!task.dueDate && task.dueDate < todayStr() && task.status !== "done"; }

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
}

type TaskDraft = Omit<Task, "id" | "createdAt">;

/** เลือกแท็กได้หลายตัวจาก master (dropdown + checkbox)
 *  กล่องรายการลอย (position: fixed) แบบเดียวกับ SingleSelect — ไม่ต่อท้ายในฟอร์ม
 *  (เดิมต่อท้ายในฟอร์ม → เปิดแล้วรายการไปอยู่ใต้ขอบ popup มองไม่เห็น) และพลิกขึ้นถ้าด้านล่างไม่พอ */
const TAG_ROW_H = 40;
const TAG_LIST_MAX_H = TAG_ROW_H * 5.5 + 4; // แถวที่ 6 โผล่ครึ่งแถว บอกว่าเลื่อนดูต่อได้
const TAG_SEARCH_H = 53;
function TagMultiSelect({ id, options, value, onChange }: { id?: string; options: string[]; value: string[]; onChange: (next: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [rect, setRect] = useState<DOMRect | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); setFilter(""); };
  const panelRef = useListboxFocus<HTMLDivElement>(open, close, () => btnRef.current);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    // ปิดเมื่อหน้า/ฟอร์มเลื่อน (กันกล่องหลุดจากปุ่ม) — ยกเว้นเลื่อนในกล่องรายการเอง
    const onScroll = (e: Event) => { if (panelRef.current?.contains(e.target as Node)) return; close(); };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);
  useEscapeLayer(open, () => { close(); btnRef.current?.focus(); });

  // รวม options ของ master กับที่เลือกไว้ (เผื่อแท็กที่เลือกถูกปิด/ลบจาก master แล้ว)
  const all = Array.from(new Set([...options, ...value]));
  const f = filter.trim().toLowerCase();
  const shown = all.filter(t => !f || t.toLowerCase().includes(f)).sort();
  const hasSearch = all.length > 6;

  function toggleOpen() {
    if (open) { close(); return; }
    if (btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    setOpen(true);
  }

  // ตำแหน่งกล่อง: พลิกขึ้นถ้าด้านล่างไม่พอ (ยึดขอบล่างไว้ → พิมพ์ค้นหาแล้วกล่องหดเข้าหาปุ่ม)
  const estHeight = (hasSearch ? TAG_SEARCH_H : 0) + Math.min(TAG_LIST_MAX_H, Math.max(1, all.length) * TAG_ROW_H + 8);
  const below = rect ? window.innerHeight - rect.bottom : 0;
  const openUp = rect ? below < estHeight + 12 && rect.top > below : false;

  return (
    <div ref={ref}>
      <button ref={btnRef} id={id} type="button" onClick={toggleOpen} aria-haspopup="listbox" aria-expanded={open} className="wt-input justify-between"
        onKeyDown={e => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) { e.preventDefault(); toggleOpen(); } }}>
        <span style={{ color: value.length ? "var(--wt-text)" : "var(--wt-muted)", fontWeight: value.length ? 600 : 400 }}>
          {value.length ? `เลือกแล้ว ${value.length} แท็ก` : "เลือกแท็ก..."}
        </span>
        <ChevronDown size={16} aria-hidden style={{ color: "var(--wt-muted)", transform: open ? "rotate(180deg)" : "none", transition: "transform var(--wt-dur) var(--wt-ease)", flexShrink: 0 }} />
      </button>

      {open && rect && (
        <div ref={panelRef} className="wt-popover overflow-hidden"
          style={{
            position: "fixed",
            left: rect.left,
            width: rect.width,
            top: openUp ? undefined : rect.bottom + 6,
            bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
            zIndex: 91,
          }}>
          {hasSearch && (
            <div className="p-2" style={{ borderBottom: "1px solid var(--wt-border)" }}>
              <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="ค้นหาแท็ก..." aria-label="ค้นหาแท็ก" tabIndex={-1}
                className="wt-input" style={{ minHeight: 36 }} />
            </div>
          )}
          <div role="listbox" aria-multiselectable="true" aria-label="แท็ก" className="p-1" style={{ maxHeight: TAG_LIST_MAX_H, overflowY: "auto" }}>
            {shown.length === 0 && (
              <p className="px-3 py-3 text-center" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>
                {all.length === 0 ? "ยังไม่มีแท็ก — เพิ่มที่ ตั้งค่า → แท็ก" : "ไม่พบแท็ก"}
              </p>
            )}
            {shown.map(t => {
              const checked = value.includes(t);
              return (
                <button key={t} type="button" role="option" aria-selected={checked} tabIndex={-1} onClick={() => onChange(toggle(value, t))}
                  className="wt-option">
                  <span className="wt-checkbox" data-checked={checked}>{checked && <Check size={12} strokeWidth={3} aria-hidden />}</span>
                  <span className="truncate">{t}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface TaskModalProps {
  status: Status;
  initial?: Task;
  availableTags: string[];
  availableProjects: Project[];
  availableCategories: Category[];
  /** บันทึกรายวันที่ผูกกับงานนี้ (สำหรับแก้ชั่วโมงที่ลงไปแล้ว — เฉพาะตอนแก้งาน) */
  taskLogs?: LogEntry[];
  /** แก้ชั่วโมงของรายการบันทึกรายวันที่ผูกกับงานนี้ */
  onUpdateLogHours?: (logId: string, hours: number) => void;
  /** สร้างบันทึกรายวันของวันนี้ผูกกับงาน (ใช้ตอนแก้งานแล้วติ๊กลงเวลาวันนี้) */
  onLogTime?: (info: { taskId: string; title: string; hours: number; projectId?: string; categoryId?: string }) => void;
  onSubmit: (data: TaskDraft, log?: { hours: number }) => void;
  onClose: () => void;
}

function TaskModal({ status, initial, availableTags, availableProjects, availableCategories, taskLogs = [], onUpdateLogHours, onLogTime, onSubmit, onClose }: TaskModalProps) {
  const isEdit = !!initial;
  const boxRef = useDialogFocus<HTMLDivElement>();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? "medium");
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");
  const [projectId, setProjectId] = useState(initial?.projectId ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [alsoLog, setAlsoLog] = useState(false); // ลงเวลาที่ทำวันนี้ด้วย (เฉพาะตอนเพิ่มงานใหม่)
  const [logHours, setLogHours] = useState(1);
  // ค่าชั่วโมงที่กำลังแก้ของแต่ละบันทึก (ยังไม่ apply จนกว่าจะกดบันทึก) — key = log id
  const [logEdits, setLogEdits] = useState<Record<string, number>>({});

  // แสดงเฉพาะโปรเจกต์ที่เปิดใช้งาน — แต่คงโปรเจกต์ที่เลือกไว้แม้ถูกปิด (กรณีแก้งานเก่า)
  const pickableProjects = availableProjects.filter(p => p.isActive || p.id === projectId);
  // แสดงเฉพาะหมวดที่เปิดใช้งาน — แต่คงหมวดที่เลือกไว้แม้ถูกปิด (กรณีแก้งานเก่า)
  const pickableCategories = availableCategories.filter(c => c.isActive || c.id === categoryId);

  useEscapeLayer(true, onClose);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    // ตอนเพิ่มงานใหม่: ส่ง log ไปให้ addTask สร้างบันทึกพร้อม id ของงานที่เพิ่งสร้าง
    const log = !isEdit && alsoLog ? { hours: logHours } : undefined;
    onSubmit({ title: title.trim(), description: description.trim() || undefined, priority, status, tags, dueDate: dueDate || undefined, projectId: projectId || undefined, categoryId: categoryId || undefined }, log);
    if (isEdit && initial) {
      // ติ๊กลงเวลาวันนี้ตอนแก้งาน → สร้างบันทึกใหม่ผูกกับงานนี้
      if (alsoLog && onLogTime) {
        onLogTime({ taskId: initial.id, title: title.trim(), hours: logHours, projectId: projectId || undefined, categoryId: categoryId || undefined });
      }
      // apply การแก้ชั่วโมงของบันทึกเดิมที่ผูกกับงานนี้ (เฉพาะที่เปลี่ยนจริง)
      if (onUpdateLogHours) {
        for (const l of taskLogs) {
          const next = logEdits[l.id];
          if (next !== undefined && next !== l.hours) onUpdateLogHours(l.id, next);
        }
      }
    }
    onClose();
  }

  const col = COLUMN_CONFIG[status];
  const ColIcon = col.icon;

  return (
    <div className="wt-scrim" style={{ zIndex: 50 }} onClick={onClose}>
      <div ref={boxRef} className="wt-dialog flex flex-col overflow-hidden" style={{ maxWidth: "28rem", padding: 0, maxHeight: "90vh" }}
        onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
        <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3 shrink-0" style={{ borderBottom: "1px solid var(--wt-border)" }}>
          <div className="flex items-center gap-3 min-w-0">
            <span className={`wt-icon-tile wt-icon-tile--${col.tone}`}><ColIcon size={18} aria-hidden /></span>
            <div className="min-w-0">
              <h3 id="task-modal-title" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.4 }}>{isEdit ? "แก้ไขงาน" : "เพิ่มงานใหม่"}</h3>
              <p style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: tok(col.tone, "ink") }}>{isEdit ? "ใน" : "ลงใน"} “{col.label}”</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิด" className="wt-icon-btn -mr-2">
            <X size={18} aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label htmlFor="task-title" className="wt-label">ชื่องาน <span aria-hidden style={{ color: "var(--wt-danger-ink)" }}>*</span></label>
            <input id="task-title" className="wt-input" style={{ minHeight: 44 }} aria-required="true"
              placeholder="เช่น ทำรายงานประจำเดือน..." value={title} onChange={e => setTitle(e.target.value)} autoFocus />
          </div>

          <div>
            <label htmlFor="task-desc" className="wt-label">รายละเอียด</label>
            <textarea id="task-desc" className="wt-input"
              placeholder="รายละเอียดเพิ่มเติม..." value={description} onChange={e => setDescription(e.target.value)} rows={2} />
          </div>

          <div>
            <span id="task-pri-label" className="wt-label">ความสำคัญ</span>
            <div role="group" aria-labelledby="task-pri-label" className="flex gap-2">
              {(["low", "medium", "high"] as Priority[]).map(p => {
                const cfg = PRIORITY_CONFIG[p];
                return (
                  <button key={p} type="button" onClick={() => setPriority(p)} aria-pressed={priority === p}
                    className="wt-chip flex-1 justify-center" style={{ minHeight: 36 }}>
                    <span className="wt-dot" style={{ background: cfg.dot }} /> {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="wt-label">กำหนดส่ง</span>
            <DatePicker value={dueDate} onChange={setDueDate} clearable block placeholder="ไม่กำหนด" ariaLabel="กำหนดส่ง" />
          </div>

          {availableCategories.length > 0 && (
            <div>
              <span className="wt-label">หมวดหมู่</span>
              <SingleSelect ariaLabel="หมวดหมู่" value={categoryId} onChange={setCategoryId}
                options={[
                  { value: "", label: "— ไม่ระบุหมวดหมู่ —" },
                  ...pickableCategories.map(c => ({
                    value: c.id,
                    label: c.name + (!c.isActive ? " (ปิดใช้งาน)" : ""),
                    icon: <span style={{ fontSize: "1rem", lineHeight: 1 }}>{c.emoji}</span>,
                    dim: !c.isActive,
                  })),
                ]} />
            </div>
          )}

          {availableProjects.length > 0 && (
            <div>
              <span className="wt-label">โปรเจกต์</span>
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

          <div>
            <label htmlFor="task-tags" className="wt-label">แท็ก</label>
            <TagMultiSelect id="task-tags" options={availableTags} value={tags} onChange={setTags} />
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map(t => (
                  <span key={t} className="wt-tag" style={{ paddingRight: 4 }}>
                    #{t}
                    <button type="button" aria-label={`ลบแท็ก ${t}`} onClick={() => setTags(tags.filter(x => x !== t))}
                      className="wt-tag-x">
                      <X size={12} aria-hidden />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ลงเวลาที่ทำวันนี้ — มีทั้งตอนเพิ่มงานใหม่และตอนแก้งาน */}
          <div className="p-3.5 transition-colors"
            style={{ border: `1px solid ${alsoLog ? "var(--wt-brand)" : "var(--wt-border)"}`, background: alsoLog ? "var(--wt-brand-soft)" : "var(--wt-soft)", borderRadius: "var(--wt-r-lg)" }}>
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input type="checkbox" checked={alsoLog} onChange={e => setAlsoLog(e.target.checked)} className="sr-only" />
              <span className="wt-checkbox wt-checkbox--lg" data-checked={alsoLog}>
                {alsoLog && <Check size={14} strokeWidth={3} aria-hidden />}
              </span>
              <span className="flex items-center gap-1.5" style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>
                <Timer size={16} aria-hidden style={{ color: "var(--wt-brand-ink)" }} /> ลงเวลาที่ทำงานนี้วันนี้
              </span>
            </label>
            {alsoLog && (
              <div className="flex items-center gap-3 mt-3.5 flex-wrap" style={{ marginLeft: 34 }}>
                <HoursStepper value={logHours} onChange={setLogHours} label="ชั่วโมงที่ทำวันนี้" />
                <span style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>จะไปอยู่ในบันทึกรายวันของวันนี้</span>
              </div>
            )}
          </div>

          {/* แก้ชั่วโมงที่ลงให้งานนี้ก่อนหน้า — เฉพาะตอนแก้งาน และมีบันทึกที่ผูกไว้ */}
          {isEdit && taskLogs.length > 0 && (
            <div className="p-3.5" style={{ border: "1px solid var(--wt-border)", background: "var(--wt-soft)", borderRadius: "var(--wt-r-lg)" }}>
              <p className="flex items-center gap-1.5" style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>
                <Timer size={16} aria-hidden style={{ color: "var(--wt-brand-ink)" }} /> เวลาที่ลงให้งานนี้
              </p>
              <div className="mt-2 space-y-2">
                {[...taskLogs].sort((a, b) => b.date.localeCompare(a.date)).map(l => {
                  const val = logEdits[l.id] ?? l.hours;
                  return (
                    <div key={l.id} className="flex items-center gap-3">
                      <span style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", minWidth: 92 }}>{fmtDateTH(l.date)}</span>
                      <HoursStepper value={val} label={`ชั่วโมงของวันที่ ${fmtDateTH(l.date)}`} onChange={(next) => setLogEdits(prev => ({ ...prev, [l.id]: next }))} />
                    </div>
                  );
                })}
              </div>
              <p className="mt-2" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>แก้แล้วกด “บันทึก” เพื่อยืนยัน</p>
            </div>
          )}

          </div>
          <div className="flex gap-3 px-6 py-4 shrink-0" style={{ borderTop: "1px solid var(--wt-border)", background: "var(--wt-card)" }}>
            <button type="button" onClick={onClose} className="wt-btn wt-btn--outline flex-1" style={{ minHeight: 44 }}>
              ยกเลิก
            </button>
            <button type="submit" disabled={!title.trim()} className="wt-btn wt-btn--primary flex-1" style={{ minHeight: 44 }}>
              {isEdit ? "บันทึก" : "เพิ่มงาน"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface TaskCardProps {
  task: Task;
  loggedHours: number; // ชั่วโมงรวมที่ลงในบันทึกรายวันให้งานนี้
  project?: Project; // โปรเจกต์ที่งานนี้สังกัด (ถ้ามี)
  category?: Category; // หมวดหมู่ของงานนี้ (ถ้ามี)
  onOpenMenu: (task: Task, trigger: HTMLElement) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  isDragging: boolean;
}

function TaskCard({ task, loggedHours, project, category, onOpenMenu, onDragStart, onDragEnd, isDragging }: TaskCardProps) {
  const pri = PRIORITY_CONFIG[task.priority];
  const overdue = isOverdue(task);
  const cancelled = !!task.cancelledAt;

  return (
    <div
      draggable
      onDragStart={() => onDragStart(task.id)}
      onDragEnd={onDragEnd}
      className="wt-kcard group relative cursor-grab active:cursor-grabbing"
      // ยกเลิกแล้ว: พื้น soft + ป้าย + ขีดฆ่า (ไม่ใช้ opacity — ทำให้ตัวหนังสืออ่านยาก); opacity ใช้เฉพาะตอนลากอยู่
      style={{ opacity: isDragging ? 0.4 : 1, background: cancelled ? "var(--wt-soft)" : undefined }}
    >
      <div className="p-3.5">
        <div className="flex items-start gap-2">
          <p className="flex-1 min-w-0" style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, lineHeight: 1.45, overflowWrap: "anywhere", color: cancelled ? "var(--wt-muted)" : "var(--wt-text)", textDecoration: cancelled ? "line-through" : "none" }}>{task.title}</p>
          <button
            onClick={e => { e.stopPropagation(); onOpenMenu(task, e.currentTarget); }}
            aria-label={`ตัวเลือกของงาน ${task.title}`} aria-haspopup="menu"
            className="wt-icon-btn wt-icon-btn--sm shrink-0 -mr-1.5 -mt-1 opacity-60 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100">
            <MoreHorizontal size={16} aria-hidden />
          </button>
        </div>

        {cancelled && (
          <div className="mt-1.5">
            <Tooltip label={task.cancelReason ? `เหตุผล: ${task.cancelReason}` : "ไม่ได้ระบุเหตุผล"}>
              <span className="wt-badge wt-badge--danger" style={{ cursor: "default" }} tabIndex={0}>
                <Ban size={12} aria-hidden /> ยกเลิกแล้ว
              </span>
            </Tooltip>
          </div>
        )}

        {task.description && (
          <p className="mt-1.5 line-clamp-2" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", lineHeight: 1.5 }}>{task.description}</p>
        )}

        {(category || project || task.tags.length > 0) && (
          <div className="flex flex-wrap gap-1 mt-2.5">
            {category && <span className="wt-tag"><span aria-hidden>{category.emoji}</span> {category.name}</span>}
            {project && <span className="wt-tag"><span className="wt-dot" style={{ background: project.color }} /> {project.name}</span>}
            {task.tags.map(t => <span key={t} className="wt-tag wt-tag--muted">#{t}</span>)}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 mt-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`wt-badge wt-badge--pri-${task.priority}`}><span className="sr-only">ความสำคัญ </span>{pri.label}</span>
            {loggedHours > 0 && (
              <span className="wt-badge" style={{ background: "var(--wt-brand-soft)", color: "var(--wt-brand-ink)" }} title="ชั่วโมงที่ลงให้งานนี้">
                <Timer size={12} aria-hidden /> {fmtHours(loggedHours)} ชม.
              </span>
            )}
          </div>
          {task.dueDate && (
            <span className="inline-flex items-center gap-1 shrink-0"
              style={{ fontSize: "var(--wt-text-xs)", fontWeight: overdue ? 700 : 600, color: overdue ? "var(--wt-danger-ink)" : "var(--wt-muted)" }}>
              <CalendarDays size={12} aria-hidden /><span className="sr-only">กำหนดส่ง</span> {fmtDateTH(task.dueDate)}{overdue ? " · เลยกำหนด" : ""}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

interface KanbanBoardProps {
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
  /** ถ้าส่งมา จะใช้แทนการลบตรงๆ (เพื่อให้มี undo) */
  onDeleteTask?: (id: string) => void;
  /** รายชื่อแท็กจาก master (เฉพาะที่เปิดใช้งาน) สำหรับ dropdown เลือกแท็ก */
  availableTags?: string[];
  /** โปรเจกต์จาก master สำหรับ dropdown เลือกโปรเจกต์ของงาน */
  availableProjects?: Project[];
  /** หมวดหมู่จาก master สำหรับ dropdown เลือกหมวดหมู่ของงาน */
  availableCategories?: Category[];
  /** บันทึกรายวัน — ใช้คำนวณชั่วโมงที่ลงให้แต่ละงาน */
  logEntries?: LogEntry[];
  /** ถ้าส่งมา: ตอนเพิ่มงานแล้วติ๊ก "ลงเวลาด้วย" จะเรียกเพื่อสร้างบันทึกรายวันให้งานนั้น */
  onLogTime?: (info: { taskId: string; title: string; hours: number; projectId?: string; categoryId?: string }) => void;
  /** แก้ชั่วโมงของบันทึกรายวันที่ผูกกับงาน (ใช้ในหน้าแก้งาน) */
  onUpdateLogHours?: (logId: string, hours: number) => void;
  /** ย้ายงานเข้า/ออก "เสร็จสิ้น" → ตั้งสถานะ "เสร็จ" ของบันทึกรายวันที่ผูกกับงานนี้ตามไปด้วย */
  onSetTaskLogsDone?: (taskId: string, done: boolean) => void;
}

export function KanbanBoard({ tasks, onTasksChange, onDeleteTask, availableTags = [], availableProjects = [], availableCategories = [], logEntries = [], onLogTime, onUpdateLogHours, onSetTaskLogsDone }: KanbanBoardProps) {
  const [addingTo, setAddingTo] = useState<Status | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [query, setQuery] = useState("");
  const [priFilter, setPriFilter] = useState<Priority[]>([]);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<Status | null>(null);
  const [menu, setMenu] = useState<{ task: Task; x: number; y: number; top: number; trigger: HTMLElement } | null>(null);
  // คีย์บอร์ด: เปิดแล้วโฟกัสรายการแรก, ลูกศรเลื่อน, Esc/Tab ปิดแล้วกลับไปที่ปุ่ม ⋯ (เมนูอยู่ท้ายบอร์ด กด Tab ไปไม่ถึง)
  const menuBoxRef = useMenuFocus<HTMLDivElement>(!!menu, () => setMenu(null), () => menu?.trigger);
  const [cancelling, setCancelling] = useState<Task | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);

  // Close the task menu on outside click, scroll or resize (Escape: useMenuFocus).
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menu]);

  function addTask(data: TaskDraft, log?: { hours: number }) {
    const id = makeId("task");
    // ถ้าเพิ่มเข้าคอลัมน์ "เสร็จสิ้น" เลย → ตั้งวันที่เสร็จเป็นวันนี้
    const completedAt = data.status === "done" ? todayStr() : undefined;
    onTasksChange([...tasks, { ...data, id, createdAt: todayStr(), completedAt }]);
    // ติ๊ก "ลงเวลาด้วย" → สร้างบันทึกรายวันของวันนี้ที่ผูกกับงานนี้
    if (log && onLogTime) onLogTime({ taskId: id, title: data.title, hours: log.hours, projectId: data.projectId, categoryId: data.categoryId });
  }

  function updateTask(id: string, data: TaskDraft) {
    onTasksChange(tasks.map(t => t.id === id ? { ...t, ...data } : t));
  }

  function deleteTask(id: string) {
    if (onDeleteTask) onDeleteTask(id);
    else onTasksChange(tasks.filter(t => t.id !== id));
  }
  function cancelTask(id: string, note: string) {
    onTasksChange(tasks.map(t => t.id === id ? { ...t, cancelledAt: todayStr(), cancelReason: note || undefined } : t));
  }
  function restoreTask(id: string) {
    onTasksChange(tasks.map(t => t.id === id ? { ...t, cancelledAt: undefined, cancelReason: undefined } : t));
  }
  function moveTask(id: string, status: Status) {
    const current = tasks.find(t => t.id === id);
    if (!current || current.status === status) return;
    onTasksChange(tasks.map(t => {
      if (t.id !== id) return t;
      // เข้า done → บันทึกวันที่เสร็จ; ออกจาก done → ล้างวันที่เสร็จ
      if (status === "done") return { ...t, status, completedAt: todayStr() };
      if (current.status === "done") return { ...t, status, completedAt: undefined };
      return { ...t, status };
    }));
    // ตั้งสถานะ "เสร็จ" ของบันทึกรายวันที่ผูกกับงานนี้ตามการย้าย: เข้า done = เสร็จ, ออกจาก done = ยังไม่เสร็จ
    if (status === "done") onSetTaskLogsDone?.(id, true);
    else if (current.status === "done") onSetTaskLogsDone?.(id, false);
  }

  function handleDrop(status: Status) {
    if (draggingId) moveTask(draggingId, status);
    setDraggingId(null);
    setDragOverCol(null);
  }

  const q = query.trim().toLowerCase();
  const allTags = Array.from(new Set(tasks.flatMap(t => t.tags))).sort();
  // ชั่วโมงรวมที่ลงให้แต่ละงาน (จากบันทึกรายวัน)
  const hoursByTask = new Map<string, number>();
  for (const e of logEntries) if (e.taskId) hoursByTask.set(e.taskId, (hoursByTask.get(e.taskId) ?? 0) + e.hours);
  const projectById = new Map(availableProjects.map(p => [p.id, p]));
  const categoryById = new Map(availableCategories.map(c => [c.id, c]));
  const filterActive = !!q || priFilter.length > 0 || tagFilter.length > 0;
  const matches = (t: Task) =>
    (!q || t.title.toLowerCase().includes(q) || (t.description?.toLowerCase().includes(q) ?? false) || t.tags.some(tag => tag.toLowerCase().includes(q)))
    && (priFilter.length === 0 || priFilter.includes(t.priority))
    && (tagFilter.length === 0 || t.tags.some(tag => tagFilter.includes(tag)));

  // คอลัมน์ "เสร็จสิ้น" โชว์เฉพาะงานที่เสร็จภายใน DONE_VISIBLE_DAYS วันล่าสุด
  // (งานเก่าที่ไม่มี completedAt ใช้ createdAt เป็นตัวแทน) — งานที่ซ่อนยังอยู่ในระบบ แค่ไม่แสดงบนบอร์ด
  const doneCutoff = (() => {
    const d = new Date();
    d.setDate(d.getDate() - (DONE_VISIBLE_DAYS - 1));
    return toDateStr(d);
  })();
  const inColumn = (t: Task, colId: Status) =>
    t.status === colId
    && (colId !== "done" || (t.completedAt ?? t.createdAt) >= doneCutoff)
    && (showCancelled || !t.cancelledAt); // ซ่อนงานที่ยกเลิก เว้นแต่กดแสดง
  const cancelledCount = tasks.filter(t => t.cancelledAt).length;

  const MENU_WIDTH = 200;
  const menuLeft = menu ? Math.max(8, Math.min(menu.x - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)) : 0;
  // จำนวนเมนู: แก้ไข + ย้าย(สูงสุด 2) + ยกเลิก/คืน + ลบ → ประเมินความสูงเพื่อพลิกขึ้นถ้าล่างไม่พอ
  const menuEstHeight = menu ? 44 * (3 + STATUSES.filter(s => s !== menu.task.status).length) + 16 : 0;
  const menuUp = !!menu && menu.y + menuEstHeight > window.innerHeight && menu.top > menuEstHeight;

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Toolbar: search + filters */}
      <div className="shrink-0 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative" style={{ flex: "1 1 220px", maxWidth: 420 }}>
            <Search size={16} aria-hidden className="absolute top-1/2 -translate-y-1/2 left-3 pointer-events-none" style={{ color: "var(--wt-muted)" }} />
            <input
              value={query} onChange={e => setQuery(e.target.value)}
              placeholder="ค้นหางาน, รายละเอียด หรือแท็ก..."
              aria-label="ค้นหางาน"
              className="wt-input" style={{ paddingLeft: "2.25rem", paddingRight: "2.5rem" }} />
            {query && (
              <button onClick={() => setQuery("")} aria-label="ล้างคำค้นหา"
                className="wt-icon-btn wt-icon-btn--sm absolute top-1/2 -translate-y-1/2 right-1">
                <X size={14} aria-hidden />
              </button>
            )}
          </div>
          <div role="group" aria-label="กรองตามความสำคัญ" className="flex items-center gap-1.5">
            {(["high", "medium", "low"] as Priority[]).map(p => {
              const cfg = PRIORITY_CONFIG[p];
              return (
                <button key={p} onClick={() => setPriFilter(f => toggle(f, p))} aria-pressed={priFilter.includes(p)} className="wt-chip">
                  <span className="wt-dot" style={{ background: cfg.dot }} /> {cfg.label}
                </button>
              );
            })}
          </div>
          {filterActive && (
            <button onClick={() => { setQuery(""); setPriFilter([]); setTagFilter([]); }}
              className="wt-btn wt-btn--sm wt-btn--ghost" style={{ color: "var(--wt-brand-ink)", gap: "0.25rem" }}>
              <X size={14} aria-hidden /> ล้างตัวกรอง
            </button>
          )}
          {cancelledCount > 0 && (
            <button onClick={() => setShowCancelled(s => !s)} aria-pressed={showCancelled} className="wt-chip ml-auto">
              <Ban size={14} aria-hidden /> {showCancelled ? "ซ่อนงานที่ยกเลิก" : `งานที่ยกเลิก (${cancelledCount})`}
            </button>
          )}
        </div>
        {allTags.length > 0 && (
          <div role="group" aria-label="กรองตามแท็ก" className="flex flex-wrap items-center gap-1.5">
            {allTags.map(tag => (
              <button key={tag} onClick={() => setTagFilter(f => toggle(f, tag))} aria-pressed={tagFilter.includes(tag)} className="wt-chip">
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Columns */}
      <div className="flex gap-4 flex-1 min-h-0 overflow-x-auto pb-2 snap-x snap-proximity">
        {STATUSES.map(colId => {
          const col = COLUMN_CONFIG[colId];
          const ColIcon = col.icon;
          const colTasks = tasks.filter(t => inColumn(t, colId) && matches(t));
          const totalInCol = tasks.filter(t => inColumn(t, colId)).length;
          const isOver = dragOverCol === colId;

          return (
            <div key={colId} className="flex-1 min-w-[280px] flex flex-col snap-start"
              onDragOver={e => { e.preventDefault(); if (dragOverCol !== colId) setDragOverCol(colId); }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverCol(null); }}
              onDrop={() => handleDrop(colId)}>
              <section aria-labelledby={`col-${colId}`}
                className="flex flex-col h-full overflow-hidden transition-shadow"
                style={{
                  background: tok(col.tone, "soft"),
                  border: `1px solid ${isOver ? tok(col.tone) : tok(col.tone, "line")}`,
                  boxShadow: isOver ? `0 0 0 3px ${tok(col.tone, "line")}` : "none",
                  borderRadius: "var(--wt-r-lg)",
                }}>

                {/* Column header */}
                <div className="px-4 py-3 flex items-center gap-2" style={{ color: tok(col.tone, "ink") }}>
                  <ColIcon size={18} aria-hidden />
                  <h2 id={`col-${colId}`} style={{ fontSize: "var(--wt-text-base)", fontWeight: 800, lineHeight: 1.4 }}>{col.label}</h2>
                  <span className="ml-auto inline-flex items-center justify-center rounded-full"
                    aria-label={filterActive ? `แสดง ${colTasks.length} จาก ${totalInCol} งาน` : `${totalInCol} งาน`}
                    style={{ minWidth: 24, height: 24, padding: "0 8px", background: "var(--wt-card)", fontSize: "var(--wt-text-xs)", fontWeight: 800 }}>
                    {filterActive ? `${colTasks.length}/${totalInCol}` : totalInCol}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex-1 overflow-y-auto px-3 space-y-2" style={{ scrollbarWidth: "none" }}>
                  {colTasks.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-center" style={{ color: "var(--wt-muted)" }}>
                      <Sparkles size={24} aria-hidden className="mb-2" style={{ opacity: 0.6 }} />
                      <p style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700 }}>{filterActive ? "ไม่พบงานที่ตรงกับตัวกรอง" : "ยังไม่มีงาน"}</p>
                      <p style={{ fontSize: "var(--wt-text-xs)", marginTop: 2 }}>{filterActive ? "ลองปรับตัวกรอง" : "กดปุ่มด้านล่างเพื่อเพิ่ม"}</p>
                    </div>
                  )}
                  {colTasks.map(task => (
                    <TaskCard key={task.id} task={task} loggedHours={hoursByTask.get(task.id) ?? 0}
                      project={task.projectId ? projectById.get(task.projectId) : undefined}
                      category={task.categoryId ? categoryById.get(task.categoryId) : undefined}
                      onOpenMenu={(t, el) => { const r = el.getBoundingClientRect(); setMenu({ task: t, x: r.right, y: r.bottom, top: r.top, trigger: el }); }}
                      onDragStart={setDraggingId} onDragEnd={() => { setDraggingId(null); setDragOverCol(null); }}
                      isDragging={draggingId === task.id} />
                  ))}
                </div>

                {/* Add task */}
                <div className="p-3">
                  <button onClick={() => setAddingTo(colId)} aria-label={`เพิ่มงานใน ${col.label}`} className="wt-col-add"
                    style={{ color: tok(col.tone, "ink"), "--wt-col-line": tok(col.tone, "line"), "--wt-col-solid": tok(col.tone) } as CSSProperties}>
                    <Plus size={16} aria-hidden /> เพิ่มงาน
                  </button>
                </div>
              </section>
            </div>
          );
        })}
      </div>

      {/* Task actions menu — rendered at root with fixed position so it
          escapes the column's overflow clipping and any card hover-transform. */}
      {menu && (
        <div ref={menuBoxRef} role="menu" aria-label={`ตัวเลือกของงาน ${menu.task.title}`} className="wt-popover py-1.5 overflow-hidden"
          style={{ position: "fixed", top: menuUp ? undefined : menu.y + 6, bottom: menuUp ? window.innerHeight - menu.top + 6 : undefined, left: menuLeft, width: MENU_WIDTH, zIndex: 60 }}>
          <button role="menuitem" onClick={() => { setEditing(menu.task); setMenu(null); }} className="wt-menu-item">
            <Pencil size={16} aria-hidden style={{ color: "var(--wt-muted)" }} /> แก้ไข
          </button>
          <div role="separator" style={{ borderTop: "1px solid var(--wt-border)", margin: "4px 0" }} />
          {STATUSES.filter(s => s !== menu.task.status).map(s => {
            const c = COLUMN_CONFIG[s];
            const MoveIcon = c.icon;
            return (
              <button key={s} role="menuitem" onClick={() => { moveTask(menu.task.id, s); setMenu(null); }} className="wt-menu-item">
                <MoveIcon size={16} aria-hidden style={{ color: tok(c.tone, "ink") }} /> ย้ายไป {c.label}
              </button>
            );
          })}
          <div role="separator" style={{ borderTop: "1px solid var(--wt-border)", margin: "4px 0" }} />
          {menu.task.cancelledAt ? (
            <button role="menuitem" onClick={() => { restoreTask(menu.task.id); setMenu(null); }} className="wt-menu-item">
              <RotateCcw size={16} aria-hidden style={{ color: "var(--wt-muted)" }} /> คืนสถานะงาน
            </button>
          ) : (
            <button role="menuitem" onClick={() => { setCancelling(menu.task); setMenu(null); }} className="wt-menu-item">
              <Ban size={16} aria-hidden style={{ color: "var(--wt-danger-ink)" }} /> ยกเลิกงาน
            </button>
          )}
          <button role="menuitem" onClick={() => { deleteTask(menu.task.id); setMenu(null); }} className="wt-menu-item wt-menu-item--danger">
            <Trash2 size={16} aria-hidden /> ลบงาน
          </button>
        </div>
      )}

      {/* Backdrop to catch outside clicks while the menu is open. */}
      {menu && <div className="fixed inset-0" style={{ zIndex: 55 }} onClick={() => setMenu(null)} />}

      {cancelling && <CancelDialog title={cancelling.title} onConfirm={note => { cancelTask(cancelling.id, note); setCancelling(null); }} onClose={() => setCancelling(null)} />}

      {addingTo && <TaskModal status={addingTo} availableTags={availableTags} availableProjects={availableProjects} availableCategories={availableCategories} onSubmit={addTask} onClose={() => setAddingTo(null)} />}
      {editing && <TaskModal status={editing.status} initial={editing} availableTags={availableTags} availableProjects={availableProjects} availableCategories={availableCategories} taskLogs={logEntries.filter(e => e.taskId === editing.id)} onUpdateLogHours={onUpdateLogHours} onLogTime={onLogTime} onSubmit={data => updateTask(editing.id, data)} onClose={() => setEditing(null)} />}
    </div>
  );
}
