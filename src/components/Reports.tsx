"use client";

// หน้ารายงาน — สไตล์ตาม design-system/taskflow/MASTER.md
// กราฟ: สีเดียว --wt-chart-mark, เส้นกริด/แกนบางสี --wt-border, ตัวหนังสือใช้สีตัวอักษรเสมอ (ไม่ใช้สีข้อมูล)
// ทุกกราฟมีทางอ่านโดยไม่ต้องชี้เมาส์: แท่งรายวันมีโหมด "ตาราง", แท่งเรียงลำดับมีตัวเลขกำกับทุกแถว
// ตัวเลขสรุป/กราฟไม่นับรายการและงานที่ยกเลิก (กรองตอนแสดงผลเท่านั้น) — ตารางรายการล่าสุดและไฟล์ Excel ยังแสดงพร้อมสถานะ "ยกเลิก"

import { useState, type ReactNode } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from "recharts";
import {
  Award, Ban, CalendarCheck, ChartColumn, CircleCheck, Clock, Download, Flame, FolderKanban, History, Hourglass,
  Kanban, Link2, ListTodo, LoaderCircle, Table2, Tags, Timer, TrendingUp, type LucideIcon,
} from "lucide-react";
import { toDateStr, todayStr, offsetDate } from "../lib/date";
import { fmtDateTH, fmtHours } from "@/lib/format";
import { DatePicker } from "./DatePicker";
import { Tooltip } from "./Tooltip";
import { EmptyState, SectionHead } from "./Section";
import type { LogEntry } from "./DailyLog";
import type { Task } from "./KanbanBoard";
import type { Category, Project } from "@/types";

interface ReportsProps {
  logEntries: LogEntry[];
  tasks: Task[];
  categories: Category[];
  projects: Project[];
}

const PRESETS: [string, number][] = [["7 วัน", 7], ["30 วัน", 30], ["3 เดือน", 90]];

const STATUS_ROWS: { key: Task["status"]; label: string; icon: LucideIcon; tone: "todo" | "prog" | "done" }[] = [
  { key: "todo",       label: "รอดำเนินการ",    icon: ListTodo,    tone: "todo" },
  { key: "inprogress", label: "กำลังดำเนินการ", icon: Clock,       tone: "prog" },
  { key: "done",       label: "เสร็จสิ้น",       icon: CircleCheck, tone: "done" },
];

const TASK_STATUS_UI: Record<Task["status"], { icon: LucideIcon; ink: string; label: string }> = {
  todo:       { icon: ListTodo,    ink: "var(--wt-todo-ink)", label: "รอดำเนินการ" },
  inprogress: { icon: Clock,       ink: "var(--wt-prog-ink)", label: "กำลังดำเนินการ" },
  done:       { icon: CircleCheck, ink: "var(--wt-done-ink)", label: "เสร็จสิ้น" },
};
const CANCELLED_UI = { icon: Ban, ink: "var(--wt-danger-ink)", label: "ยกเลิกแล้ว" };

/** "ศ. 12 ธ.ค." — วันที่แบบมีวันในสัปดาห์ ใช้ในกล่องข้อมูลและตารางของกราฟ */
function fmtDayTH(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  return new Date(y, m - 1, d).toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short" });
}

interface DayPoint { day: string; date: string; hours: number; done: number }

/** กล่องข้อมูลตอนชี้กราฟ: ตัวเลขเด่น ชื่อชุดข้อมูลรอง (มีเส้นสีบอกชุดข้อมูล) */
function DoneTip({ active, payload }: { active?: boolean; payload?: { value: number; payload: DayPoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div style={{ background: "var(--wt-card)", border: "1px solid var(--wt-border)", borderRadius: "var(--wt-r-md)", boxShadow: "var(--wt-shadow-pop)", padding: "0.5rem 0.75rem" }}>
      <p style={{ fontSize: "var(--wt-text-base)", fontWeight: 800, color: "var(--wt-text)" }}>{p.value} งาน</p>
      <p className="flex items-center gap-1.5" style={{ fontSize: "var(--wt-text-xs)", fontWeight: 600, color: "var(--wt-muted)" }}>
        <span aria-hidden style={{ width: 12, height: 2, borderRadius: 1, background: "var(--wt-chart-mark)" }} />
        เสร็จ · {fmtDayTH(p.payload.date)}
      </p>
    </div>
  );
}

interface RankItem { key: string; label: string; value: number; marker?: ReactNode; meta?: string; muted?: boolean }

/** แท่งเรียงลำดับ (ชั่วโมง): ชื่อซ้าย ตัวเลขเดียวขวา แท่งสีเดียวมุมโค้งเฉพาะปลาย */
function RankList({ items }: { items: RankItem[] }) {
  const max = Math.max(1, ...items.map(i => i.value));
  return (
    <ul className="space-y-3">
      {items.map(it => (
        <li key={it.key}>
          <div className="flex items-center justify-between gap-3 mb-1.5" style={{ fontSize: "var(--wt-text-sm)" }}>
            <span className="flex items-center gap-2 min-w-0">
              {it.marker}
              <span className="truncate" title={it.label} style={{ fontWeight: 700, color: it.muted ? "var(--wt-muted)" : "var(--wt-text)" }}>{it.label}</span>
              {it.meta && <span className="shrink-0" style={{ fontWeight: 600, color: "var(--wt-muted)", whiteSpace: "nowrap" }}>{it.meta}</span>}
            </span>
            <span className="shrink-0 tabular-nums" style={{ fontWeight: 800, color: "var(--wt-text)", whiteSpace: "nowrap" }}>{fmtHours(it.value)} ชม.</span>
          </div>
          <div aria-hidden style={{ height: 8 }}>
            {it.value > 0 && (
              <div style={{ height: "100%", width: `${Math.max(1.5, (it.value / max) * 100)}%`, background: "var(--wt-chart-mark)", borderRadius: "0 4px 4px 0" }} />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Reports({ logEntries, tasks, categories, projects }: ReportsProps) {
  // ช่วงวันที่ — ค่าเริ่มต้น = 1 เดือนล่าสุด
  const [startDate, setStartDate] = useState(() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return toDateStr(d); });
  const [endDate, setEndDate] = useState(() => todayStr());
  const [exporting, setExporting] = useState(false);
  const [doneView, setDoneView] = useState<"chart" | "table">("chart");
  const catByName = (name: string) => categories.find(c => c.name === name);

  // จัดให้ start <= end เสมอ แล้วกรองบันทึกรายวันให้อยู่ในช่วง
  const [rangeStart, rangeEnd] = startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
  const dayCount = Math.max(1, Math.round((new Date(rangeEnd + "T00:00:00").getTime() - new Date(rangeStart + "T00:00:00").getTime()) / 86400000) + 1);
  // rangeLogs = ทุกบันทึกในช่วง (รวมที่ยกเลิก) → ตารางรายการล่าสุด + Excel
  const rangeLogs = logEntries.filter(e => e.date >= rangeStart && e.date <= rangeEnd);
  // ตัวเลขสรุป/กราฟไม่นับรายการและงานที่ยกเลิก (กรองตอนแสดงผล ไม่แตะข้อมูลใน db)
  const rangeActive = rangeLogs.filter(e => !e.cancelledAt);
  const activeTasks = tasks.filter(t => !t.cancelledAt);
  const cancelledTaskCount = tasks.length - activeTasks.length;
  const manyDays = dayCount > 7;

  // Per-day series over the selected range (oldest -> newest)
  const days: DayPoint[] = Array.from({ length: dayCount }, (_, i) => {
    const dateStr = offsetDate(rangeStart, i);
    const dayName = new Date(dateStr + "T00:00:00").toLocaleDateString("th-TH", manyDays ? { day: "numeric", month: "short" } : { weekday: "short" });
    const hours = rangeActive.filter(e => e.date === dateStr).reduce((s, e) => s + e.hours, 0);
    // นับงาน Kanban ที่ "เสร็จ" ตามวันที่เสร็จจริง (completedAt) — งานเก่าที่ไม่มีให้ใช้ createdAt แทน
    const done = activeTasks.filter(t => t.status === "done" && (t.completedAt ?? t.createdAt) === dateStr).length;
    return { day: dayName, date: dateStr, hours, done };
  });
  const totalDone = days.reduce((s, d) => s + d.done, 0);
  const doneDays = days.filter(d => d.done > 0).reverse(); // ตารางแทนกราฟ: ใหม่สุดก่อน

  // Category breakdown
  const catMap: Record<string, number> = {};
  rangeActive.forEach(e => { catMap[e.category] = (catMap[e.category] || 0) + e.hours; });
  const categoryData = Object.entries(catMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  // Streak: consecutive days with >=1 entry, ending today (or yesterday as grace)
  const entryDates = new Set(logEntries.filter(e => !e.cancelledAt).map(e => e.date));
  let streak = 0;
  {
    const d = new Date();
    if (!entryDates.has(toDateStr(d))) d.setDate(d.getDate() - 1);
    while (entryDates.has(toDateStr(d))) { streak++; d.setDate(d.getDate() - 1); }
  }

  // Stats (อิงช่วงที่เลือก)
  const totalHours = rangeActive.reduce((s, e) => s + e.hours, 0);
  const doneEntries = rangeActive.filter(e => e.done).length;
  const completionRate = rangeActive.length > 0 ? Math.round((doneEntries / rangeActive.length) * 100) : 0;
  const avgHoursPerDay = (days.reduce((s, d) => s + d.hours, 0) / dayCount).toFixed(1);
  const topCat = categoryData[0] ? catByName(categoryData[0].name) : undefined;
  const topCategory = categoryData[0] ? `${topCat?.emoji ? topCat.emoji + " " : ""}${categoryData[0].name}` : "-";

  // เวลาที่ใช้ต่องาน Kanban (จากบันทึกที่ผูก task ในช่วง) — Top 6
  const taskHourMap: Record<string, number> = {};
  rangeActive.forEach(e => { if (e.taskId) taskHourMap[e.taskId] = (taskHourMap[e.taskId] || 0) + e.hours; });
  const taskTimeData = Object.entries(taskHourMap)
    .map(([id, value]) => { const task = tasks.find(t => t.id === id); return { id, task, title: task?.title ?? "(งานที่ถูกลบ)", value }; })
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const stats: { key: string; icon: LucideIcon; tile: string; label: string; value: string | number; unit: string }[] = [
    { key: "hours",      icon: Timer,       tile: "wt-icon-tile",                 label: "ชั่วโมงงานทั้งหมด", value: fmtHours(totalHours), unit: "ชม." },
    { key: "completion", icon: CircleCheck, tile: "wt-icon-tile wt-icon-tile--done", label: "อัตราความสำเร็จ", value: completionRate,      unit: "%" },
    { key: "avg",        icon: TrendingUp,  tile: "wt-icon-tile",                 label: "เฉลี่ยต่อวัน",      value: avgHoursPerDay,      unit: "ชม./วัน" },
    { key: "topcat",     icon: Award,       tile: "wt-icon-tile",                 label: "หมวดหมู่หลัก",      value: topCategory,         unit: "" },
  ];

  // สรุปตามโปรเจกต์: ชั่วโมง (จากบันทึก) + จำนวนงาน/เสร็จ (จาก Kanban) รวม "ไม่ระบุ" เป็นถังเดียว
  const NONE = "__none__";
  const projById = new Map(projects.map(p => [p.id, p]));
  const projAgg = new Map<string, { name: string; color: string; hours: number; tasks: number; done: number }>();
  const ensureProj = (id: string, name: string, color: string) => {
    let row = projAgg.get(id);
    if (!row) { row = { name, color, hours: 0, tasks: 0, done: 0 }; projAgg.set(id, row); }
    return row;
  };
  for (const e of rangeActive) {
    const p = e.projectId ? projById.get(e.projectId) : undefined;
    ensureProj(p?.id ?? NONE, p?.name ?? "ไม่ระบุโปรเจกต์", p?.color ?? "var(--wt-muted)").hours += e.hours;
  }
  for (const t of activeTasks) {
    const p = t.projectId ? projById.get(t.projectId) : undefined;
    const row = ensureProj(p?.id ?? NONE, p?.name ?? "ไม่ระบุโปรเจกต์", p?.color ?? "var(--wt-muted)");
    row.tasks += 1;
    if (t.status === "done") row.done += 1;
  }
  const projectStats = [...projAgg.values()]
    .filter(r => r.hours > 0 || r.tasks > 0)
    .sort((a, b) => b.hours - a.hours || b.tasks - a.tasks);

  // Export รายงานเป็น Excel (.xlsx) แบบมีสไตล์ — โหลด exceljs เฉพาะตอนกด (code-split)
  async function exportExcel() {
    setExporting(true);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const projName = (id?: string) => (id ? projById.get(id)?.name ?? "" : "");
      const catNameById = (id?: string) => (id ? categories.find(c => c.id === id)?.name ?? "" : "");
      const statusLabel: Record<string, string> = { todo: "รอดำเนินการ", inprogress: "กำลังดำเนินการ", done: "เสร็จสิ้น" };
      const priLabel: Record<string, string> = { low: "ต่ำ", medium: "กลาง", high: "สูง" };

      // ── สี/เส้นขอบ ──
      const HEADER_BG = "FF2D1F6E", BAND_BG = "FFF5F3FF", BORDER = "FFE7E1F5";
      const thin = { style: "thin" as const, color: { argb: BORDER } };
      const border = { top: thin, left: thin, bottom: thin, right: thin };
      const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
      // คืนสไตล์ของช่อง "สถานะ" ตามค่า
      const statusStyle = (v: string): { bg: string; fg: string } | null => {
        if (/ยกเลิก/.test(v)) return { bg: "FFFFE4E6", fg: "FFB91C1C" };
        if (/เสร็จ/.test(v)) return { bg: "FFD1FAE5", fg: "FF065F46" };
        if (/กำลัง/.test(v)) return { bg: "FFFFEDD5", fg: "FF9A3412" };
        if (/(ค้าง|รอ)/.test(v)) return { bg: "FFFEF3C7", fg: "FF92400E" };
        return null;
      };

      interface Col { header: string; key: string; width: number; statusCol?: boolean }
      const addSheet = (name: string, cols: Col[], rows: Record<string, string | number>[]) => {
        const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
        ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width }));
        // หัวตาราง
        const head = ws.getRow(1);
        head.height = 24;
        head.eachCell(cell => {
          cell.fill = fill(HEADER_BG);
          cell.font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
          cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
          cell.border = border;
        });
        // เนื้อข้อมูล
        rows.forEach((r, i) => {
          const row = ws.addRow(r);
          row.eachCell(cell => {
            cell.border = border;
            cell.font = { size: 11 };
            cell.alignment = { vertical: "top", wrapText: true };
            if (i % 2 === 1) cell.fill = fill(BAND_BG); // แถบสลับสี
          });
          const sc = cols.find(c => c.statusCol);
          if (sc) {
            const cell = row.getCell(sc.key);
            const st = statusStyle(String(cell.value ?? ""));
            if (st) { cell.fill = fill(st.bg); cell.font = { size: 11, bold: true, color: { argb: st.fg } }; cell.alignment = { vertical: "middle", horizontal: "center" }; }
          }
        });
        ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      };

      const wb = new ExcelJS.Workbook();
      wb.creator = "TaskFlow";

      addSheet("บันทึกรายวัน", [
        { header: "วันที่", key: "date", width: 12 },
        { header: "งาน", key: "title", width: 44 },
        { header: "หมวดหมู่", key: "category", width: 16 },
        { header: "โปรเจกต์", key: "project", width: 14 },
        { header: "ชั่วโมง", key: "hours", width: 9 },
        { header: "สถานะ", key: "status", width: 10, statusCol: true },
        { header: "งานที่ผูก", key: "linked", width: 30 },
        { header: "บันทึก", key: "note", width: 38 },
      ], [...rangeLogs].sort((a, b) => b.date.localeCompare(a.date)).map(e => ({
        date: e.date, title: e.title, category: e.category, project: projName(e.projectId),
        hours: e.hours, status: e.cancelledAt ? "ยกเลิก" : e.done ? "เสร็จ" : "ค้าง",
        linked: tasks.find(t => t.id === e.taskId)?.title ?? "", note: e.note ?? "",
      })));

      addSheet("งาน Kanban", [
        { header: "งาน", key: "title", width: 44 },
        { header: "สถานะ", key: "status", width: 16, statusCol: true },
        { header: "ความสำคัญ", key: "priority", width: 12 },
        { header: "โปรเจกต์", key: "project", width: 14 },
        { header: "หมวดหมู่", key: "category", width: 16 },
        { header: "แท็ก", key: "tags", width: 22 },
        { header: "กำหนดส่ง", key: "due", width: 12 },
        { header: "วันที่เสร็จ", key: "completed", width: 12 },
        { header: "สร้างเมื่อ", key: "created", width: 12 },
      ], tasks.map(t => ({
        title: t.title, status: t.cancelledAt ? "ยกเลิก" : (statusLabel[t.status] ?? t.status), priority: priLabel[t.priority] ?? t.priority,
        project: projName(t.projectId), category: catNameById(t.categoryId), tags: t.tags.join(", "),
        due: t.dueDate ?? "", completed: t.completedAt ?? "", created: t.createdAt,
      })));

      addSheet("สรุปโปรเจกต์", [
        { header: "โปรเจกต์", key: "name", width: 26 },
        { header: "ชั่วโมงรวม", key: "hours", width: 12 },
        { header: "งานทั้งหมด", key: "tasks", width: 12 },
        { header: "เสร็จแล้ว", key: "done", width: 12 },
      ], projectStats.map(r => ({ name: r.name, hours: r.hours, tasks: r.tasks, done: r.done })));

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `taskflow-report-${todayStr()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const tickInterval = manyDays ? Math.floor(dayCount / 6) : 0;
  const isPreset = (n: number) => endDate === todayStr() && startDate === offsetDate(todayStr(), -(n - 1));
  const recent = [...rangeLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);

  return (
    <div className="space-y-5">
      {/* ตัวกรองช่วงวันที่ (คุมทุกส่วนด้านล่าง) + วันติดต่อกัน + export */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <DatePicker value={startDate} max={endDate} onChange={setStartDate} ariaLabel="วันที่เริ่ม" />
          <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, color: "var(--wt-muted)" }}>ถึง</span>
          <DatePicker value={endDate} min={startDate} max={todayStr()} onChange={setEndDate} ariaLabel="วันที่สิ้นสุด" />
          <div className="wt-segment" role="group" aria-label="เลือกช่วงเวลาด่วน">
            {PRESETS.map(([label, n]) => (
              <button key={n} type="button" aria-pressed={isPreset(n)}
                onClick={() => { setEndDate(todayStr()); setStartDate(offsetDate(todayStr(), -(n - 1))); }}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5" title="จำนวนวันที่บันทึกงานต่อเนื่องจนถึงวันนี้"
            style={{ minHeight: 36, padding: "0 0.75rem", borderRadius: "var(--wt-r-full)", background: "var(--wt-brand-soft)", color: "var(--wt-brand-ink)", fontSize: "var(--wt-text-sm)", fontWeight: 800, whiteSpace: "nowrap" }}>
            <Flame size={16} aria-hidden /> {streak} วันติด
          </span>
          <button type="button" onClick={exportExcel} disabled={exporting} aria-busy={exporting} className="wt-btn wt-btn--primary">
            {exporting ? <LoaderCircle size={16} aria-hidden className="animate-spin" /> : <Download size={16} aria-hidden />}
            {exporting ? "กำลังสร้าง…" : "Export Excel"}
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(s => {
          const Icon = s.icon;
          const isText = s.key === "topcat"; // ค่าเป็นชื่อหมวด ไม่ใช่ตัวเลข → ตัวเล็กลง แต่สูงบรรทัดเท่ากัน
          return (
            <div key={s.key} className="wt-card">
              <span className={s.tile}><Icon size={18} aria-hidden /></span>
              <p className={`mt-3${isText ? " truncate" : ""}`} title={isText ? String(s.value) : undefined}
                style={{ fontSize: isText ? "var(--wt-text-md)" : "var(--wt-text-xl)", fontWeight: 800, lineHeight: "calc(var(--wt-text-xl) * 1.1)", color: "var(--wt-text)" }}>
                {s.value}
                {s.unit && <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-muted)" }}>{s.unit === "%" ? "%" : ` ${s.unit}`}</span>}
              </p>
              <p className="mt-1" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-muted)" }}>{s.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* งานที่เสร็จรายวัน: กราฟ หรือ ตาราง (ตารางคือทางเลือกที่อ่านได้ไม่ต้องชี้เมาส์) */}
        <section aria-labelledby="rep-done" className="wt-card lg:col-span-3">
          <SectionHead id="rep-done" icon={CalendarCheck} title="งานที่เสร็จรายวัน"
            subtitle={`${fmtDateTH(rangeStart)} – ${fmtDateTH(rangeEnd)} · รวม ${totalDone} งาน`}
            action={totalDone > 0 && (
              <div className="wt-segment shrink-0" role="group" aria-label="รูปแบบการแสดงผล">
                <button type="button" aria-pressed={doneView === "chart"} onClick={() => setDoneView("chart")}>
                  <ChartColumn size={16} aria-hidden /><span className="sr-only sm:not-sr-only">กราฟ</span>
                </button>
                <button type="button" aria-pressed={doneView === "table"} onClick={() => setDoneView("table")}>
                  <Table2 size={16} aria-hidden /><span className="sr-only sm:not-sr-only">ตาราง</span>
                </button>
              </div>
            )} />
          {totalDone === 0 ? (
            <EmptyState emoji="📊" text="ยังไม่มีงานที่เสร็จในช่วงนี้" hint="งานที่ย้ายไปคอลัมน์ “เสร็จสิ้น” ใน Kanban จะนับที่นี่" />
          ) : doneView === "chart" ? (
            <ResponsiveContainer width="100%" height={220}>
              {/* แท่งรายวัน (ค่าเป็นจำนวนนับแยกวัน ส่วนใหญ่เป็น 0 — เส้น/พื้นที่จะดูเป็นยอดแหลมเกินจริง)
                  แท่งกว้างไม่เกิน 24px, ปลายโค้ง 4px ฐานเหลี่ยม, ช่องว่างระหว่างแท่ง 2px */}
              <BarChart data={days} margin={{ top: 8, right: 16, left: -16, bottom: 0 }} barCategoryGap={1} accessibilityLayer>
                <CartesianGrid vertical={false} stroke="var(--wt-border)" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "var(--wt-muted)" }} axisLine={{ stroke: "var(--wt-border)" }} tickLine={false} tickMargin={8} interval={tickInterval} />
                <YAxis tick={{ fontSize: 12, fill: "var(--wt-muted)" }} axisLine={false} tickLine={false} allowDecimals={false} width={40} />
                <ChartTooltip cursor={{ fill: "var(--wt-soft2)" }} content={<DoneTip />} />
                <Bar dataKey="done" name="งานที่เสร็จ" fill="var(--wt-chart-mark)" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="overflow-y-auto" style={{ maxHeight: 220, marginInline: "-0.625rem" }} role="region" aria-label="ตารางงานที่เสร็จรายวัน" tabIndex={0}>
              <table className="wt-table wt-table--sticky">
                <thead>
                  <tr>
                    <th scope="col">วันที่</th>
                    <th scope="col" className="wt-num">งานที่เสร็จ</th>
                  </tr>
                </thead>
                <tbody>
                  {doneDays.map(d => (
                    <tr key={d.date}>
                      <td>{fmtDayTH(d.date)}</td>
                      <td className="wt-num" style={{ fontWeight: 800 }}>{d.done}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* สถานะงาน Kanban (ทั้งหมด ไม่ขึ้นกับช่วงวันที่) */}
        <section aria-labelledby="rep-status" className="wt-card lg:col-span-2">
          <SectionHead id="rep-status" icon={Kanban} title="สถานะงาน Kanban"
            subtitle={`งานทั้งหมด ${activeTasks.length} รายการ${cancelledTaskCount > 0 ? ` · ไม่นับที่ยกเลิก ${cancelledTaskCount}` : ""}`} />
          {activeTasks.length === 0 ? (
            <EmptyState emoji="🗂️" text="ยังไม่มีงาน" />
          ) : (
            <ul className="space-y-4">
              {STATUS_ROWS.map(s => {
                const count = activeTasks.filter(t => t.status === s.key).length;
                const Icon = s.icon;
                return (
                  <li key={s.key}>
                    <div className="flex items-center justify-between gap-2 mb-1.5" style={{ fontSize: "var(--wt-text-sm)" }}>
                      <span className="flex items-center gap-2" style={{ fontWeight: 700, color: "var(--wt-text)" }}>
                        <Icon size={16} aria-hidden style={{ color: `var(--wt-${s.tone}-ink)` }} /> {s.label}
                      </span>
                      <span className="tabular-nums" style={{ fontWeight: 800, color: "var(--wt-text)", whiteSpace: "nowrap" }}>{count} งาน</span>
                    </div>
                    <div aria-hidden className="h-2 rounded-full overflow-hidden" style={{ background: "var(--wt-soft2)" }}>
                      <div className="h-full w-full rounded-full"
                        style={{ transform: `scaleX(${count / activeTasks.length})`, transformOrigin: "left", background: `var(--wt-${s.tone})`, transition: "transform var(--wt-dur-slow) var(--wt-ease)" }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ชั่วโมงแยกตาม หมวดหมู่ / โปรเจกต์ / งาน — แท่งเรียงลำดับสีเดียว, สีของหมวด/โปรเจกต์อยู่ที่จุดหน้าชื่อ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        <section aria-labelledby="rep-cat" className="wt-card">
          <SectionHead id="rep-cat" icon={Tags} title="สัดส่วนหมวดหมู่" subtitle="ชั่วโมงต่อหมวดหมู่" />
          {categoryData.length === 0 ? (
            <EmptyState emoji="🏷️" text="ยังไม่มีข้อมูล" hint="บันทึกงานรายวันในช่วงนี้เพื่อดูสัดส่วน" />
          ) : (
            <RankList items={categoryData.map(c => ({
              key: c.name, label: c.name, value: c.value,
              meta: `· ${totalHours > 0 ? Math.round((c.value / totalHours) * 100) : 0}%`,
              marker: <span className="wt-dot" style={{ background: catByName(c.name)?.color ?? "var(--wt-muted)" }} />,
            }))} />
          )}
        </section>

        <section aria-labelledby="rep-proj" className="wt-card">
          <SectionHead id="rep-proj" icon={FolderKanban} title="สรุปตามโปรเจกต์" subtitle="ชั่วโมงในช่วงนี้ · งานเสร็จ/งานทั้งหมด" />
          {projectStats.length === 0 ? (
            <EmptyState emoji="📁" text="ยังไม่มีข้อมูลตามโปรเจกต์" hint="เลือกโปรเจกต์ตอนเพิ่มงาน/บันทึกรายวันเพื่อให้ขึ้นที่นี่" />
          ) : (
            <RankList items={projectStats.map((r, i) => ({
              key: r.name + i, label: r.name, value: r.hours,
              meta: `· เสร็จ ${r.done}/${r.tasks}`,
              marker: <span className="wt-dot" style={{ background: r.color }} />,
            }))} />
          )}
        </section>

        <section aria-labelledby="rep-task" className="wt-card lg:col-span-2 xl:col-span-1">
          <SectionHead id="rep-task" icon={Link2} title="เวลาที่ใช้ต่องาน" subtitle="ชั่วโมงรวมที่ลงให้งานใน Kanban" />
          {taskTimeData.length === 0 ? (
            <EmptyState emoji="🔗" text="ยังไม่มีบันทึกที่ผูกกับงาน" hint="ผูกงานได้ตอนเพิ่มบันทึกรายวัน (ช่อง “งานที่เกี่ยวข้อง”)" />
          ) : (
            <RankList items={taskTimeData.map(t => {
              const st = t.task ? (t.task.cancelledAt ? CANCELLED_UI : TASK_STATUS_UI[t.task.status]) : undefined;
              const StIcon = st?.icon;
              return {
                key: t.id, label: t.title, value: t.value, muted: !t.task,
                marker: st && StIcon ? <><StIcon size={14} aria-hidden style={{ color: st.ink, flexShrink: 0 }} /><span className="sr-only">{st.label}</span></> : undefined,
              };
            })} />
          )}
        </section>
      </div>

      {/* Recent log table (รวมรายการที่ยกเลิก พร้อมป้ายสถานะ) */}
      <section aria-labelledby="rep-recent" className="wt-card">
        <SectionHead id="rep-recent" icon={History} title="รายการงานล่าสุด" subtitle="10 รายการล่าสุดในช่วงที่เลือก" />
        {rangeLogs.length === 0 ? (
          <EmptyState emoji="📝" text="ยังไม่มีรายการ" />
        ) : (
          <div className="overflow-x-auto" style={{ marginInline: "-0.625rem" }} role="region" aria-labelledby="rep-recent" tabIndex={0}>
            <table className="wt-table" style={{ minWidth: 560 }}>
              <thead>
                <tr>
                  <th scope="col">วันที่</th>
                  <th scope="col">ชื่องาน</th>
                  <th scope="col">หมวดหมู่</th>
                  <th scope="col" className="wt-num">ชม.</th>
                  <th scope="col">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {recent.map(e => {
                  const cat = catByName(e.category);
                  return (
                    <tr key={e.id}>
                      <td style={{ color: "var(--wt-muted)", whiteSpace: "nowrap" }}>{fmtDateTH(e.date)}</td>
                      <td style={{ fontWeight: 700, color: e.cancelledAt ? "var(--wt-muted)" : "var(--wt-text)" }}>{e.title}</td>
                      <td>
                        <span className="wt-tag" style={{ whiteSpace: "nowrap" }}>{cat?.emoji && <span aria-hidden>{cat.emoji}</span>}{e.category}</span>
                      </td>
                      <td className="wt-num" style={{ fontWeight: 800 }}>{fmtHours(e.hours)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {e.cancelledAt ? (
                          <Tooltip label={e.cancelReason ? `เหตุผล: ${e.cancelReason}` : "ไม่ได้ระบุเหตุผล"}>
                            <span className="wt-badge wt-badge--danger" style={{ cursor: "default" }} tabIndex={0}><Ban size={12} aria-hidden /> ยกเลิก</span>
                          </Tooltip>
                        ) : e.done ? (
                          <span className="wt-badge wt-badge--done"><CircleCheck size={12} aria-hidden /> เสร็จ</span>
                        ) : (
                          <span className="wt-badge wt-badge--pending"><Hourglass size={12} aria-hidden /> รอ</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
