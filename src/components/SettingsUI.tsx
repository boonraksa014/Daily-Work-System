// ชิ้นส่วนที่หน้าตั้งค่าทั้ง 7 หน้าใช้ร่วมกัน — สไตล์ตาม design-system/taskflow/MASTER.md

import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { SectionHead } from "./Section";

/** การ์ดหลักของหน้าตั้งค่า (กว้างสุด 720) — หัวเป็น h2 พร้อมไอคอนเดียวกับเมนูย่อย */
export function SettingsCard({ id, icon, title, subtitle, action, children }: {
  id: string; icon: LucideIcon; title: string; subtitle?: ReactNode; action?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="mx-auto" style={{ maxWidth: 720 }}>
      <section aria-labelledby={id} className="wt-card">
        <SectionHead id={id} icon={icon} title={title} subtitle={subtitle} action={action} />
        {children}
      </section>
    </div>
  );
}

/** แถวตั้งค่า คั่นด้วยเส้นบาง: ชื่อ + คำอธิบาย + ตัวควบคุม.
 *  ใส่ htmlFor เมื่อตัวควบคุมเป็นช่องกรอกช่องเดียว; ไม่ใส่ = เป็นกลุ่มปุ่ม (role="group" ผูกกับชื่อ) */
export function SettingRow({ id, label, hint, htmlFor, children }: {
  id: string; label: string; hint?: string; htmlFor?: string; children: ReactNode;
}) {
  const labelStyle: CSSProperties = { fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" };
  return (
    <div className="py-4" style={{ borderTop: "1px solid var(--wt-border)" }}>
      {htmlFor
        ? <label htmlFor={htmlFor} id={`${id}-label`} style={labelStyle}>{label}</label>
        : <p id={`${id}-label`} style={labelStyle}>{label}</p>}
      {hint && <p id={`${id}-hint`} style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", marginTop: 2 }}>{hint}</p>}
      {htmlFor
        ? <div className="mt-3">{children}</div>
        : <div className="mt-3" role="group" aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined}>{children}</div>}
    </div>
  );
}

/** แถวรายการ (หมวดหมู่ / โปรเจกต์ / แท็ก / ผู้ใช้): พื้น soft มุม 12 · ปุ่มด้านขวามองเห็นตลอด (ไม่ซ่อนรอ hover — มือถือไม่มี hover)
 *  dim = ปิดใช้งาน → ส่วนข้อมูลเป็นขาวดำ (สีจุด/emoji หายไป) แต่ตัวหนังสือยังเข้มพอ (ไม่ใช้ opacity เพราะทำให้ contrast ต่ำกว่า 4.5:1)
 *        ปุ่มด้านขวายังเป็นสีปกติให้กดเปิดกลับได้
 *  infoMin = ความกว้างขั้นต่ำของส่วนข้อมูลก่อนปุ่มจะตกบรรทัด (แถวที่มีปุ่มเยอะ เช่น ผู้ใช้ ให้ใส่มากขึ้น) */
export function ListRow({ dim, actions, children, style, infoMin = 120 }: { dim?: boolean; actions?: ReactNode; children: ReactNode; style?: CSSProperties; infoMin?: number }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3" style={{ background: "var(--wt-soft)", borderRadius: "var(--wt-r-md)", ...style }}>
      <div className="flex items-center gap-3 min-w-0 flex-1" style={{ flexBasis: infoMin, filter: dim ? "grayscale(1)" : undefined }}>{children}</div>
      {actions && <div className="flex items-center gap-1 ml-auto shrink-0">{actions}</div>}
    </li>
  );
}

/** สวิตช์เปิด/ปิด (role="switch") */
export function Switch({ checked, onChange, label, disabled, title }: {
  checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean; title?: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} title={title}
      disabled={disabled} onClick={() => onChange(!checked)} className="wt-switch mx-1" />
  );
}

/** ป้าย "ปิดใช้งาน" ข้างชื่อ — สีกลาง (ไม่ใช่ข้อผิดพลาด) */
export function InactiveTag() {
  return <span className="wt-tag wt-tag--muted shrink-0">ปิดใช้งาน</span>;
}

/** แถบข้อความผลลัพธ์: สำเร็จ = done, ผิดพลาด = danger (+ ไอคอน, ผู้อ่านหน้าจอได้ยิน) */
export function Notice({ kind, children }: { kind: "ok" | "err"; children: ReactNode }) {
  const ok = kind === "ok";
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <div role={ok ? "status" : "alert"} className="flex items-start gap-2 px-4 py-3"
      style={{ borderRadius: "var(--wt-r-md)", fontSize: "var(--wt-text-sm)", fontWeight: 700,
        background: ok ? "var(--wt-done-soft)" : "var(--wt-danger-soft)", color: ok ? "var(--wt-done-ink)" : "var(--wt-danger-ink)",
        border: `1px solid ${ok ? "var(--wt-done-line)" : "var(--wt-danger-line)"}` }}>
      <Icon size={16} aria-hidden className="shrink-0" style={{ marginTop: 2 }} />
      <span>{children}</span>
    </div>
  );
}

/** กรอบฟอร์มเพิ่ม/แก้ไขในหน้า (ขอบม่วงบอกว่ากำลังแก้ไขแถวนี้) */
export const FORM_BOX: CSSProperties = {
  background: "var(--wt-soft)", border: "1px solid var(--wt-brand)", borderRadius: "var(--wt-r-md)", padding: "1rem",
};
