"use client";

import { useId, useState } from "react";
import { Info, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useData } from "@/lib/store";
import { EmptyState } from "@/components/Section";
import { FORM_BOX, InactiveTag, ListRow, SettingsCard, Switch } from "@/components/SettingsUI";
import type { Category } from "@/types";

interface CategoryFormProps {
  initial?: Category;
  onSave: (data: Omit<Category, "id">) => void;
  onCancel: () => void;
}

function CategoryForm({ initial, onSave, onCancel }: CategoryFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? "🏷️");
  const [color, setColor] = useState(initial?.color ?? "#7c3aed");
  const uid = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), emoji: emoji.trim() || "🏷️", color, isActive: initial?.isActive ?? true });
  }

  return (
    <form onSubmit={submit} onKeyDown={e => { if (e.key === "Escape") onCancel(); }}
      aria-label={initial ? `แก้ไขหมวดหมู่ ${initial.name}` : "เพิ่มหมวดหมู่"} className="flex flex-wrap items-end gap-3" style={FORM_BOX}>
      <div>
        <label htmlFor={`${uid}-emoji`} className="wt-label">ไอคอน</label>
        <input id={`${uid}-emoji`} value={emoji} onChange={e => setEmoji(e.target.value)} maxLength={4}
          className="wt-input" style={{ width: 56, padding: 0, textAlign: "center", fontSize: "1.1rem" }} />
      </div>
      <div className="flex-1" style={{ minWidth: 160 }}>
        <label htmlFor={`${uid}-name`} className="wt-label">ชื่อหมวดหมู่ *</label>
        <input id={`${uid}-name`} value={name} onChange={e => setName(e.target.value)} autoFocus placeholder="เช่น พัฒนาระบบ" required className="wt-input" />
      </div>
      <div>
        <label htmlFor={`${uid}-color`} className="wt-label">สี</label>
        <input id={`${uid}-color`} type="color" value={color} onChange={e => setColor(e.target.value)} className="wt-color block" />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className="wt-btn wt-btn--outline">ยกเลิก</button>
        <button type="submit" disabled={!name.trim()} className="wt-btn wt-btn--primary">{initial ? "บันทึก" : "เพิ่ม"}</button>
      </div>
    </form>
  );
}

export default function CategoriesSettingsPage() {
  const { categories, addCategory, updateCategory, removeCategory, logEntries } = useData();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const usageOf = (name: string) => logEntries.filter(e => e.category === name).length;

  return (
    <SettingsCard id="set-categories" icon={Tag} title="หมวดหมู่" subtitle="จัดการหมวดหมู่ที่ใช้ตอนบันทึกงานรายวัน"
      action={!adding && (
        <button type="button" onClick={() => { setAdding(true); setEditingId(null); }} className="wt-btn wt-btn--primary shrink-0">
          <Plus size={16} aria-hidden /> เพิ่มหมวดหมู่
        </button>
      )}>
      <div className="space-y-2">
        {adding && (
          <CategoryForm
            onSave={data => { addCategory(data); setAdding(false); }}
            onCancel={() => setAdding(false)} />
        )}

        {categories.length === 0 && !adding && (
          <EmptyState emoji="🏷️" text="ยังไม่มีหมวดหมู่" hint="กด “เพิ่มหมวดหมู่” เพื่อเริ่ม" />
        )}

        <ul className="space-y-2">
          {categories.map(cat => (
            editingId === cat.id ? (
              <li key={cat.id}>
                <CategoryForm initial={cat}
                  onSave={data => { updateCategory(cat.id, data); setEditingId(null); }}
                  onCancel={() => setEditingId(null)} />
              </li>
            ) : (
              <ListRow key={cat.id} dim={!cat.isActive} actions={<>
                <Switch checked={cat.isActive} label={`เปิดใช้งานหมวดหมู่ ${cat.name}`}
                  onChange={on => updateCategory(cat.id, { name: cat.name, emoji: cat.emoji, color: cat.color, isActive: on })} />
                <button type="button" onClick={() => { setEditingId(cat.id); setAdding(false); }} aria-label={`แก้ไข ${cat.name}`} className="wt-icon-btn wt-icon-btn--sm">
                  <Pencil size={16} aria-hidden />
                </button>
                <button type="button" onClick={() => removeCategory(cat.id)} aria-label={`ลบ ${cat.name}`} className="wt-icon-btn wt-icon-btn--sm wt-icon-btn--danger">
                  <Trash2 size={16} aria-hidden />
                </button>
              </>}>
                <span aria-hidden className="wt-icon-tile" style={{ background: "var(--wt-card)", fontSize: "1.15rem", filter: cat.isActive ? "none" : "grayscale(1)" }}>{cat.emoji}</span>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 min-w-0" style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>
                    <span className="truncate" title={cat.name}>{cat.name}</span>
                    {!cat.isActive && <InactiveTag />}
                  </p>
                  <p className="flex items-center gap-1.5" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)", marginTop: 2 }}>
                    <span className="wt-dot" style={{ background: cat.color }} />
                    <span>{cat.color} · ใช้ใน {usageOf(cat.name)} รายการ</span>
                  </p>
                </div>
              </ListRow>
            )
          ))}
        </ul>
      </div>

      <p className="flex items-start gap-1.5 mt-4" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>
        <Info size={14} aria-hidden className="shrink-0" style={{ marginTop: 1 }} />
        การลบหมวดหมู่ไม่ลบรายการบันทึกที่ใช้หมวดนั้น (รายการเดิมยังเก็บชื่อหมวดไว้) และกดเลิกทำได้
      </p>
    </SettingsCard>
  );
}
