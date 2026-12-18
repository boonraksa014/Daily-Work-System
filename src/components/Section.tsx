// หัวการ์ด section + สถานะว่าง ที่ใช้ร่วมกันหลายหน้า (ภาพรวม, รายงาน) — ดู design-system/taskflow/MASTER.md

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** หัว section: ไอคอนในกล่อง + h2 (+ คำอธิบายสั้น) + ปุ่มด้านขวา. ใส่ id แล้วให้ <section aria-labelledby={id}> */
export function SectionHead({ id, icon: Icon, title, subtitle, action }: {
  id: string; icon: LucideIcon; title: string; subtitle?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="wt-icon-tile"><Icon size={18} aria-hidden /></span>
        <div className="min-w-0">
          <h2 id={id} style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.4 }}>{title}</h2>
          {subtitle && <p style={{ fontSize: "var(--wt-text-xs)", fontWeight: 600, color: "var(--wt-muted)", lineHeight: 1.5 }}>{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/** สถานะว่างในการ์ด: emoji ได้ (เป็นภาพประกอบ ไม่ใช่ไอคอนปุ่ม) + ข้อความ + คำแนะนำ/ปุ่ม */
export function EmptyState({ emoji, text, hint, children }: { emoji: string; text: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="text-center py-8">
      <span aria-hidden style={{ fontSize: "2rem" }}>{emoji}</span>
      <p style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)", marginTop: 8 }}>{text}</p>
      {hint && <p style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", marginTop: 4 }}>{hint}</p>}
      {children}
    </div>
  );
}
