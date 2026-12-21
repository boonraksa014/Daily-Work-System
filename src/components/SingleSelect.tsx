"use client";

// SingleSelect — dropdown เลือกค่าเดียว สไตล์เข้าธีมแอป (ใช้แทน <select> ของระบบ ทั้งระบบ)
// เมนูใช้ position: fixed อิงตำแหน่งปุ่ม → ไม่ถูกตัดขอบเมื่ออยู่ใน modal/แถวที่ overflow
// และพลิกขึ้นบนอัตโนมัติถ้าด้านล่างพื้นที่ไม่พอ

import { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import { useEscapeLayer } from "@/lib/useEscapeLayer";
import { useListboxFocus } from "@/lib/useListboxFocus";

export interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode; // emoji หรือจุดสี (ถ้ามี)
  dim?: boolean; // รายการที่ปิดใช้งาน: ตัวหนังสือสีรอง + ไอคอนขาวดำ (ไม่ใช้ opacity — ตัวหนังสือจะอ่านยาก)
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  ariaLabel?: string;
  disabled?: boolean;
  /** ใช้ในแถว/พื้นที่แคบ: ปุ่มขนาดเล็กลงและไม่เต็มความกว้าง */
  compact?: boolean;
  /** style เพิ่มเติมของปุ่ม (เช่น minWidth) */
  style?: React.CSSProperties;
  id?: string;
  /** ข้อความตอนยังไม่ได้เลือก (ช่องที่ต้องเลือก ไม่มีตัวเลือก "ไม่ระบุ" ในรายการ) */
  placeholder?: string;
  /** ยังไม่ได้เลือกแต่ต้องเลือก → ขอบแดง + aria-invalid (ใส่ข้อความ error ใต้ช่องแล้วชี้ด้วย describedBy) */
  invalid?: boolean;
  describedBy?: string;
}

const OPTION_H = 40;
// สูงสุด 6.5 แถว: ถ้ามีมากกว่า 6 ตัวเลือก แถวที่ 7 จะโผล่ครึ่งแถว บอกว่าเลื่อนดูต่อได้ (มือถือไม่มีแถบเลื่อนให้เห็น)
const MENU_MAX_H = OPTION_H * 6.5 + 4;

export function SingleSelect({ value, onChange, options, ariaLabel, disabled = false, compact = false, style, id, placeholder, invalid, describedBy }: Props) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  // คีย์บอร์ด: เปิดแล้วโฟกัสตัวที่เลือกไว้, ลูกศร/Home/End เลื่อน, Tab ปิดแล้วไปช่องถัดไป
  const menuRef = useListboxFocus<HTMLDivElement>(open, () => setOpen(false), () => btnRef.current);

  useEffect(() => {
    if (!open) return;
    // ปิดเมื่อเลื่อนหน้า/คอนเทนเนอร์ (กันเมนูหลุดจากปุ่ม) — แต่ไม่ปิดถ้าเลื่อน "ในเมนู" เอง
    const onScroll = (e: Event) => { if (menuRef.current?.contains(e.target as Node)) return; setOpen(false); };
    const onResize = () => setOpen(false);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);
  // Esc ปิดแค่ dropdown (ไม่ปิดฟอร์มที่อยู่ข้างหลัง) แล้วโฟกัสกลับที่ปุ่ม
  useEscapeLayer(open, () => { setOpen(false); btnRef.current?.focus(); });

  function toggle() {
    if (disabled) return;
    if (!open && btnRef.current) setRect(btnRef.current.getBoundingClientRect());
    setOpen(o => !o);
  }

  const selected = options.find(o => o.value === value) ?? (placeholder ? undefined : options[0]);
  const isPlaceholder = !value;
  const fullWidth = !compact;

  // ตำแหน่งเมนู (พลิกขึ้นถ้าด้านล่างไม่พอ)
  const estHeight = Math.min(MENU_MAX_H, options.length * OPTION_H + 10);
  const below = rect ? window.innerHeight - rect.bottom : 0;
  const openUp = rect ? below < estHeight && rect.top > below : false;
  const menuWidth = rect ? Math.max(rect.width, compact ? 160 : 0) : 0;

  return (
    <>
      <button ref={btnRef} id={id} type="button" onClick={toggle} disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel}
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        onKeyDown={e => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) { e.preventDefault(); toggle(); } }}
        className="wt-input justify-between"
        style={{
          width: fullWidth ? "100%" : "auto",
          ...(compact ? { minHeight: 32, padding: "0 0.625rem", fontSize: "var(--wt-text-sm)" } : null),
          ...style,
        }}>
        <span className="flex items-center gap-2 min-w-0" style={{ color: isPlaceholder ? "var(--wt-muted)" : "var(--wt-text)", fontWeight: isPlaceholder ? 400 : 600 }}>
          {!isPlaceholder && selected?.icon && <span className="flex items-center justify-center shrink-0" style={{ width: 18 }}>{selected.icon}</span>}
          <span className="truncate">{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown size={16} aria-hidden style={{ color: "var(--wt-muted)", transform: open ? "rotate(180deg)" : "none", transition: "transform var(--wt-dur) var(--wt-ease)", flexShrink: 0 }} />
      </button>

      {open && rect && (
        <>
          {/* backdrop จับคลิกนอกเมนู */}
          <div className="fixed inset-0" style={{ zIndex: 90 }} onClick={() => setOpen(false)} />
          <div ref={menuRef} className="wt-popover overflow-hidden"
            style={{
              position: "fixed",
              left: rect.left,
              width: menuWidth,
              top: openUp ? undefined : rect.bottom + 6,
              bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
              zIndex: 91,
            }}>
            <div role="listbox" aria-label={ariaLabel} className="p-1" style={{ maxHeight: MENU_MAX_H, overflowY: "auto" }}>
              {options.map(o => {
                const sel = o.value === value;
                return (
                  <button key={o.value || "__empty"} type="button" role="option" aria-selected={sel} tabIndex={-1}
                    onClick={() => { onChange(o.value); setOpen(false); btnRef.current?.focus(); }}
                    className="wt-option">
                    <span className="flex items-center justify-center shrink-0" style={{ width: 18, filter: o.dim ? "grayscale(1)" : undefined }}>{o.icon}</span>
                    <span className="flex-1 truncate" style={{ color: o.value && !o.dim ? "var(--wt-text)" : "var(--wt-muted)" }}>{o.label}</span>
                    {sel && <Check size={16} aria-hidden className="shrink-0" style={{ color: "var(--wt-brand-ink)" }} />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
}
