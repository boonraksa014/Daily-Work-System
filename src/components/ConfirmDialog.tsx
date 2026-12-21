"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CircleHelp, TriangleAlert } from "lucide-react";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { useEscapeLayer } from "@/lib/useEscapeLayer";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

/** ใช้แทน window.confirm — คืน Promise<boolean> */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ opts: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    return new Promise<boolean>((resolve) => setState({ opts, resolve }));
  }, []);

  const close = useCallback((ok: boolean) => {
    setState((s) => { s?.resolve(ok); return null; });
  }, []);

  useEscapeLayer(!!state, () => close(false));
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      // Enter บนปุ่มที่โฟกัสอยู่ให้ปุ่มนั้นทำงานเอง (กัน Enter บน "ยกเลิก" กลายเป็นยืนยัน)
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) close(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, close]);

  const opts = state?.opts;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && opts && (
        <div className="wt-scrim" onClick={() => close(false)}>
          <ConfirmBox opts={opts} close={close} />
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

// กล่องยืนยัน — แยกเป็นคอมโพเนนต์เพื่อให้ useDialogFocus ทำงานตอนกล่องเปิด/ปิด
function ConfirmBox({ opts, close }: { opts: ConfirmOptions; close: (ok: boolean) => void }) {
  const boxRef = useDialogFocus<HTMLDivElement>();
  const danger = opts.danger;
  return (
    <div ref={boxRef} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby={opts.message ? "confirm-message" : undefined}
      onClick={(e) => e.stopPropagation()} className="wt-dialog">
      <div className="flex items-start gap-3">
        <span className={`wt-dialog-icon${danger ? " wt-dialog-icon--danger" : ""}`}>
          {danger ? <TriangleAlert size={20} aria-hidden /> : <CircleHelp size={20} aria-hidden />}
        </span>
        <div className="min-w-0 pt-0.5">
          <p id="confirm-title" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.4 }}>{opts.title}</p>
          {opts.message && <p id="confirm-message" className="mt-1" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", lineHeight: 1.6 }}>{opts.message}</p>}
        </div>
      </div>

      {/* โฟกัสเริ่มต้น: งานอันตราย (ลบ/รีเซ็ต) → ปุ่ม "ยกเลิก" กันกด Enter พลาด; งานทั่วไป → ปุ่มยืนยัน */}
      <div className="flex gap-3 mt-6">
        <button type="button" autoFocus={!!danger} onClick={() => close(false)} className="wt-btn wt-btn--outline flex-1">
          {opts.cancelLabel ?? "ยกเลิก"}
        </button>
        <button type="button" autoFocus={!danger} onClick={() => close(true)} className={`wt-btn flex-1 ${danger ? "wt-btn--danger" : "wt-btn--primary"}`}>
          {opts.confirmLabel ?? "ยืนยัน"}
        </button>
      </div>
    </div>
  );
}
