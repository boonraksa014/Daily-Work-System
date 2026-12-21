"use client";

import { Check, LogOut, Palette, User } from "lucide-react";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { SettingRow, SettingsCard } from "@/components/SettingsUI";
import { readableOn } from "@/lib/color";

// สีให้เลือกเป็น "ข้อมูลของผู้ใช้" (เก็บเป็น hex ใน settings) ไม่ใช่ token ของธีม
// ทุกสีผ่าน contrast ≥ 4.5:1 กับตัวอักษรขาว (สีที่ผู้ใช้กำหนดเองใช้ readableOn() เลือกสีตัวอักษรให้)
const SWATCHES = ["#7c3aed", "#db2777", "#0369a1", "#047857", "#b45309", "#a21caf", "#0e7490", "#475569"];

export default function ProfileSettingsPage() {
  const { settings, updateSettings } = useData();
  const { user, signOut } = useAuth();
  const initial = (settings.displayName.trim()[0] ?? "?").toUpperCase();

  return (
    <SettingsCard id="set-profile" icon={User} title="โปรไฟล์" subtitle="ข้อมูลตัวตนที่แสดงในแอป">
      {/* Preview */}
      <div className="flex items-center gap-4 p-4 mb-2" style={{ background: "var(--wt-soft)", borderRadius: "var(--wt-r-md)" }}>
        <div aria-hidden className="flex items-center justify-center shrink-0"
          style={{ width: 56, height: 56, borderRadius: "var(--wt-r-full)", background: settings.avatarColor, boxShadow: "var(--wt-shadow-card)" }}>
          <span style={{ fontSize: "var(--wt-text-xl)", fontWeight: 800, color: readableOn(settings.avatarColor) }}>{initial}</span>
        </div>
        <div className="min-w-0">
          <p className="truncate" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)" }}>{settings.displayName || "—"}</p>
          <p className="truncate" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>{settings.role || "ยังไม่ได้ระบุตำแหน่ง"}</p>
        </div>
      </div>

      <SettingRow id="pf-name" label="ชื่อที่แสดง" hint="ตัวอักษรแรกใช้เป็นไอคอนโปรไฟล์" htmlFor="pf-name-input">
        <input id="pf-name-input" value={settings.displayName} onChange={e => updateSettings({ displayName: e.target.value })} placeholder="ชื่อของคุณ"
          aria-describedby="pf-name-hint" className="wt-input" style={{ maxWidth: 360 }} />
      </SettingRow>

      <SettingRow id="pf-role" label="ตำแหน่ง / บทบาท" hint="เช่น ฟรีแลนซ์ นักพัฒนา" htmlFor="pf-role-input">
        <input id="pf-role-input" value={settings.role} onChange={e => updateSettings({ role: e.target.value })} placeholder="ตำแหน่งของคุณ"
          aria-describedby="pf-role-hint" className="wt-input" style={{ maxWidth: 360 }} />
      </SettingRow>

      <SettingRow id="pf-color" label="สีไอคอนโปรไฟล์">
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map(c => {
            const active = settings.avatarColor.toLowerCase() === c;
            return (
              <button key={c} type="button" onClick={() => updateSettings({ avatarColor: c })} aria-label={`สี ${c}`} aria-pressed={active}
                className="inline-flex items-center justify-center"
                style={{ width: 36, height: 36, borderRadius: "var(--wt-r-full)", background: c,
                  boxShadow: active ? "0 0 0 2px var(--wt-card), 0 0 0 4px var(--wt-text)" : "inset 0 0 0 1px rgba(0,0,0,0.12)",
                  transition: "box-shadow var(--wt-dur-fast) var(--wt-ease)" }}>
                {active && <Check size={16} aria-hidden style={{ color: "#fff" }} />}
              </button>
            );
          })}
          <label className="wt-btn wt-btn--outline wt-btn--sm cursor-pointer" style={{ gap: "0.5rem", paddingLeft: "0.375rem" }}>
            <input type="color" value={settings.avatarColor} onChange={e => updateSettings({ avatarColor: e.target.value })} aria-label="สีกำหนดเอง"
              className="wt-color" style={{ width: 24, height: 24, padding: 0, border: "none", borderRadius: "var(--wt-r-full)", background: "transparent" }} />
            <Palette size={14} aria-hidden style={{ color: "var(--wt-muted)" }} /> กำหนดเอง
          </label>
        </div>
      </SettingRow>

      <div className="flex flex-wrap items-center gap-3 pt-4" style={{ borderTop: "1px solid var(--wt-border)" }}>
        <div className="flex-1 min-w-0">
          <p style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>บัญชี</p>
          <p className="truncate" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>{user?.email ?? "—"}</p>
        </div>
        <button type="button" onClick={() => signOut()} className="wt-btn wt-btn--outline shrink-0" style={{ color: "var(--wt-danger-ink)" }}>
          <LogOut size={16} aria-hidden /> ออกจากระบบ
        </button>
      </div>
    </SettingsCard>
  );
}
