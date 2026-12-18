"use client";

// CancelDialog — popup ยืนยันการ "ยกเลิกงาน" พร้อมช่องกรอกหมายเหตุ
import { useState, useEffect } from "react";
import { Ban } from "lucide-react";

interface Props {
  title: string;                       // ชื่องาน/รายการที่จะยกเลิก
  onConfirm: (note: string) => void;   // note = หมายเหตุ (อาจว่าง)
  onClose: () => void;
}

export function CancelDialog({ title, onConfirm, onClose }: Props) {
  const [note, setNote] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="wt-scrim" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="cancel-title" onClick={e => e.stopPropagation()} className="wt-dialog">
        <div className="flex items-start gap-3">
          <span className="wt-dialog-icon wt-dialog-icon--danger">
            <Ban size={20} aria-hidden />
          </span>
          <div className="min-w-0 pt-0.5">
            <p id="cancel-title" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.4 }}>ยกเลิกงานนี้?</p>
            <p className="mt-1 truncate" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }} title={title}>“{title}”</p>
          </div>
        </div>

        <label htmlFor="cancel-note" className="wt-label mt-5">หมายเหตุการยกเลิก</label>
        <textarea id="cancel-note" value={note} onChange={e => setNote(e.target.value)} autoFocus rows={3}
          placeholder="เหตุผลที่ยกเลิกงานนี้ (ไม่บังคับ)..." className="wt-input" />

        <div className="flex gap-3 mt-6">
          <button type="button" onClick={onClose} className="wt-btn wt-btn--outline flex-1">ปิด</button>
          <button type="button" onClick={() => onConfirm(note.trim())} className="wt-btn wt-btn--danger flex-1">ยืนยันยกเลิกงาน</button>
        </div>
      </div>
    </div>
  );
}
