"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PlugZap } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Logo } from "@/components/Logo";

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "var(--wt-page)", fontFamily: "var(--wt-font)" }}>
      {children}
    </div>
  );
}

function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setBusy(true);
    const { error } = await signIn(email.trim(), password);
    if (error) { setBusy(false); setError(error); return; }
    // เข้าสู่ระบบสำเร็จ → ไปหน้าแรก (เด้งต่อไปยังหน้าภาพรวม/หน้าเริ่มต้นที่ตั้งไว้)
    router.replace("/");
  }

  return (
    <Screen>
      <div className="wt-card w-full max-w-sm" style={{ padding: "1.75rem 1.5rem", boxShadow: "var(--wt-shadow-pop)" }}>
        <div className="flex flex-col items-center text-center mb-6">
          <Logo iconSize={44} />
          <p className="mt-3" style={{ fontSize: "var(--wt-text-base)", color: "var(--wt-muted)", fontWeight: 600 }}>เข้าสู่ระบบเพื่อใช้งานข้อมูลของคุณ</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="wt-label">อีเมล</label>
            <input id="login-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder="name@company.com" className="wt-input" style={{ minHeight: 44 }} />
          </div>
          <div>
            <label htmlFor="login-password" className="wt-label">รหัสผ่าน</label>
            <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}
              className="wt-input" style={{ minHeight: 44 }} />
          </div>

          {error && (
            <p role="alert" className="px-3 py-2" style={{ fontSize: "var(--wt-text-sm)", fontWeight: 600, color: "var(--wt-danger-ink)", background: "var(--wt-danger-soft)", borderRadius: "var(--wt-r-md)" }}>
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="wt-btn wt-btn--primary w-full" style={{ minHeight: 44 }}>
            {busy ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>

        <p className="mt-5 text-center" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>
          บัญชีถูกสร้างโดยผู้ดูแลระบบ ติดต่อแอดมินหากต้องการเข้าใช้งาน
        </p>
      </div>
    </Screen>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <div role="alert" className="wt-card w-full max-w-md text-center" style={{ padding: "1.75rem 1.5rem", boxShadow: "var(--wt-shadow-pop)" }}>
          <span className="wt-dialog-icon wt-dialog-icon--danger mx-auto"><PlugZap size={20} aria-hidden /></span>
          <h1 className="mt-3" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)" }}>ยังไม่ได้ตั้งค่า Supabase</h1>
          <p className="mt-1" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)", lineHeight: 1.7 }}>
            ใส่ <code>NEXT_PUBLIC_SUPABASE_URL</code> และ <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> ใน <code>.env.local</code> แล้วรีสตาร์ท dev server
          </p>
        </div>
      </Screen>
    );
  }

  if (loading) {
    return <div style={{ height: "100vh", background: "var(--wt-page)" }} aria-hidden />;
  }

  if (!user) return <LoginScreen />;

  return <>{children}</>;
}
