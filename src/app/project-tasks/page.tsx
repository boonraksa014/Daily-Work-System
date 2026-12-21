"use client";

// งานตามโปรเจกต์ — สไตล์ตาม design-system/taskflow/MASTER.md
// ชั่วโมงไม่นับบันทึกรายวันที่ยกเลิก (เหมือนหน้ารายงาน) — กรองตอนแสดงผลเท่านั้น ไม่แตะข้อมูล

import { useState, useMemo, useEffect } from "react";
import {
  Ban, ChevronLeft, ChevronRight, CircleCheck, Clock, Hourglass, Kanban, Layers, ListTodo, NotebookPen, Search, X,
  type LucideIcon,
} from "lucide-react";
import { useData } from "@/lib/store";
import { Tooltip } from "@/components/Tooltip";
import { DatePicker } from "@/components/DatePicker";
import { MultiSelect } from "@/components/MultiSelect";
import { EmptyState, SectionHead } from "@/components/Section";
import { fmtHours } from "@/lib/format";
import type { Status } from "@/components/KanbanBoard";

const NONE = "__none__";
const PAGE_SIZE = 12;

type StatusCfg = { label: string; badge: string; icon: LucideIcon };
const TASK_STATUS: Record<Status, StatusCfg> = {
  todo:       { label: "รอดำเนินการ",    badge: "wt-badge--todo", icon: ListTodo },
  inprogress: { label: "กำลังดำเนินการ", badge: "wt-badge--prog", icon: Clock },
  done:       { label: "เสร็จสิ้น",       badge: "wt-badge--done", icon: CircleCheck },
};
const LOG_OPEN: StatusCfg = { label: "ค้าง", badge: "wt-badge--pending", icon: Hourglass };
const CANCELLED: StatusCfg = { label: "ยกเลิก", badge: "wt-badge--danger", icon: Ban };

// รวมงาน Kanban + บันทึกรายวัน เป็นแถวเดียวกัน (log ที่ผูก task = รวมชั่วโมงเข้า task ไม่แสดงซ้ำ)
interface Row {
  id: string;
  kind: "task" | "log";
  projectId?: string;
  title: string;
  description: string;
  status: StatusCfg;
  cancelReason?: string; // เหตุผลถ้ายกเลิก
  hours: number;   // เวลาที่ใช้ (ชม.)
  created: string; // YYYY-MM-DD
  updated: string; // ISO (task) หรือ YYYY-MM-DD (log)
}

// createdAt = "YYYY-MM-DD", updatedAt(task) = ISO → format เป็นเวลาท้องถิ่น
function fmtDate(s?: string) {
  if (!s) return "-";
  return new Date(s.length <= 10 ? s + "T00:00:00" : s).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
}
// วันที่ (เวลาท้องถิ่น) แบบ YYYY-MM-DD ใช้เทียบกับตัวกรองช่วงวันที่
function dayKey(s: string) {
  if (s.length <= 10) return s;
  const d = new Date(s);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtDateTime(s?: string) {
  if (!s) return "-";
  if (s.length <= 10) return fmtDate(s); // บันทึกรายวันมีแค่วันที่ — ไม่ต่อ "00:00" ให้ดูเหมือนอัปเดตตอนเที่ยงคืน
  return new Date(s).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export default function ProjectTasksPage() {
  const { tasks, logEntries, projects } = useData();
  const [selected, setSelected] = useState<string[]>([]); // ว่าง = ทุกโปรเจกต์
  const [query, setQuery] = useState("");
  const [updatedFrom, setUpdatedFrom] = useState(""); // YYYY-MM-DD ("" = ไม่จำกัด)
  const [updatedTo, setUpdatedTo] = useState("");
  const [page, setPage] = useState(1);

  const projById = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects]);
  const projKey = (projectId?: string) => (projectId && projById.has(projectId) ? projectId : NONE);

  // สร้างแถวรวม: task (พร้อมชั่วโมงรวมจาก log ที่ผูก) + บันทึกรายวันที่ "ไม่ผูก" task
  const allRows = useMemo<Row[]>(() => {
    const taskIds = new Set(tasks.map(t => t.id));
    const hoursByTask = new Map<string, number>();
    for (const e of logEntries) {
      if (e.cancelledAt) continue; // บันทึกที่ยกเลิกไม่นับเป็นเวลาที่ใช้
      if (e.taskId && taskIds.has(e.taskId)) hoursByTask.set(e.taskId, (hoursByTask.get(e.taskId) ?? 0) + e.hours);
    }
    const taskRows: Row[] = tasks.map(t => ({
      id: t.id, kind: "task", projectId: t.projectId, title: t.title, description: t.description ?? "",
      status: t.cancelledAt ? CANCELLED : TASK_STATUS[t.status], cancelReason: t.cancelReason,
      hours: hoursByTask.get(t.id) ?? 0,
      created: t.createdAt, updated: t.updatedAt ?? t.createdAt,
    }));
    // log ที่ไม่ผูก task (หรือ task ถูกลบไปแล้ว) → แถวของตัวเอง
    const logRows: Row[] = logEntries
      .filter(e => !(e.taskId && taskIds.has(e.taskId)))
      .map(e => ({
        id: e.id, kind: "log", projectId: e.projectId, title: e.title, description: e.note ?? "",
        status: e.cancelledAt ? CANCELLED : e.done ? TASK_STATUS.done : LOG_OPEN, cancelReason: e.cancelReason,
        hours: e.hours,
        created: e.date, updated: e.date,
      }));
    return [...taskRows, ...logRows];
  }, [tasks, logEntries]);

  const hasUnassigned = allRows.some(r => projKey(r.projectId) === NONE);
  // ตัวเลือกของ dropdown โปรเจกต์ (เลือกได้หลายตัว) — โปรเจกต์ที่ปิดใช้งานยังกรองได้ (มีงานเก่า) แต่แสดงแบบขาวดำ
  const projectOptions = [
    // เปิดใช้งานก่อน (เรียงตามชื่อ) → ปิดใช้งาน → "ไม่ระบุโปรเจกต์" ท้ายสุด
    ...[...projects].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name)).map(p => ({
      value: p.id,
      label: p.name + (!p.isActive ? " (ปิดใช้งาน)" : ""),
      icon: <span className="wt-dot" style={{ width: 10, height: 10, background: p.color }} />,
      dim: !p.isActive,
    })),
    ...(hasUnassigned ? [{ value: NONE, label: "ไม่ระบุโปรเจกต์", icon: <span className="wt-dot" style={{ width: 10, height: 10, background: "var(--wt-muted)" }} /> }] : []),
  ];

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    return allRows
      .filter(r => {
        if (selected.length > 0 && !selected.includes(projKey(r.projectId))) return false;
        if (q && !r.title.toLowerCase().includes(q) && !r.description.toLowerCase().includes(q)) return false;
        if (updatedFrom || updatedTo) {
          const d = dayKey(r.updated);
          if (updatedFrom && d < updatedFrom) return false;
          if (updatedTo && d > updatedTo) return false;
        }
        return true;
      })
      .sort((a, b) => b.updated.localeCompare(a.updated));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, selected, q, updatedFrom, updatedTo]);

  const selKey = [...selected].sort().join(",");
  useEffect(() => { setPage(1); }, [selKey, q, updatedFrom, updatedTo]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  // ชั่วโมงรวม: ไม่นับบันทึกรายวันที่ยกเลิก (แถวงานคิดจากบันทึกที่ไม่ยกเลิกอยู่แล้ว)
  const totalHours = filtered.reduce((s, r) => s + (r.kind === "log" && r.status === CANCELLED ? 0 : r.hours), 0);
  const anyFilter = selected.length > 0 || !!q || !!updatedFrom || !!updatedTo;

  const clearAll = () => { setSelected([]); setQuery(""); setUpdatedFrom(""); setUpdatedTo(""); };

  return (
    <div className="space-y-4">
      {/* Header + filters */}
      <section aria-labelledby="pt-title" className="wt-card">
        <SectionHead id="pt-title" icon={Layers} title="งานตามโปรเจกต์"
          subtitle={<>งาน Kanban + บันทึกรายวัน แยกตามโปรเจกต์ · <span aria-live="polite">{filtered.length} รายการ · รวม {fmtHours(totalHours)} ชม.</span></>}
          action={anyFilter && (
            // อยู่มุมขวาบนของการ์ด (ไม่ต่อท้ายแถวตัวกรอง → แถวตัวกรองไม่ขยับ/ไม่ตกบรรทัดตอนปุ่มโผล่)
            <button type="button" onClick={clearAll} className="wt-btn wt-btn--sm wt-btn--ghost shrink-0" style={{ color: "var(--wt-brand-ink)", gap: "0.25rem" }}>
              <X size={14} aria-hidden /> ล้างตัวกรอง
            </button>
          )} />

        {/* แถวตัวกรอง: ค้นหา · โปรเจกต์ · อัปเดตล่าสุด — ทุกช่องมีป้ายชื่อด้านบน ตัวควบคุมเรียงขอบล่างตรงกัน
            จอแคบ: ขึ้นบรรทัดใหม่เอง (ค้นหาเต็มแถว → โปรเจกต์เต็มแถว → ช่วงวันที่ 2 ช่องเท่ากัน) */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="min-w-0" style={{ flex: "1 1 260px" }}>
            <label htmlFor="pt-search" className="wt-label">ค้นหา</label>
            <div className="relative">
              <Search size={16} aria-hidden className="absolute top-1/2 -translate-y-1/2 left-3 pointer-events-none" style={{ color: "var(--wt-muted)" }} />
              <input id="pt-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="หัวข้อ / รายละเอียดงาน..."
                className="wt-input" style={{ paddingLeft: "2.25rem", paddingRight: "2.5rem" }} />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="ล้างคำค้นหา"
                  className="wt-icon-btn wt-icon-btn--sm absolute top-1/2 -translate-y-1/2 right-1">
                  <X size={14} aria-hidden />
                </button>
              )}
            </div>
          </div>

          <div className="w-full sm:w-60">
            <label htmlFor="pt-project" className="wt-label">โปรเจกต์</label>
            <MultiSelect id="pt-project" ariaLabel="โปรเจกต์" placeholder="ทุกโปรเจกต์" searchLabel="ค้นหาโปรเจกต์"
              emptyText="ยังไม่มีโปรเจกต์" options={projectOptions} value={selected} onChange={setSelected}
              summary={sel => sel.length === 1
                ? <>{sel[0].icon}<span className="truncate">{sel[0].label}</span></>
                : <span className="truncate">{sel.length} โปรเจกต์</span>} />
          </div>

          {/* กรองตามวันที่อัปเดตล่าสุด — เลือกฝั่งเดียวก็ได้ */}
          <div role="group" aria-labelledby="pt-date-label" className="w-full sm:w-auto">
            <span id="pt-date-label" className="wt-label">อัปเดตล่าสุด</span>
            <div className="flex items-center gap-2">
              <div className="flex-1 sm:flex-none sm:w-40">
                <DatePicker value={updatedFrom} max={updatedTo || undefined} onChange={setUpdatedFrom} block
                  clearable placeholder="ตั้งแต่" ariaLabel="อัปเดตล่าสุดตั้งแต่วันที่" />
              </div>
              <span aria-hidden style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, color: "var(--wt-muted)" }}>ถึง</span>
              <div className="flex-1 sm:flex-none sm:w-40">
                <DatePicker value={updatedTo} min={updatedFrom || undefined} onChange={setUpdatedTo} block
                  clearable placeholder="ถึงวันที่" ariaLabel="อัปเดตล่าสุดถึงวันที่" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Table */}
      <section aria-label="รายการงาน" className="wt-card">
        {filtered.length === 0 ? (
          <EmptyState emoji="🗂️" text="ไม่พบงาน" hint={anyFilter ? "ลองปรับตัวกรองหรือคำค้นหา" : "เพิ่มงานใน Kanban หรือบันทึกรายวันแล้วจะขึ้นที่นี่"}>
            {anyFilter && (
              <button type="button" onClick={clearAll} className="wt-btn wt-btn--sm wt-btn--secondary mt-3">
                <X size={14} aria-hidden /> ล้างตัวกรองทั้งหมด
              </button>
            )}
          </EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto" style={{ marginInline: "-0.625rem" }} role="region" aria-label="ตารางงานตามโปรเจกต์ (เลื่อนซ้าย–ขวาได้)" tabIndex={0}>
              <table className="wt-table" style={{ minWidth: 900 }}>
                <thead>
                  <tr>
                    <th scope="col">โปรเจกต์</th>
                    <th scope="col">หัวข้องาน</th>
                    <th scope="col">รายละเอียดงาน</th>
                    <th scope="col">สถานะงาน</th>
                    <th scope="col" className="wt-num">ชั่วโมง</th>
                    <th scope="col">วันที่สร้าง</th>
                    <th scope="col">อัปเดตล่าสุด</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => {
                    const proj = r.projectId ? projById.get(r.projectId) : undefined;
                    const cancelled = r.status === CANCELLED;
                    const KindIcon = r.kind === "task" ? Kanban : NotebookPen;
                    const kindLabel = r.kind === "task" ? "งาน Kanban" : "บันทึกรายวัน";
                    const StIcon = r.status.icon;
                    const badge = (
                      <span className={`wt-badge ${r.status.badge}`} style={cancelled ? { cursor: "default" } : undefined} tabIndex={cancelled ? 0 : undefined}>
                        <StIcon size={12} aria-hidden /> {r.status.label}
                      </span>
                    );
                    return (
                      <tr key={r.kind + r.id}>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <span className="inline-flex items-center gap-2" style={{ fontWeight: 700 }}>
                            <span className="wt-dot" style={{ background: proj?.color ?? "var(--wt-muted)" }} />
                            {proj?.name ?? <span style={{ color: "var(--wt-muted)", fontWeight: 600 }}>ไม่ระบุ</span>}
                          </span>
                        </td>
                        <td style={{ minWidth: 180 }}>
                          <span className="inline-flex items-start gap-2" style={{ fontWeight: 700, color: cancelled ? "var(--wt-muted)" : "var(--wt-text)" }}>
                            <Tooltip label={kindLabel} wrapperStyle={{ flexShrink: 0, lineHeight: 0, marginTop: 2 }}>
                              <KindIcon size={16} aria-hidden style={{ color: "var(--wt-muted)" }} />
                            </Tooltip>
                            <span><span className="sr-only">{kindLabel}: </span>{r.title}</span>
                          </span>
                        </td>
                        <td style={{ color: "var(--wt-muted)", maxWidth: 320 }}>
                          {r.description
                            ? <Tooltip label={r.description} wrapperStyle={{ display: "block" }}><span className="line-clamp-2" style={{ cursor: "default" }}>{r.description}</span></Tooltip>
                            : <span aria-label="ไม่มีรายละเอียด">-</span>}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {cancelled
                            ? <Tooltip label={r.cancelReason ? `เหตุผล: ${r.cancelReason}` : "ไม่ได้ระบุเหตุผล"}>{badge}</Tooltip>
                            : badge}
                        </td>
                        <td className="wt-num" style={{ fontWeight: 800, color: r.hours > 0 && !(cancelled && r.kind === "log") ? "var(--wt-text)" : "var(--wt-muted)" }}>
                          {r.hours > 0 ? `${fmtHours(r.hours)} ชม.` : "-"}
                        </td>
                        <td style={{ color: "var(--wt-muted)", whiteSpace: "nowrap" }}>{fmtDate(r.created)}</td>
                        <td style={{ color: "var(--wt-muted)", whiteSpace: "nowrap" }}>{fmtDateTime(r.updated)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <nav aria-label="เปลี่ยนหน้า" className="flex items-center justify-between gap-3 flex-wrap mt-4 pt-4" style={{ borderTop: "1px solid var(--wt-border)" }}>
              <span style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>
                แสดง {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} จาก {filtered.length} รายการ
              </span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={current === 1} aria-label="หน้าก่อนหน้า" className="wt-icon-btn">
                  <ChevronLeft size={18} aria-hidden />
                </button>
                <span aria-live="polite" className="tabular-nums" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 800, color: "var(--wt-text)", padding: "0 0.5rem", whiteSpace: "nowrap" }}>
                  หน้า {current} / {pageCount}
                </span>
                <button type="button" onClick={() => setPage(p => Math.min(pageCount, p + 1))} disabled={current === pageCount} aria-label="หน้าถัดไป" className="wt-icon-btn">
                  <ChevronRight size={18} aria-hidden />
                </button>
              </div>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}
