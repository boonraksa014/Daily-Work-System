"use client";

import { BarChart3, Kanban, LayoutDashboard, Monitor, Moon, NotebookPen, SlidersHorizontal, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useData } from "@/lib/store";
import { SettingRow, SettingsCard } from "@/components/SettingsUI";
import type { View } from "@/types";

// ไอคอนเดียวกับเมนูหลักใน AppShell
const VIEW_LABELS: { value: View; label: string; icon: LucideIcon }[] = [
  { value: "dashboard", label: "ภาพรวม", icon: LayoutDashboard },
  { value: "kanban", label: "Kanban", icon: Kanban },
  { value: "log", label: "บันทึกรายวัน", icon: NotebookPen },
  { value: "reports", label: "รายงาน", icon: BarChart3 },
];

const THEMES: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "สว่าง", icon: Sun },
  { value: "dark", label: "มืด", icon: Moon },
  { value: "system", label: "ตามระบบ", icon: Monitor },
];

export default function GeneralSettingsPage() {
  const { settings, updateSettings } = useData();
  const { theme, setTheme } = useTheme();

  return (
    <SettingsCard id="set-general" icon={SlidersHorizontal} title="ทั่วไป" subtitle="ปรับแต่งธีมและหน้าเริ่มต้น">
      <SettingRow id="gen-theme" label="ธีม" hint="โหมดสีของแอป">
        <div className="wt-segment">
          {THEMES.map(t => {
            const Icon = t.icon;
            return (
              <button key={t.value} type="button" onClick={() => setTheme(t.value)} aria-pressed={(theme ?? "light") === t.value}>
                <Icon size={16} aria-hidden /> {t.label}
              </button>
            );
          })}
        </div>
      </SettingRow>

      <SettingRow id="gen-view" label="หน้าเริ่มต้น" hint="หน้าที่จะเปิดเมื่อเข้าแอป">
        <div className="flex flex-wrap gap-2">
          {VIEW_LABELS.map(v => {
            const Icon = v.icon;
            return (
              <button key={v.value} type="button" onClick={() => updateSettings({ defaultView: v.value })} aria-pressed={settings.defaultView === v.value}
                className="wt-chip" style={{ minHeight: 40, paddingInline: "0.875rem" }}>
                <Icon size={16} aria-hidden /> {v.label}
              </button>
            );
          })}
        </div>
      </SettingRow>
    </SettingsCard>
  );
}
