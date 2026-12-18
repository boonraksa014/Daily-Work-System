"use client";

import { Minus, Plus } from "lucide-react";

/** ตัวปรับชั่วโมงแบบ pill (− ค่า ชม. +) ขั้นละ 0.5 ชม. ช่วง 0.5–12 — ใช้ใน Kanban และบันทึกรายวัน */
export function HoursStepper({ value, onChange, label = "จำนวนชั่วโมง" }: { value: number; onChange: (next: number) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-0.5 p-1 shrink-0"
      style={{ background: "var(--wt-card)", border: "1px solid var(--wt-border)", borderRadius: "var(--wt-r-md)" }}>
      <button type="button" aria-label="ลดชั่วโมง" disabled={value <= 0.5} onClick={() => onChange(Math.max(0.5, value - 0.5))}
        className="wt-icon-btn wt-icon-btn--sm" style={{ color: "var(--wt-brand-ink)" }}>
        <Minus size={16} aria-hidden />
      </button>
      <span className="flex items-baseline justify-center gap-1" style={{ minWidth: 58 }} aria-live="polite">
        <span style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)" }}>{value}</span>
        <span style={{ fontSize: "var(--wt-text-xs)", fontWeight: 700, color: "var(--wt-muted)" }}>ชม.</span>
      </span>
      <button type="button" aria-label="เพิ่มชั่วโมง" disabled={value >= 12} onClick={() => onChange(Math.min(12, value + 0.5))}
        className="wt-icon-btn wt-icon-btn--sm" style={{ color: "var(--wt-brand-ink)" }}>
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}
