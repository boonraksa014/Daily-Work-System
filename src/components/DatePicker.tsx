"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { useEscapeLayer } from "@/lib/useEscapeLayer";

function pad(n: number) { return String(n).padStart(2, "0"); }
function toKey(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseKey(s: string) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
/** เลื่อนเดือน โดยวันที่ไม่ล้นเดือน (31 ม.ค. + 1 เดือน → 28/29 ก.พ.) */
function addMonths(d: Date, n: number) {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

interface DatePickerProps {
  value: string;                 // YYYY-MM-DD ("" = ยังไม่เลือก)
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  tone?: "light" | "default";    // light = บนพื้น gradient (ตัวอักษรขาว)
  placeholder?: string;
  clearable?: boolean;
  ariaLabel?: string;
  /** ใช้ในฟอร์ม: ปุ่มเต็มความกว้างเท่าช่องอื่น (ตัวกรองวันที่ในหน้าต่างๆ ไม่ต้องใส่) */
  block?: boolean;
}

const CAL_WIDTH = 268;

// กล่องปฏิทิน: mount ตอนเปิดเท่านั้น → useDialogFocus จำปุ่มที่เปิดได้ถูกตัว
// (Tab วนในปฏิทิน, เปิดแล้วโฟกัสวันที่เลือก/วันนี้, ปิดแล้วโฟกัสกลับปุ่มวันที่)
function CalendarDialog({ style, children }: { style: CSSProperties; children: ReactNode }) {
  const ref = useDialogFocus<HTMLDivElement>();
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="ปฏิทิน" className="wt-popover fixed p-3" style={style}>
      {children}
    </div>
  );
}

export function DatePicker({ value, onChange, min, max, tone = "default", placeholder = "เลือกวันที่", clearable, ariaLabel, block }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  // วันที่ที่ Tab จะเข้ามาหยุดในตาราง (roving tabindex: ตารางวันเป็น Tab stop เดียว แล้วใช้ลูกศรเลื่อน)
  const [cursor, setCursor] = useState("");
  const daysRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null); // ลูกศรข้ามเดือน → โฟกัสวันนั้นหลังเปลี่ยนเดือนแล้ว
  const [pos, setPos] = useState<{ x: number; top: number | null; bottom: number | null } | null>(null);
  const today = new Date();
  const [view, setView] = useState(() => { const d = value ? parseKey(value) : today; return { y: d.getFullYear(), m: d.getMonth() }; });

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);
  // Esc ปิดแค่ปฏิทิน (ไม่ปิดฟอร์มที่อยู่ข้างหลัง)
  useEscapeLayer(open, () => setOpen(false));
  useEffect(() => {
    const k = pendingFocus.current;
    if (!k) return;
    pendingFocus.current = null;
    daysRef.current?.querySelector<HTMLElement>(`[data-day="${k}"]`)?.focus();
  });

  function openAt(e: React.MouseEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left, window.innerWidth - CAL_WIDTH - 8));
    // เปิดขึ้นบนถ้าด้านล่างไม่พอและด้านบนมีที่ว่างมากกว่า
    const EST = 340;
    const up = r.bottom + EST + 8 > window.innerHeight && r.top > EST;
    if (up) setPos({ x, top: null, bottom: window.innerHeight - r.top + 6 });
    else setPos({ x, top: r.bottom + 6, bottom: null });
    if (value) { const d = parseKey(value); setView({ y: d.getFullYear(), m: d.getMonth() }); }
    setCursor(value || toKey(new Date()));
    setOpen(true);
  }

  function pick(day: number) {
    onChange(toKey(new Date(view.y, view.m, day)));
    setOpen(false);
  }

  const triggerLabel = value
    ? parseKey(value).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })
    : placeholder;
  const triggerAria = value ? `${ariaLabel ?? "เลือกวันที่"}: ${triggerLabel}` : (ariaLabel ?? "เลือกวันที่");

  // calendar grid
  const first = new Date(view.y, view.m, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const monthLabel = first.toLocaleDateString("th-TH", { month: "long", year: "numeric" });
  const todayKey = toKey(today);
  const disabled = (key: string) => (min !== undefined && key < min) || (max !== undefined && key > max);
  // วันที่ที่เป็น Tab stop ของตาราง (และได้โฟกัสตอนเปิด): วันที่ลูกศรเลื่อนมา → วันที่เลือกไว้ → วันนี้ → วันแรกที่เลือกได้ (ในเดือนที่แสดง)
  const viewPrefix = `${view.y}-${pad(view.m + 1)}-`;
  const usable = (k: string) => k.startsWith(viewPrefix) && !disabled(k);
  const firstUsable = Array.from({ length: daysInMonth }, (_, i) => `${viewPrefix}${pad(i + 1)}`).find(k => !disabled(k));
  const tabKey = [cursor, value, todayKey].find(usable) ?? firstUsable;

  // ลูกศร ←→ ±1 วัน, ↑↓ ±1 สัปดาห์, Home/End ต้น/ท้ายสัปดาห์, PageUp/PageDown ±1 เดือน (+Shift = ±1 ปี)
  function onDaysKey(e: React.KeyboardEvent<HTMLDivElement>) {
    const from = (e.target as HTMLElement).dataset.day;
    if (!from) return;
    const d = parseKey(from);
    let t: Date;
    switch (e.key) {
      case "ArrowLeft": t = addDays(d, -1); break;
      case "ArrowRight": t = addDays(d, 1); break;
      case "ArrowUp": t = addDays(d, -7); break;
      case "ArrowDown": t = addDays(d, 7); break;
      case "Home": t = addDays(d, -d.getDay()); break;
      case "End": t = addDays(d, 6 - d.getDay()); break;
      case "PageUp": t = addMonths(d, e.shiftKey ? -12 : -1); break;
      case "PageDown": t = addMonths(d, e.shiftKey ? 12 : 1); break;
      default: return;
    }
    e.preventDefault();
    const k = toKey(t);
    if (k === from || disabled(k)) return;
    if (t.getFullYear() === view.y && t.getMonth() === view.m) {
      daysRef.current?.querySelector<HTMLElement>(`[data-day="${k}"]`)?.focus();
    } else {
      pendingFocus.current = k;
      setCursor(k);
      setView({ y: t.getFullYear(), m: t.getMonth() });
    }
  }

  return (
    <>
      {tone === "light" ? (
        <button type="button" onClick={openAt} aria-label={triggerAria} aria-haspopup="dialog" aria-expanded={open}
          className="inline-flex items-center gap-1.5 transition-colors bg-white/20 hover:bg-white/30"
          style={{ minHeight: 32, padding: "0 0.75rem", borderRadius: "var(--wt-r-md)", color: "#fff", border: "1px solid rgba(255,255,255,0.3)", fontSize: "var(--wt-text-sm)", fontWeight: 600 }}>
          <Calendar size={14} aria-hidden /> {triggerLabel}
        </button>
      ) : (
        <button type="button" onClick={openAt} aria-label={triggerAria} aria-haspopup="dialog" aria-expanded={open}
          className="wt-input"
          style={{ width: block ? "100%" : "auto", color: value ? "var(--wt-text)" : "var(--wt-muted)", fontWeight: value ? 600 : 400 }}>
          <Calendar size={16} aria-hidden style={{ color: "var(--wt-muted)", flexShrink: 0 }} /> {triggerLabel}
        </button>
      )}

      {open && pos && (
        <>
          <div className="fixed inset-0" style={{ zIndex: 90 }} onClick={() => setOpen(false)} />
          <CalendarDialog
            style={{ top: pos.top ?? undefined, bottom: pos.bottom ?? undefined, left: pos.x, width: CAL_WIDTH, zIndex: 91, transformOrigin: pos.bottom !== null ? "bottom" : "top" }}>
            {/* Month nav */}
            <div className="flex items-center justify-between mb-2">
              <button type="button" onClick={() => setView(v => v.m === 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m: v.m - 1 })}
                aria-label="เดือนก่อนหน้า" className="wt-icon-btn wt-icon-btn--sm">
                <ChevronLeft size={16} aria-hidden />
              </button>
              <span aria-live="polite" style={{ fontSize: "var(--wt-text-base)", fontWeight: 800, color: "var(--wt-text)" }}>{monthLabel}</span>
              <button type="button" onClick={() => setView(v => v.m === 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m: v.m + 1 })}
                aria-label="เดือนถัดไป" className="wt-icon-btn wt-icon-btn--sm">
                <ChevronRight size={16} aria-hidden />
              </button>
            </div>

            {/* Weekday header */}
            <div className="grid grid-cols-7 gap-0.5 mb-1" aria-hidden>
              {WEEKDAYS.map((w, i) => (
                <div key={i} className="text-center" style={{ fontSize: "var(--wt-text-xs)", fontWeight: 700, color: "var(--wt-muted)", padding: "2px 0" }}>{w}</div>
              ))}
            </div>

            {/* Days */}
            <div ref={daysRef} onKeyDown={onDaysKey} className="grid grid-cols-7 gap-0.5">
              {Array.from({ length: startOffset }, (_, i) => <div key={`b${i}`} />)}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const key = toKey(new Date(view.y, view.m, day));
                return (
                  <button key={day} type="button" disabled={disabled(key)} onClick={() => pick(day)}
                    data-day={key} data-autofocus={key === tabKey ? "" : undefined} tabIndex={key === tabKey ? 0 : -1}
                    onFocus={() => setCursor(key)}
                    aria-label={new Date(view.y, view.m, day).toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                    className="wt-cal-day" aria-pressed={key === value} aria-current={key === todayKey ? "date" : undefined}>
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-2 pt-2" style={{ borderTop: "1px solid var(--wt-border)" }}>
              <button type="button" onClick={() => { onChange(todayKey); setOpen(false); }}
                className="wt-btn wt-btn--sm wt-btn--ghost" style={{ color: "var(--wt-brand-ink)", paddingInline: "0.5rem" }}>วันนี้</button>
              {clearable && value && (
                <button type="button" onClick={() => { onChange(""); setOpen(false); }}
                  className="wt-btn wt-btn--sm wt-btn--ghost" style={{ color: "var(--wt-muted)", paddingInline: "0.5rem", gap: "0.25rem" }}>
                  <X size={14} aria-hidden /> ล้าง
                </button>
              )}
            </div>
          </CalendarDialog>
        </>
      )}
    </>
  );
}
