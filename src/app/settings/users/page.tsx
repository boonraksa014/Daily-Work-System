"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, LoaderCircle, Plus, ShieldCheck, Trash2, User as UserIcon, Users } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/ConfirmDialog";
import { SingleSelect } from "@/components/SingleSelect";
import { EmptyState } from "@/components/Section";
import { FORM_BOX, InactiveTag, ListRow, Notice, SettingsCard, Switch } from "@/components/SettingsUI";

interface ManagedUser {
  id: string;
  email: string;
  role: "admin" | "user";
  active: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

export default function UsersSettingsPage() {
  const { isAdmin, user, getToken } = useAuth();
  const confirm = useConfirm();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [role, setRole] = useState<"admin" | "user">("user");
  const [creating, setCreating] = useState(false);

  const call = useCallback(async (method: string, path: string, body?: unknown) => {
    const token = await getToken();
    return apiFetch<{ users?: ManagedUser[] }>(token, `/admin/users${path}`, {
      method,
      body: body ? JSON.stringify(body) : undefined,
    });
  }, [getToken]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const json = await call("GET", "");
      setUsers(json?.users ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดรายชื่อไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [call]);

  useEffect(() => { if (isAdmin) load(); else setLoading(false); }, [isAdmin, load]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true); setError(null);
    try {
      await call("POST", "", { email: email.trim(), password, role });
      setEmail(""); setPassword(""); setRole("user");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "สร้างบัญชีไม่สำเร็จ");
    } finally {
      setCreating(false);
    }
  }

  async function setUserRole(id: string, next: "admin" | "user") {
    setError(null);
    try { await call("PATCH", `/${id}`, { role: next }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "เปลี่ยนสิทธิ์ไม่สำเร็จ"); }
  }

  async function setUserActive(id: string, next: boolean) {
    setError(null);
    try { await call("PATCH", `/${id}`, { active: next }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "เปลี่ยนสถานะไม่สำเร็จ"); }
  }

  async function removeUser(id: string, mail: string) {
    if (!(await confirm({ title: "ลบบัญชีผู้ใช้?", message: `ลบบัญชี ${mail} และข้อมูลทั้งหมดของผู้ใช้นี้อย่างถาวร`, confirmLabel: "ลบบัญชี", danger: true }))) return;
    setError(null);
    try { await call("DELETE", `/${id}`); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "ลบบัญชีไม่สำเร็จ"); }
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto" style={{ maxWidth: 720 }}>
        <section className="wt-card">
          <EmptyState emoji="🔒" text="เฉพาะผู้ดูแลระบบ" hint="หน้านี้ใช้จัดการบัญชีผู้ใช้ ต้องมีสิทธิ์ admin" />
        </section>
      </div>
    );
  }

  const roleOptions = (size: number) => [
    { value: "user", label: "ผู้ใช้", icon: <UserIcon size={size} aria-hidden /> },
    { value: "admin", label: "แอดมิน", icon: <ShieldCheck size={size} aria-hidden /> },
  ];

  return (
    <SettingsCard id="set-users" icon={Users} title="ผู้ใช้งาน" subtitle="สร้างและจัดการบัญชีผู้ใช้ (เฉพาะแอดมิน)">
      {error && <div className="mb-4"><Notice kind="err">{error}</Notice></div>}

      {/* Create */}
      <form onSubmit={createUser} aria-label="สร้างบัญชีผู้ใช้" className="flex flex-wrap items-end gap-3" style={FORM_BOX}>
        <div className="flex-1" style={{ minWidth: 180 }}>
          <label htmlFor="nu-email" className="wt-label">อีเมล *</label>
          <input id="nu-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="user@example.com"
            autoComplete="off" className="wt-input" />
        </div>
        <div style={{ minWidth: 170 }}>
          <label htmlFor="nu-pw" className="wt-label">รหัสผ่าน *</label>
          <div className="relative">
            <input id="nu-pw" type={showPw ? "text" : "password"} required minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="อย่างน้อย 6 ตัว"
              autoComplete="new-password" className="wt-input" style={{ paddingRight: "2.75rem" }} />
            <button type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"} aria-pressed={showPw}
              className="wt-icon-btn wt-icon-btn--sm absolute top-1/2 -translate-y-1/2 right-1">
              {showPw ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            </button>
          </div>
        </div>
        <div>
          <span id="nu-role-label" className="wt-label">สิทธิ์</span>
          <SingleSelect ariaLabel="สิทธิ์" value={role} onChange={v => setRole(v as "admin" | "user")} style={{ minWidth: 150 }} options={roleOptions(14)} />
        </div>
        <button type="submit" disabled={creating} aria-busy={creating} className="wt-btn wt-btn--primary">
          {creating ? <LoaderCircle size={16} aria-hidden className="animate-spin" /> : <Plus size={16} aria-hidden />} สร้างบัญชี
        </button>
      </form>

      {/* List */}
      <div className="mt-4">
        {loading && (
          <p role="status" className="flex items-center gap-2" style={{ fontSize: "var(--wt-text-sm)", color: "var(--wt-muted)" }}>
            <LoaderCircle size={16} aria-hidden className="animate-spin" /> กำลังโหลด...
          </p>
        )}
        {!loading && (
          <ul className="space-y-2">
            {users.map(u => {
              const self = u.id === user?.id;
              const admin = u.role === "admin";
              return (
                <ListRow key={u.id} dim={!u.active} infoMin={220} actions={<>
                  <Switch checked={u.active} disabled={self} label={`เปิดใช้งานบัญชี ${u.email}`}
                    title={self ? "เปลี่ยนสถานะตัวเองไม่ได้" : undefined} onChange={on => setUserActive(u.id, on)} />
                  <SingleSelect compact disabled={self} ariaLabel={`สิทธิ์ของ ${u.email}`} style={{ flexShrink: 0 }}
                    value={u.role} onChange={v => setUserRole(u.id, v as "admin" | "user")} options={roleOptions(13)} />
                  <button type="button" onClick={() => removeUser(u.id, u.email)} disabled={self} aria-label={`ลบ ${u.email}`}
                    title={self ? "ลบบัญชีตัวเองไม่ได้" : undefined} className="wt-icon-btn wt-icon-btn--sm wt-icon-btn--danger">
                    <Trash2 size={16} aria-hidden />
                  </button>
                </>}>
                  <span className={admin ? "wt-icon-tile" : "wt-icon-tile wt-icon-tile--muted"}>
                    {admin ? <ShieldCheck size={18} aria-hidden /> : <UserIcon size={18} aria-hidden />}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 min-w-0" style={{ fontSize: "var(--wt-text-base)", fontWeight: 700, color: "var(--wt-text)" }}>
                      <span className="truncate" title={u.email}>{u.email}</span>
                      {self && <span className="shrink-0" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)", fontWeight: 600 }}>(คุณ)</span>}
                      {!u.active && <InactiveTag />}
                    </p>
                    <p style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)", marginTop: 2 }}>
                      {admin ? "แอดมิน" : "ผู้ใช้"} · {u.lastSignInAt
                        ? `เข้าใช้ล่าสุด ${new Date(u.lastSignInAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })}`
                        : "ยังไม่เคยเข้า"}
                    </p>
                  </div>
                </ListRow>
              );
            })}
          </ul>
        )}
        {!loading && users.length === 0 && !error && (
          <EmptyState emoji="👥" text="ยังไม่มีผู้ใช้" hint="สร้างบัญชีแรกด้วยฟอร์มด้านบน" />
        )}
      </div>
    </SettingsCard>
  );
}
