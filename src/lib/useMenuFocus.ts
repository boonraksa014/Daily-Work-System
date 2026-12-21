"use client";

import { useEffect, useRef } from "react";

// ── useMenuFocus ───────────────────────────────────────────────
// ใช้กับเมนู role="menu" ที่เปิดจากปุ่ม (เช่น ปุ่ม ⋯ ของการ์ดงาน, เมนูบัญชี) ให้ใช้คีย์บอร์ดได้:
//  1) เปิดเมนูแล้วโฟกัสรายการแรกให้เลย
//  2) ลูกศรขึ้น/ลง, Home/End เลื่อนระหว่างรายการ
//  3) Esc หรือ Tab = ปิดเมนูแล้วโฟกัสกลับที่ปุ่มที่เปิด
//  4) เลือกรายการแล้วโฟกัสกลับที่ปุ่มก่อน → ถ้ารายการนั้นเปิด popup ต่อ ปิด popup แล้วโฟกัสจะกลับมาที่ปุ่มเดิม
// วิธีใช้: const ref = useMenuFocus<HTMLDivElement>(open, close, () => ปุ่มที่เปิดเมนู);  แล้วใส่ ref={ref} ที่ role="menu"

export function useMenuFocus<T extends HTMLElement>(open: boolean, close: () => void, trigger: () => HTMLElement | null | undefined) {
  const ref = useRef<T>(null);
  const latest = useRef({ close, trigger });
  useEffect(() => { latest.current = { close, trigger }; });

  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    const items = () => [...node.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    // preventScroll: เมนูบางตัวปิดเองเมื่อหน้าเลื่อน
    items()[0]?.focus({ preventScroll: true });

    const back = () => latest.current.trigger()?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      const go = (n: number) => { e.preventDefault(); list[(n + list.length) % list.length]?.focus({ preventScroll: true }); };
      if (e.key === "ArrowDown") go(i + 1);
      else if (e.key === "ArrowUp") go(i < 0 ? -1 : i - 1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(-1);
      else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); latest.current.close(); back(); }
    };
    // คลิก/กด Enter ที่รายการ: คืนโฟกัสให้ปุ่มก่อน แล้ว onClick ของรายการค่อยทำงาน (React ฟัง event ที่ root ซึ่งมาทีหลัง)
    const onClick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('[role="menuitem"]')) back(); };
    document.addEventListener("keydown", onKey);
    node.addEventListener("click", onClick);
    return () => { document.removeEventListener("keydown", onKey); node.removeEventListener("click", onClick); };
  }, [open]);

  return ref;
}
