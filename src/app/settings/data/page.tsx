"use client";

import { useRef, useState, type ReactNode } from "react";
import { Database, Download, RotateCcw, Sparkles, Upload, type LucideIcon } from "lucide-react";
import { useData, type BackupData } from "@/lib/store";
import { useConfirm } from "@/components/ConfirmDialog";
import { Notice, SettingsCard } from "@/components/SettingsUI";
import { todayStr } from "@/lib/date";

/** แถวการกระทำ: ไอคอน + ชื่อ/คำอธิบาย + ปุ่มด้านขวา (danger = กรอบแดง สำหรับรีเซ็ต) */
function ActionRow({ icon: Icon, title, hint, danger, children }: { icon: LucideIcon; title: string; hint: string; danger?: boolean; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 p-3"
      style={{ background: danger ? "var(--wt-card)" : "var(--wt-soft)", borderRadius: "var(--wt-r-md)", border: `1px solid ${danger ? "var(--wt-danger-line)" : "transparent"}` }}>
      <span className={danger ? "wt-icon-tile wt-icon-tile--danger" : "wt-icon-tile"}><Icon size={18} aria-hidden /></span>
      <div className="flex-1 min-w-0" style={{ flexBasis: 160 }}>
        <p style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>{title}</p>
        <p style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>{hint}</p>
      </div>
      <div className="ml-auto shrink-0">{children}</div>
    </li>
  );
}

export default function DataSettingsPage() {
  const { tasks, logEntries, categories, tags, projects, exportData, importData, resetData, addSampleData } = useData();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function handleExport() {
    const data = exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taskflow-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg({ kind: "ok", text: "ส่งออกข้อมูลเรียบร้อย" });
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<BackupData>;
      if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.logEntries)) {
        throw new Error("รูปแบบไฟล์ไม่ถูกต้อง");
      }
      if (!(await confirm({ title: "นำเข้าข้อมูล?", message: "ข้อมูลปัจจุบันทั้งหมดจะถูกเขียนทับด้วยไฟล์นี้", confirmLabel: "นำเข้า", danger: true }))) return;
      importData({
        tasks: parsed.tasks,
        logEntries: parsed.logEntries,
        categories: parsed.categories ?? categories,
        tags: parsed.tags ?? tags,
        projects: parsed.projects ?? projects,
        settings: parsed.settings ?? exportData().settings,
      });
      setMsg({ kind: "ok", text: "นำเข้าข้อมูลเรียบร้อย" });
    } catch (err) {
      setMsg({ kind: "err", text: `นำเข้าไม่สำเร็จ: ${err instanceof Error ? err.message : "ไฟล์เสียหาย"}` });
    }
  }

  async function handleReset() {
    if (!(await confirm({ title: "รีเซ็ตข้อมูลทั้งหมด?", message: "ลบงาน บันทึก และหมวดหมู่ทั้งหมด แล้วคืนค่าตัวอย่างเริ่มต้น", confirmLabel: "รีเซ็ต", danger: true }))) return;
    resetData();
    setMsg({ kind: "ok", text: "รีเซ็ตข้อมูลเป็นค่าเริ่มต้นแล้ว" });
  }

  async function handleSample() {
    if (!(await confirm({ title: "เติมข้อมูลตัวอย่าง?", message: "เพิ่มงานหลายสถานะ + บันทึกย้อนหลัง ~10 วัน เข้าไปในข้อมูลปัจจุบัน (เอาออกได้ด้วยปุ่มรีเซ็ต)", confirmLabel: "เติมข้อมูล" }))) return;
    addSampleData();
    setMsg({ kind: "ok", text: "เติมข้อมูลตัวอย่างแล้ว — ลองเปิดหน้ารายงาน / Kanban / บันทึกรายวันดูได้เลย" });
  }

  return (
    <SettingsCard id="set-data" icon={Database} title="ข้อมูล"
      subtitle={`ข้อมูลซิงก์กับเซิร์ฟเวอร์ของบัญชีคุณ (${tasks.length} งาน · ${logEntries.length} บันทึก · ${categories.length} หมวดหมู่) — ส่งออกไฟล์ไว้สำรองเพิ่มได้`}>
      {msg && <div className="mb-4"><Notice kind={msg.kind}>{msg.text}</Notice></div>}

      <ul className="space-y-2">
        <ActionRow icon={Download} title="ส่งออกข้อมูล" hint="ดาวน์โหลดทั้งหมดเป็นไฟล์ JSON">
          <button type="button" onClick={handleExport} className="wt-btn wt-btn--secondary">ส่งออก</button>
        </ActionRow>

        <ActionRow icon={Upload} title="นำเข้าข้อมูล" hint="เขียนทับด้วยไฟล์สำรอง (.json)">
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFile} className="hidden" tabIndex={-1} aria-hidden />
          <button type="button" onClick={() => fileRef.current?.click()} className="wt-btn wt-btn--secondary">เลือกไฟล์</button>
        </ActionRow>

        {/* Sample data (for testing) */}
        <ActionRow icon={Sparkles} title="เติมข้อมูลตัวอย่าง" hint="สร้างงาน + บันทึกย้อนหลังไว้ทดสอบหน้าต่างๆ">
          <button type="button" onClick={handleSample} className="wt-btn wt-btn--secondary">เติมข้อมูล</button>
        </ActionRow>

        <ActionRow icon={RotateCcw} title="รีเซ็ตข้อมูล" hint="ลบทั้งหมดและคืนค่าตัวอย่างเริ่มต้น" danger>
          <button type="button" onClick={handleReset} className="wt-btn wt-btn--outline"
            style={{ color: "var(--wt-danger-ink)", boxShadow: "inset 0 0 0 1px var(--wt-danger-line)" }}>
            รีเซ็ต
          </button>
        </ActionRow>
      </ul>
    </SettingsCard>
  );
}
