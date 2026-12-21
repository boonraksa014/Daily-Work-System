"use client";

// MultiSelect — dropdown เลือกได้หลายค่า (checkbox) สไตล์เดียวกับ SingleSelect
// ใช้กับ: แท็กในฟอร์มงาน, ตัวกรองโปรเจกต์ในหน้างานตามโปรเจกต์
// - กล่องรายการลอย (position: fixed) อิงตำแหน่งปุ่ม → ไม่ถูกตัดขอบ popup และพลิกขึ้นถ้าด้านล่างไม่พอ
// - ติ๊กได้หลายตัวโดยกล่องไม่ปิด · ตัวเลือกตั้งแต่ 7 ตัวมีช่องค้นหา
// - คีย์บอร์ด: useListboxFocus (ลูกศร/Home/End, Space/Enter ติ๊ก, Tab ปิดแล้วไปช่องถัดไป) + Esc ปิดแค่กล่องนี้

import { useState, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, Check } from "lucide-react";
import { useEscapeLayer } from "@/lib/useEscapeLayer";
import { useListboxFocus } from "@/lib/useListboxFocus";
import type { SelectOption } from "./SingleSelect";

const ROW_H = 40;
const LIST_MAX_H = ROW_H * 5.5 + 4; // แถวที่ 6 โผล่ครึ่งแถว บอกว่าเลื่อนดูต่อได้
const SEARCH_H = 53;
const SEARCH_FROM = 7;              // มีช่องค้นหาเมื่อมีตัวเลือกตั้งแต่ 7 ตัว
const MIN_PANEL_W = 220;

interface Props {
  /** id ของปุ่ม — ใช้คู่กับ <label htmlFor> */
  id?: string;
  options: SelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  /** ชื่อของรายการ (listbox) เช่น "แท็ก" */
  ariaLabel: string;
  /** ข้อความบนปุ่มตอนยังไม่ได้เลือก */
  placeholder: string;
  /** ข้อความบนปุ่มตอนเลือกแล้ว (ค่าเริ่มต้น "เลือกแล้ว N") */
  summary?: (selected: SelectOption[]) => ReactNode;
  /** ชื่อช่องค้นหา เช่น "ค้นหาแท็ก" (placeholder = ชื่อนี้ + "...") */
  searchLabel?: string;
  /** ข้อความตอนไม่มีตัวเลือกเลย */
  emptyText?: string;
  style?: CSSProperties;
}

export function MultiSelect({ id, options, value, onChange, ariaLabel, placeholder, summary, searchLabel = "ค้นหา", emptyText = "ไม่มีตัวเลือก", style }: Props) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [rect, setRect] = useState<DOMRect | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); setFilter(""); };
  const panelRef = useListboxFocus<HTMLDivElement>(open, close, () => btnRef.current);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    // ปิดเมื่อหน้า/ฟอร์มเลื่อน (กันกล่องหลุดจากปุ่ม) — ยกเว้นเลื่อนในกล่องรายการเอง
    const onScroll = (e: Event) => { if (panelRef.current?.contains(e.target as Node)) return; close(); };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEscapeLayer(open, () => { close(); btnRef.current?.focus(); });

  const selected = options.filter(o => value.includes(o.value));
  const hasSearch = options.length >= SEARCH_FROM;
  const f = filter.trim().toLowerCase();
  const shown = options.filter(o => !f || o.label.toLowerCase().includes(f));

  function toggleOpen() {
    if (open) { close(); return; }
    if (btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    setOpen(true);
  }
  function toggleValue(v: string) {
    onChange(value.includes(v) ? value.filter(x => x !== v) : [...value, v]);
  }

  // ตำแหน่งกล่อง: พลิกขึ้นถ้าด้านล่างไม่พอ (ยึดขอบล่างไว้ → พิมพ์ค้นหาแล้วกล่องหดเข้าหาปุ่ม)
  const estHeight = (hasSearch ? SEARCH_H : 0) + Math.min(LIST_MAX_H, Math.max(1, options.length) * ROW_H + 8);
  const below = rect ? window.innerHeight - rect.bottom : 0;
  const openUp = rect ? below < estHeight + 12 && rect.top > below : false;
  const panelW = rect ? Math.max(rect.width, MIN_PANEL_W) : 0;
  const panelLeft = rect ? Math.max(8, Math.min(rect.left, window.innerWidth - panelW - 8)) : 0;

  return (
    <div ref={ref}>
      <button ref={btnRef} id={id} type="button" onClick={toggleOpen} aria-haspopup="listbox" aria-expanded={open}
        className="wt-input justify-between" style={style}
        onKeyDown={e => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) { e.preventDefault(); toggleOpen(); } }}>
        <span className="flex items-center gap-2 min-w-0" style={{ color: value.length ? "var(--wt-text)" : "var(--wt-muted)", fontWeight: value.length ? 600 : 400 }}>
          {value.length ? (summary ? summary(selected) : `เลือกแล้ว ${value.length}`) : <span className="truncate">{placeholder}</span>}
        </span>
        <ChevronDown size={16} aria-hidden style={{ color: "var(--wt-muted)", transform: open ? "rotate(180deg)" : "none", transition: "transform var(--wt-dur) var(--wt-ease)", flexShrink: 0 }} />
      </button>

      {open && rect && (
        <div ref={panelRef} className="wt-popover overflow-hidden"
          style={{
            position: "fixed",
            left: panelLeft,
            width: panelW,
            top: openUp ? undefined : rect.bottom + 6,
            bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
            zIndex: 91,
          }}>
          {hasSearch && (
            <div className="p-2" style={{ borderBottom: "1px solid var(--wt-border)" }}>
              <input value={filter} onChange={e => setFilter(e.target.value)} placeholder={`${searchLabel}...`} aria-label={searchLabel} tabIndex={-1}
                className="wt-input" style={{ minHeight: 36 }} />
            </div>
          )}
          <div role="listbox" aria-multiselectable="true" aria-label={ariaLabel} className="p-1" style={{ maxHeight: LIST_MAX_H, overflowY: "auto" }}>
            {shown.length === 0 && (
              <p className="px-3 py-3 text-center" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>
                {options.length === 0 ? emptyText : "ไม่พบที่ค้นหา"}
              </p>
            )}
            {shown.map(o => {
              const checked = value.includes(o.value);
              return (
                <button key={o.value} type="button" role="option" aria-selected={checked} tabIndex={-1} onClick={() => toggleValue(o.value)}
                  className="wt-option">
                  <span className="wt-checkbox" data-checked={checked}>{checked && <Check size={12} strokeWidth={3} aria-hidden />}</span>
                  {o.icon && <span className="flex items-center justify-center shrink-0" style={{ width: 18, filter: o.dim ? "grayscale(1)" : undefined }}>{o.icon}</span>}
                  <span className="truncate" style={{ color: o.dim ? "var(--wt-muted)" : "var(--wt-text)" }}>{o.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
