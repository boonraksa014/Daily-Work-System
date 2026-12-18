"use client";

import { useState } from "react";
import { Bookmark, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useData } from "@/lib/store";
import { EmptyState } from "@/components/Section";
import { InactiveTag, ListRow, SettingsCard, Switch } from "@/components/SettingsUI";

export default function TagsSettingsPage() {
  const { tasks, tags: tagDefs, addTag, setTagActive, renameTag, removeTag } = useData();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [newTag, setNewTag] = useState("");

  // master ∪ ที่ใช้ในงาน
  const names = Array.from(new Set([...tagDefs.map(t => t.name), ...tasks.flatMap(t => t.tags)])).sort();
  const usageOf = (tag: string) => tasks.filter(t => t.tags.includes(tag)).length;
  const isActiveOf = (tag: string) => tagDefs.find(t => t.name === tag)?.isActive ?? true;

  function startEdit(tag: string) { setEditing(tag); setDraft(tag); }
  function commitEdit(tag: string) {
    const next = draft.trim();
    if (next && next !== tag) renameTag(tag, next);
    setEditing(null);
  }
  function create(e: React.FormEvent) {
    e.preventDefault();
    const n = newTag.trim();
    if (!n) return;
    addTag(n);
    setNewTag("");
  }

  const exists = names.some(n => n.toLowerCase() === newTag.trim().toLowerCase());
  const dupe = exists && !!newTag.trim();

  return (
    <SettingsCard id="set-tags" icon={Bookmark} title="แท็ก" subtitle="จัดการแท็กสำหรับงาน Kanban — เพิ่ม เปลี่ยนชื่อ หรือลบ (มีผลกับทุกงาน)">
      {/* Create */}
      <form onSubmit={create}>
        <label htmlFor="tag-new" className="wt-label">เพิ่มแท็กใหม่</label>
        <div className="flex items-center gap-2">
          <input id="tag-new" value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="ชื่อแท็กใหม่..."
            aria-invalid={dupe} aria-describedby={dupe ? "tag-new-err" : undefined}
            className="wt-input flex-1" style={dupe ? { borderColor: "var(--wt-danger)" } : undefined} />
          <button type="submit" disabled={!newTag.trim() || exists} className="wt-btn wt-btn--primary shrink-0">
            <Plus size={16} aria-hidden /> เพิ่ม
          </button>
        </div>
        {dupe && <p id="tag-new-err" role="alert" style={{ fontSize: "var(--wt-text-xs)", fontWeight: 600, color: "var(--wt-danger-ink)", marginTop: 6 }}>มีแท็กนี้อยู่แล้ว</p>}
      </form>

      <div className="mt-4">
        {names.length === 0 && (
          <EmptyState emoji="🔖" text="ยังไม่มีแท็ก" hint="พิมพ์ชื่อด้านบนเพื่อเพิ่มแท็กแรก" />
        )}

        <ul className="space-y-2">
          {names.map(tag => {
            const active = isActiveOf(tag);
            return editing === tag ? (
              <li key={tag} className="flex items-center gap-2 p-2" style={{ background: "var(--wt-soft)", borderRadius: "var(--wt-r-md)", border: "1px solid var(--wt-brand)" }}>
                <input value={draft} onChange={e => setDraft(e.target.value)} autoFocus aria-label={`ชื่อใหม่ของแท็ก ${tag}`}
                  onKeyDown={e => { if (e.key === "Enter") commitEdit(tag); if (e.key === "Escape") setEditing(null); }}
                  className="wt-input flex-1" />
                <button type="button" onClick={() => commitEdit(tag)} aria-label="บันทึก" className="wt-icon-btn wt-icon-btn--sm" style={{ color: "var(--wt-done-ink)" }}>
                  <Check size={16} aria-hidden />
                </button>
                <button type="button" onClick={() => setEditing(null)} aria-label="ยกเลิก" className="wt-icon-btn wt-icon-btn--sm">
                  <X size={16} aria-hidden />
                </button>
              </li>
            ) : (
              <ListRow key={tag} dim={!active} actions={<>
                <Switch checked={active} label={`เปิดใช้งานแท็ก ${tag}`} onChange={on => setTagActive(tag, on)} />
                <button type="button" onClick={() => startEdit(tag)} aria-label={`เปลี่ยนชื่อ ${tag}`} className="wt-icon-btn wt-icon-btn--sm">
                  <Pencil size={16} aria-hidden />
                </button>
                <button type="button" onClick={() => removeTag(tag)} aria-label={`ลบ ${tag}`} className="wt-icon-btn wt-icon-btn--sm wt-icon-btn--danger">
                  <Trash2 size={16} aria-hidden />
                </button>
              </>}>
                <div className="min-w-0">
                  <span className="wt-tag" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700, padding: "0.125rem 0.625rem", background: "var(--wt-card)" }}>
                    <span className="truncate" title={`#${tag}`}>#{tag}</span>
                  </span>
                  <p className="flex items-center gap-2" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)", marginTop: 4 }}>
                    ใช้ใน {usageOf(tag)} งาน
                    {!active && <InactiveTag />}
                  </p>
                </div>
              </ListRow>
            );
          })}
        </ul>
      </div>
    </SettingsCard>
  );
}
