"use client";

// หน้าภาพรวม — สไตล์ตาม design-system/taskflow/MASTER.md
// hero ใช้สีไล่ของโลโก้ (จุดเดียวต่อหน้า), ที่เหลือใช้ token --wt-* และคลาส .wt-*

import {
  ChevronRight, CircleCheck, Clock, Hourglass, Kanban, ListTodo, Moon, NotebookPen, Plus, Sun, Sunrise, Target, Timer,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Task } from "@/components/KanbanBoard";
import type { LogEntry } from "@/components/DailyLog";
import type { View } from "@/types";
import { todayStr } from "@/lib/date";
import { fmtHours } from "@/lib/format";
import { EmptyState, SectionHead } from "@/components/Section";

function greeting(): { text: string; icon: LucideIcon } {
  const h = new Date().getHours();
  if (h < 12) return { text: "อรุณสวัสดิ์", icon: Sunrise };
  if (h < 17) return { text: "สวัสดีตอนบ่าย", icon: Sun };
  return { text: "สวัสดีตอนเย็น", icon: Moon };
}


type Tone = "brand" | "todo" | "prog" | "done" | "pending" | "danger";
const tileClass = (tone: Tone, sm = false) => `wt-icon-tile${sm ? " wt-icon-tile--sm" : ""}${tone === "brand" ? "" : ` wt-icon-tile--${tone}`}`;

const PRIORITY_LABEL: Record<Task["priority"], string> = { high: "สูง", medium: "กลาง", low: "ต่ำ" };

interface DashboardViewProps {
  tasks: Task[];
  logEntries: LogEntry[];
  onNavigate: (v: View) => void;
}

export function DashboardView({ tasks, logEntries, onNavigate }: DashboardViewProps) {
  const today = todayStr();
  // งาน/บันทึกที่ถูกยกเลิกไม่นับในภาพรวม (กรองแค่ตอนแสดงผล ข้อมูลจริงไม่ถูกแก้)
  // — ตรงกับ Kanban ที่ซ่อนงานยกเลิกไว้เป็นค่าเริ่มต้น
  const activeTasks = tasks.filter(t => !t.cancelledAt);
  const todayLogs = logEntries.filter(e => e.date === today && !e.cancelledAt);
  // งานที่ "สำเร็จ" วันนี้ — ใช้คิดชั่วโมงที่ทำเสร็จ
  const doneToday = todayLogs.filter(e => e.done);
  const todayHours = fmtHours(doneToday.reduce((s, e) => s + e.hours, 0));
  const todayDone = doneToday.length;
  const inProgress = activeTasks.filter(t => t.status === "inprogress").length;
  const doneTasks = activeTasks.filter(t => t.status === "done").length;
  const openTasks = activeTasks.filter(t => t.status !== "done");
  const greet = greeting();
  const GreetIcon = greet.icon;
  const progress = activeTasks.length > 0 ? doneTasks / activeTasks.length : 0;

  const QUICK_STATS: { icon: LucideIcon; tone: Tone; label: string; value: number; unit: string; nav: View }[] = [
    { icon: NotebookPen, tone: "brand", label: "งานวันนี้",      value: todayLogs.length, unit: "รายการ", nav: "log" },
    { icon: CircleCheck, tone: "done",  label: "เสร็จแล้ววันนี้", value: todayDone,        unit: "รายการ", nav: "log" },
    { icon: Timer,       tone: "brand", label: "ชั่วโมงงานที่เสร็จ", value: todayHours,       unit: "ชม.",   nav: "log" },
    { icon: Clock,       tone: "prog",  label: "กำลังดำเนินการ", value: inProgress,       unit: "งาน",   nav: "kanban" },
  ];

  const BOARD = [
    { label: "รอดำเนินการ",    count: activeTasks.filter(t => t.status === "todo").length, key: "todo", icon: ListTodo },
    { label: "กำลังดำเนินการ", count: inProgress,                                      key: "prog", icon: Clock },
    { label: "เสร็จสิ้น",      count: doneTasks,                                       key: "done", icon: CircleCheck },
  ] as const;

  return (
    <div className="space-y-5">
      {/* Hero — the one gradient surface on this page */}
      <section aria-labelledby="dash-greeting" className="relative overflow-hidden"
        style={{ background: "var(--wt-hero-shade), var(--wt-brand-gradient)", borderRadius: "var(--wt-r-xl)", boxShadow: "var(--wt-shadow-brand)" }}>
        <div aria-hidden className="absolute" style={{ width: 220, height: 220, borderRadius: "50%", background: "rgba(255,255,255,0.06)", top: -70, right: -50 }} />
        <div aria-hidden className="absolute" style={{ width: 120, height: 120, borderRadius: "50%", background: "rgba(255,255,255,0.04)", bottom: -40, left: 80 }} />
        <div className="relative px-6 py-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p style={{ fontSize: "var(--wt-text-sm)", color: "#fff", fontWeight: 600 }}>
                {new Date().toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </p>
              <h2 id="dash-greeting" style={{ fontSize: "var(--wt-text-xl)", fontWeight: 800, color: "#fff", marginTop: 4, lineHeight: 1.25 }}>
                {greet.text}!
              </h2>
              <p style={{ fontSize: "var(--wt-text-base)", color: "#fff", marginTop: 6, fontWeight: 600 }}>
                คุณมี <span className="px-1.5 py-0.5" style={{ background: "rgba(255,255,255,0.16)", borderRadius: "var(--wt-r-sm)", fontWeight: 800 }}>{inProgress} งาน</span> ที่กำลังดำเนินการอยู่
              </p>
            </div>
            <span aria-hidden className="hidden sm:flex items-center justify-center shrink-0"
              style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(255,255,255,0.16)", color: "#fff" }}>
              <GreetIcon size={30} strokeWidth={1.75} />
            </span>
          </div>

          {/* Overall progress */}
          <div className="mt-5 flex items-center gap-3">
            <div role="progressbar" aria-label="งานที่เสร็จแล้วจากทั้งหมด" aria-valuemin={0} aria-valuemax={activeTasks.length} aria-valuenow={doneTasks}
              className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.22)" }}>
              <div className="h-full w-full rounded-full" style={{ transform: `scaleX(${progress})`, transformOrigin: "left", background: "#fff", transition: "transform var(--wt-dur-slow) var(--wt-ease)" }} />
            </div>
            <span style={{ fontSize: "var(--wt-text-sm)", color: "#fff", fontWeight: 800, whiteSpace: "nowrap" }}>
              เสร็จ {doneTasks}/{activeTasks.length} งาน
            </span>
          </div>
        </div>
      </section>

      {/* Quick stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {QUICK_STATS.map(s => {
          const Icon = s.icon;
          return (
            <button key={s.label} type="button" onClick={() => onNavigate(s.nav)} className="wt-card wt-card--link">
              <div className="flex items-center justify-between">
                <span className={tileClass(s.tone)}><Icon size={18} aria-hidden /></span>
                <ChevronRight size={16} aria-hidden className="wt-card-arrow" />
              </div>
              <p className="mt-3" style={{ fontSize: "var(--wt-text-xl)", fontWeight: 800, lineHeight: 1.1, color: "var(--wt-text)" }}>
                {s.value} <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-muted)" }}>{s.unit}</span>
              </p>
              <p className="mt-1" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-muted)" }}>{s.label}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Open tasks */}
        <section aria-labelledby="dash-open" className="wt-card">
          <SectionHead id="dash-open" icon={Kanban} title="งานที่กำลังดำเนินการ"
            action={<SeeAll onClick={() => onNavigate("kanban")}>ดูทั้งหมด</SeeAll>} />
          {openTasks.length === 0 ? (
            activeTasks.length === 0 ? (
              <EmptyState emoji="🗂️" text="ยังไม่มีงาน">
                <button type="button" onClick={() => onNavigate("kanban")} className="wt-btn wt-btn--primary wt-btn--sm mt-3">
                  <Plus size={16} aria-hidden /> เพิ่มงานแรก
                </button>
              </EmptyState>
            ) : (
              <EmptyState emoji="🎉" text="เสร็จหมดแล้ว!" />
            )
          ) : (
            <ul className="space-y-2">
              {openTasks.slice(0, 5).map(task => {
                const st = task.status === "inprogress"
                  ? { tone: "prog" as Tone, icon: Clock, label: "กำลังดำเนินการ" }
                  : { tone: "todo" as Tone, icon: ListTodo, label: "รอดำเนินการ" };
                const Icon = st.icon;
                return (
                  <li key={task.id} className="flex items-center gap-3 py-2 px-2.5" style={{ background: "var(--wt-soft)", borderRadius: "var(--wt-r-md)" }}>
                    <span className={tileClass(st.tone, true)}><Icon size={15} aria-hidden /><span className="sr-only">{st.label}</span></span>
                    <p className="flex-1 truncate" style={{ fontSize: "var(--wt-text-base)", fontWeight: 600, color: "var(--wt-text)" }}>{task.title}</p>
                    <span className={`wt-badge wt-badge--pri-${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Today's log */}
        <section aria-labelledby="dash-log" className="wt-card">
          <SectionHead id="dash-log" icon={NotebookPen} title="บันทึกงานวันนี้"
            action={<SeeAll onClick={() => onNavigate("log")}>ดูทั้งหมด</SeeAll>} />
          {todayLogs.length === 0 ? (
            <EmptyState emoji="✍️" text="ยังไม่มีบันทึกวันนี้">
              <button type="button" onClick={() => onNavigate("log")} className="wt-btn wt-btn--primary wt-btn--sm mt-3">
                <Plus size={16} aria-hidden /> เริ่มบันทึก
              </button>
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {todayLogs.slice(0, 5).map(log => {
                const st = log.done
                  ? { tone: "done" as Tone, icon: CircleCheck, label: "เสร็จ" }
                  : { tone: "pending" as Tone, icon: Hourglass, label: "ค้าง" };
                const Icon = st.icon;
                const struck = log.done;
                return (
                  <li key={log.id} className="flex items-center gap-3 py-2 px-2.5" style={{ background: "var(--wt-soft)", borderRadius: "var(--wt-r-md)" }}>
                    <span className={tileClass(st.tone, true)}><Icon size={15} aria-hidden /><span className="sr-only">{st.label}</span></span>
                    <p className={`flex-1 truncate ${struck ? "line-through" : ""}`}
                      style={{ fontSize: "var(--wt-text-base)", fontWeight: 600, color: struck ? "var(--wt-muted)" : "var(--wt-text)" }}>
                      {log.title}
                    </p>
                    <span className="wt-badge" style={{ background: "var(--wt-brand-soft)", color: "var(--wt-brand-ink)" }}>{fmtHours(log.hours)} ชม.</span>
                  </li>
                );
              })}
            </ul>
          )}
          {todayHours > 0 && (
            <div className="mt-4 pt-3 flex items-center justify-between" style={{ borderTop: "1px solid var(--wt-border)" }}>
              <span style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", fontWeight: 600 }}>รวมที่ทำเสร็จวันนี้</span>
              <span className="inline-flex items-center gap-1.5" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-brand-ink)" }}>
                <Timer size={16} aria-hidden /> {todayHours} ชั่วโมง
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Board summary */}
      <section aria-labelledby="dash-board" className="wt-card">
        <SectionHead id="dash-board" icon={Target} title="ความคืบหน้างานทั้งหมด"
          action={<SeeAll onClick={() => onNavigate("kanban")}>ไป Kanban</SeeAll>} />
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {BOARD.map(s => {
            const Icon = s.icon;
            return (
              <div key={s.key} className="px-2 py-3 sm:p-4 text-center"
                style={{ background: `var(--wt-${s.key}-soft)`, border: `1px solid var(--wt-${s.key}-line)`, borderRadius: "var(--wt-r-lg)", color: `var(--wt-${s.key}-ink)` }}>
                <div className="flex items-center justify-center gap-1.5">
                  <Icon size={18} aria-hidden />
                  <span style={{ fontSize: "var(--wt-text-xl)", fontWeight: 800, lineHeight: 1.1 }}>{s.count}</span>
                </div>
                <p className="mt-1" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700 }}>{s.label}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function SeeAll({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="wt-btn wt-btn--sm wt-btn--ghost -mr-2" style={{ color: "var(--wt-brand-ink)", gap: "0.125rem" }}>
      {children} <ChevronRight size={16} aria-hidden />
    </button>
  );
}
