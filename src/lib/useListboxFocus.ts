"use client";

import { useEffect, useRef } from "react";

// ── useListboxFocus ────────────────────────────────────────────
// ใช้กับ dropdown ที่เปิดเป็นรายการตัวเลือก (role="listbox") ให้ใช้คีย์บอร์ดได้เหมือน <select>:
//  1) เปิดแล้วโฟกัสช่องค้นหา (ถ้ามี, เฉพาะจอที่ใช้เมาส์) → ตัวที่เลือกไว้ → ตัวแรก และเลื่อนรายการให้เห็นตัวนั้น
//  2) ลูกศรขึ้น/ลง, Home/End เลื่อนระหว่างตัวเลือก — และกันลูกศรไปเลื่อนฟอร์มข้างหลัง
//     (เดิมลูกศรเลื่อนฟอร์ม → dropdown ปิดเองเพราะตั้งให้ปิดเมื่อหน้าเลื่อน)
//  3) Tab / Shift+Tab = ปิด แล้วไปช่องถัดไป/ก่อนหน้าของปุ่มที่เปิด (เหมือน <select>)
//  4) Esc ไม่ได้จัดการที่นี่ — ใช้ useEscapeLayer ในคอมโพเนนต์ (ปิดแค่ dropdown ไม่ปิดฟอร์ม)
// ตัวเลือกต้องเป็น role="option" + tabIndex={-1} อยู่ในกล่อง role="listbox" ที่เป็นตัวเลื่อน (overflow auto)
// วิธีใช้: const ref = useListboxFocus<HTMLDivElement>(open, close, () => ปุ่มที่เปิด);  ใส่ ref ที่กล่องลอยที่ครอบรายการ

/** เลื่อนกล่องรายการ (ไม่ใช่หน้า) ให้เห็นตัวเลือกที่โฟกัส */
function keepInView(el: HTMLElement) {
  const box = el.closest<HTMLElement>('[role="listbox"]');
  if (!box || box.scrollHeight <= box.clientHeight) return;
  const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.top < b.top) box.scrollTop -= b.top - r.top + 4;
  else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom + 4;
}

export function useListboxFocus<T extends HTMLElement>(open: boolean, close: () => void, trigger: () => HTMLElement | null | undefined) {
  const ref = useRef<T>(null);
  const latest = useRef({ close, trigger });
  useEffect(() => { latest.current = { close, trigger }; });

  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    const options = () => [...node.querySelectorAll<HTMLElement>('[role="option"]')];
    const search = node.querySelector<HTMLInputElement>("input");
    const focus = (el: HTMLElement | null | undefined) => {
      if (!el) return;
      el.focus({ preventScroll: true }); // preventScroll: dropdown ปิดเองเมื่อหน้าเลื่อน
      if (el !== search) keepInView(el);
    };
    // จอสัมผัส: ไม่โฟกัสช่องค้นหาเอง (คีย์บอร์ดจะเด้งขึ้นมาบังรายการ)
    const typeFirst = search && !window.matchMedia("(pointer: coarse)").matches;
    focus(typeFirst ? search : node.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ?? options()[0]);

    const onKey = (e: KeyboardEvent) => {
      const list = options();
      const active = document.activeElement as HTMLElement | null;
      const i = list.indexOf(active as HTMLElement);
      const inSearch = !!search && active === search;
      const go = (n: number) => { e.preventDefault(); focus(list[Math.max(0, Math.min(list.length - 1, n))]); };
      if (e.key === "ArrowDown") go(inSearch ? 0 : i + 1);
      else if (e.key === "ArrowUp") {
        if (i <= 0 && search && !inSearch) { e.preventDefault(); focus(search); }
        else go(i - 1);
      }
      else if ((e.key === "Home" || e.key === "End") && !inSearch) go(e.key === "Home" ? 0 : list.length - 1);
      else if (e.key === "Tab") {
        // ไม่ preventDefault: ย้ายโฟกัสกลับปุ่มก่อน แล้วให้เบราว์เซอร์พาไปช่องถัดไป/ก่อนหน้าของปุ่มนั้นเอง
        latest.current.close();
        latest.current.trigger()?.focus({ preventScroll: true });
      }
    };
    node.addEventListener("keydown", onKey);
    return () => node.removeEventListener("keydown", onKey);
  }, [open]);

  return ref;
}
