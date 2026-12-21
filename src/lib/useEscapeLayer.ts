"use client";

import { useEffect, useRef } from "react";

// ── useEscapeLayer ─────────────────────────────────────────────
// กด Esc แล้วปิด "เฉพาะชั้นบนสุด" — เช่น เปิด dropdown/ปฏิทินอยู่ในฟอร์ม popup:
// Esc ครั้งแรกปิดแค่ dropdown, ครั้งที่สองค่อยปิดฟอร์ม (ไม่งั้นฟอร์มปิดทั้งอันและสิ่งที่พิมพ์ไว้หาย)
// ใช้แทน window.addEventListener("keydown", ...Escape...) ทุกที่ที่เป็น popup/เมนู/ปฏิทิน
// วิธีใช้: useEscapeLayer(open, () => setOpen(false));   (popup ที่ mount ตอนเปิดอยู่แล้ว ใส่ true ได้เลย)

const stack: Array<{ current: () => void }> = [];
let bound = false;

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== "Escape" || stack.length === 0) return;
  e.preventDefault();
  stack[stack.length - 1].current();
}

export function useEscapeLayer(active: boolean, onEscape: () => void) {
  const handler = useRef(onEscape);
  useEffect(() => { handler.current = onEscape; });

  useEffect(() => {
    if (!active) return;
    if (!bound) { window.addEventListener("keydown", onKeyDown); bound = true; }
    // ชั้นที่เปิดทีหลังอยู่บนสุด
    const entry = { current: () => handler.current() };
    stack.push(entry);
    return () => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}
