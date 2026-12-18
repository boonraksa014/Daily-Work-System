"use client";

import { useId, useState } from "react";
import { FolderOpen, Info, Pencil, Plus, Trash2 } from "lucide-react";
import { useData } from "@/lib/store";
import { EmptyState } from "@/components/Section";
import { FORM_BOX, InactiveTag, ListRow, SettingsCard, Switch } from "@/components/SettingsUI";
import type { Project } from "@/types";

interface ProjectFormProps {
  initial?: Project;
  onSave: (data: Omit<Project, "id">) => void;
  onCancel: () => void;
}

function ProjectForm({ initial, onSave, onCancel }: ProjectFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? "#7c3aed");
  const uid = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), color, isActive: initial?.isActive ?? true });
  }

  return (
    <form onSubmit={submit} onKeyDown={e => { if (e.key === "Escape") onCancel(); }}
      aria-label={initial ? `แก้ไขโปรเจกต์ ${initial.name}` : "เพิ่มโปรเจกต์"} className="flex flex-wrap items-end gap-3" style={FORM_BOX}>
      <div className="flex-1" style={{ minWidth: 160 }}>
        <label htmlFor={`${uid}-name`} className="wt-label">ชื่อโปรเจกต์ *</label>
        <input id={`${uid}-name`} value={name} onChange={e => setName(e.target.value)} autoFocus placeholder="เช่น เว็บไซต์ลูกค้า A" required className="wt-input" />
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

export default function ProjectsSettingsPage() {
  const { projects, addProject, updateProject, removeProject } = useData();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <SettingsCard id="set-projects" icon={FolderOpen} title="โปรเจกต์" subtitle="จัดการโปรเจกต์สำหรับจัดกลุ่มงาน"
      action={!adding && (
        <button type="button" onClick={() => { setAdding(true); setEditingId(null); }} className="wt-btn wt-btn--primary shrink-0">
          <Plus size={16} aria-hidden /> เพิ่มโปรเจกต์
        </button>
      )}>
      <div className="space-y-2">
        {adding && (
          <ProjectForm
            onSave={data => { addProject(data); setAdding(false); }}
            onCancel={() => setAdding(false)} />
        )}

        {projects.length === 0 && !adding && (
          <EmptyState emoji="📁" text="ยังไม่มีโปรเจกต์" hint="กด “เพิ่มโปรเจกต์” เพื่อเริ่ม" />
        )}

        <ul className="space-y-2">
          {projects.map(proj => (
            editingId === proj.id ? (
              <li key={proj.id}>
                <ProjectForm initial={proj}
                  onSave={data => { updateProject(proj.id, data); setEditingId(null); }}
                  onCancel={() => setEditingId(null)} />
              </li>
            ) : (
              <ListRow key={proj.id} dim={!proj.isActive} actions={<>
                <Switch checked={proj.isActive} label={`เปิดใช้งานโปรเจกต์ ${proj.name}`}
                  onChange={on => updateProject(proj.id, { name: proj.name, color: proj.color, isActive: on })} />
                <button type="button" onClick={() => { setEditingId(proj.id); setAdding(false); }} aria-label={`แก้ไข ${proj.name}`} className="wt-icon-btn wt-icon-btn--sm">
                  <Pencil size={16} aria-hidden />
                </button>
                <button type="button" onClick={() => removeProject(proj.id)} aria-label={`ลบ ${proj.name}`} className="wt-icon-btn wt-icon-btn--sm wt-icon-btn--danger">
                  <Trash2 size={16} aria-hidden />
                </button>
              </>}>
                <span aria-hidden className="wt-icon-tile" style={{ background: "var(--wt-card)", filter: proj.isActive ? "none" : "grayscale(1)" }}>
                  <span className="wt-dot" style={{ width: 14, height: 14, background: proj.color }} />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 min-w-0" style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>
                    <span className="truncate" title={proj.name}>{proj.name}</span>
                    {!proj.isActive && <InactiveTag />}
                  </p>
                  <p style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)", marginTop: 2 }}>{proj.color}</p>
                </div>
              </ListRow>
            )
          ))}
        </ul>
      </div>

      <p className="flex items-start gap-1.5 mt-4" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>
        <Info size={14} aria-hidden className="shrink-0" style={{ marginTop: 1 }} />
        ลบโปรเจกต์แล้วกดเลิกทำได้ทันทีจากแถบด้านล่าง
      </p>
    </SettingsCard>
  );
}
