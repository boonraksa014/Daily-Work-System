"use client";

import { useEffect, useRef } from "react";

// ── useDialogFocus ─────────────────────────────────────────────
// ใช้กับ popup แบบ modal (role="dialog" / "alertdialog") ทุกตัว:
//  1) กด Tab / Shift+Tab แล้วโฟกัสวนอยู่ในกล่อง ไม่หลุดไปหน้าข้างหลัง
//  2) ปิดแล้วโฟกัสกลับไปที่ปุ่มที่เปิด popup (ถ้าปุ่มนั้นยังอยู่ในหน้า)
//  3) ถ้าตอนเปิดยังไม่มีอะไรในกล่องได้โฟกัส (ไม่มี autoFocus) → โฟกัสตัวที่มี data-autofocus หรือตัวแรกให้
//  4) popup ซ้อนข้างใน (เช่น ปฏิทินในฟอร์ม) ใช้ hook นี้ของตัวเองได้ — กล่องนอกจะไม่แย่ง Tab
// วิธีใช้: const ref = useDialogFocus<HTMLDivElement>();  แล้วใส่ ref={ref} ที่ element ที่มี role="dialog"

// ไม่นับตัวที่ tabIndex={-1} (เช่น วันในปฏิทิน/ตัวเลือกใน dropdown ที่ใช้ลูกศรเลื่อนแทน Tab)
const FOCUSABLE = [
  "a[href]", "button:not([disabled])", 'input:not([disabled]):not([type="hidden"])', "select:not([disabled])", "textarea:not([disabled])", "[tabindex]",
].map(s => `${s}:not([tabindex="-1"])`).join(", ");

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.getClientRects().length > 0);
}

export function useDialogFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // จำปุ่มที่เปิด popup ไว้ตั้งแต่ render แรก (ก่อน autoFocus จะย้ายโฟกัสเข้ากล่อง)
  const opener = useRef<HTMLElement | null>(typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // preventScroll: popup บางตัว (ปฏิทิน, dropdown) ปิดเองเมื่อหน้าเลื่อน
    if (!node.contains(document.activeElement))
      (node.querySelector<HTMLElement>("[data-autofocus]") ?? focusables(node)[0] ?? node).focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const active = document.activeElement as HTMLElement | null;
      // โฟกัสอยู่ใน popup อีกชั้น (ปฏิทินที่ซ้อนข้างใน, popup ยืนยันที่เปิดทับ) → ให้ตัวนั้นจัดการ Tab เอง
      const layer = active?.closest('[role="dialog"],[role="alertdialog"]');
      if (layer && layer !== node) return;
      const items = focusables(node);
      if (items.length === 0) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (active === first || !node.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !node.contains(active))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);

    const back = opener.current;
    return () => {
      document.removeEventListener("keydown", onKey);
      // รอให้ DOM อัปเดตก่อน: ถ้ากล่องยังอยู่ (StrictMode ตอน dev จำลอง unmount) ไม่ต้องคืนโฟกัส
      requestAnimationFrame(() => {
        if (node.isConnected) return;
        if (back && back.isConnected && back !== document.body) back.focus();
      });
    };
  }, []);

  return ref;
}
