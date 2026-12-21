"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard, Kanban, NotebookPen, BarChart3, Layers,
  Sun, Moon, Menu, X, Settings, ChevronDown, User, LogOut,
  SlidersHorizontal, Tag, Bookmark, FolderOpen, Database, Users, CalendarDays, CircleCheck,
  type LucideIcon,
} from "lucide-react";
import { useData } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import { readableOn } from "@/lib/color";
import { useMenuFocus } from "@/lib/useMenuFocus";
import { useEscapeLayer } from "@/lib/useEscapeLayer";

// ── เมนูหลักด้านซ้าย ──
// อยากเพิ่ม/แก้/ลบเมนู: แก้ที่ array นี้ (href = ที่อยู่หน้า, label = ข้อความ, icon = ไอคอนจาก lucide-react)
// ถ้าเพิ่มเมนูใหม่ ต้องสร้างหน้าใน src/app/<ชื่อ>/page.tsx ให้ตรงกับ href ด้วย
// สไตล์เมนูอยู่ที่ .wt-nav-item ใน src/styles/theme.css (ดู design-system/taskflow/MASTER.md)
type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard",     label: "ภาพรวม",         icon: LayoutDashboard },
  { href: "/kanban",        label: "Kanban",          icon: Kanban },
  { href: "/log",           label: "บันทึกรายวัน",   icon: NotebookPen },
  { href: "/reports",       label: "รายงาน",          icon: BarChart3 },
  { href: "/project-tasks", label: "งานตามโปรเจกต์", icon: Layers },
];

// ── เมนูย่อยใต้ "ตั้งค่า" ── (ADMIN_SETTINGS_ITEM = เมนูที่เห็นเฉพาะแอดมิน)
const SETTINGS_ITEMS: NavItem[] = [
  { href: "/settings/profile",    label: "โปรไฟล์",  icon: User },
  { href: "/settings/general",    label: "ทั่วไป",   icon: SlidersHorizontal },
  { href: "/settings/categories", label: "หมวดหมู่", icon: Tag },
  { href: "/settings/tags",       label: "แท็ก",     icon: Bookmark },
  { href: "/settings/projects",   label: "โปรเจกต์", icon: FolderOpen },
  { href: "/settings/data",       label: "ข้อมูล",   icon: Database },
];

const ADMIN_SETTINGS_ITEM: NavItem = { href: "/settings/users", label: "ผู้ใช้งาน", icon: Users };

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { tasks, settings } = useData();
  const { isAdmin, user, signOut } = useAuth();
  const settingsItems = isAdmin ? [...SETTINGS_ITEMS, ADMIN_SETTINGS_ITEM] : SETTINGS_ITEMS;
  const { resolvedTheme, setTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const accountBtnRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useMenuFocus<HTMLDivElement>(menuOpen, () => setMenuOpen(false), () => accountBtnRef.current);
  const openNavBtnRef = useRef<HTMLButtonElement>(null);
  const closeNavBtnRef = useRef<HTMLButtonElement>(null);

  // เมนูซ้ายบนจอเล็ก (drawer): เปิดแล้วโฟกัสปุ่มปิด, Esc/ปุ่ม X ปิดแล้วโฟกัสกลับปุ่มเปิดเมนู
  // (คืนโฟกัสใน effect เพราะปุ่มเปิดเมนูอยู่ในส่วนที่ inert ตอน drawer เปิด — ต้องรอให้ปิดก่อนถึงโฟกัสได้)
  const returnNavFocus = useRef(false);
  useEffect(() => {
    if (sidebarOpen) closeNavBtnRef.current?.focus({ preventScroll: true });
    else if (returnNavFocus.current) { returnNavFocus.current = false; openNavBtnRef.current?.focus(); }
  }, [sidebarOpen]);
  const closeSidebar = () => { returnNavFocus.current = true; setSidebarOpen(false); };
  useEscapeLayer(sidebarOpen, closeSidebar);
  // ขยายจอจนเป็น desktop ขณะ drawer เปิด → ปิด drawer (ไม่งั้นเนื้อหาจะค้างเป็น inert)
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => { if (mq.matches) setSidebarOpen(false); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    // คลิกนอกเมนู = ปิด (Esc / Tab / ลูกศร: useMenuFocus)
    const onDown = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  const isDark = resolvedTheme === "dark";
  const onSettings = pathname.startsWith("/settings");
  const settingsExpanded = settingsOpen || onSettings;
  const activeSettings = settingsItems.find(s => pathname.startsWith(s.href));
  const currentNav: { label: string; icon: LucideIcon } = onSettings
    ? { label: `ตั้งค่า · ${activeSettings?.label ?? ""}`, icon: Settings }
    : (NAV_ITEMS.find(n => n.href === pathname) ?? NAV_ITEMS[0]);
  const CurrentIcon = currentNav.icon;
  // ไม่นับงานที่ยกเลิก (กรองแค่ตอนแสดงผล) — ให้ตรงกับหน้าภาพรวม
  const activeTasks = tasks.filter(t => !t.cancelledAt);
  const doneTasks = activeTasks.filter(t => t.status === "done").length;
  const donePct = activeTasks.length > 0 ? Math.round((doneTasks / activeTasks.length) * 100) : 0;
  const initial = (settings.displayName.trim()[0] ?? "?").toUpperCase();
  const initialInk = readableOn(settings.avatarColor);

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--wt-page)", fontFamily: "var(--wt-font)" }}>
      {/* ลิงก์แรกเมื่อกด Tab: ข้ามเมนูซ้ายไปที่เนื้อหาเลย (มองไม่เห็นจนกว่าจะได้โฟกัสจากคีย์บอร์ด) */}
      <a href="#main-content" className="wt-skip-link">ข้ามไปเนื้อหาหลัก</a>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 lg:hidden" style={{ background: "var(--wt-scrim)", backdropFilter: "blur(4px)" }}
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        // ปิดอยู่บนจอเล็ก = invisible ด้วย → ลิงก์ที่เลื่อนออกนอกจอจะไม่โดน Tab
        // ตอนปิด: visibility อยู่ใน transition (ซ่อนหลัง slide จบ) · ตอนเปิด: เห็นทันที (โฟกัสปุ่มปิดได้เลย)
        className={`fixed lg:relative z-30 h-full flex flex-col duration-300 shrink-0 ${sidebarOpen ? "translate-x-0 visible transition-transform" : "-translate-x-full invisible lg:translate-x-0 lg:visible transition-[transform,visibility]"}`}
        style={{ width: 232, background: "var(--wt-card)", borderRight: "1px solid var(--wt-border)" }}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-5 pt-6 pb-5">
          <Logo iconSize={30} />
          <button ref={closeNavBtnRef} onClick={closeSidebar} aria-label="ปิดเมนู" className="wt-icon-btn lg:hidden">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Nav */}
        <nav aria-label="เมนูหลัก" className="flex-1 min-h-0 overflow-y-auto px-3 space-y-1" style={{ scrollbarWidth: "thin", scrollbarColor: "var(--wt-border) transparent" }}>
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setSidebarOpen(false)}
              aria-current={href === pathname ? "page" : undefined} className="wt-nav-item">
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}

          {/* Settings group */}
          <div className="pt-1">
            <button onClick={() => setSettingsOpen(o => !o)} aria-expanded={settingsExpanded} className="wt-nav-item"
              style={onSettings ? { fontWeight: 800 } : undefined}>
              <Settings size={18} aria-hidden="true" />
              <span>ตั้งค่า</span>
              <ChevronDown size={16} aria-hidden="true" className="ml-auto"
                style={{ transform: settingsExpanded ? "rotate(180deg)" : "none", transition: "transform var(--wt-dur) var(--wt-ease)" }} />
            </button>
            {settingsExpanded && (
              <div className="mt-1 space-y-0.5" style={{ paddingLeft: 12 }}>
                {settingsItems.map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} onClick={() => setSidebarOpen(false)}
                    aria-current={href === pathname ? "page" : undefined} className="wt-nav-item wt-nav-item--sub">
                    <Icon size={16} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Progress summary */}
        <div className="px-4 pb-5 pt-3 shrink-0">
          <div className="p-4" style={{ background: "var(--wt-soft2)", border: "1px solid var(--wt-border)", borderRadius: "var(--wt-r-lg)" }}>
            <p style={{ fontSize: "var(--wt-text-xs)", fontWeight: 700, color: "var(--wt-muted)" }}>งานทั้งหมด</p>
            <p style={{ fontSize: "var(--wt-text-xl)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.15 }}>{activeTasks.length}</p>
            <div className="h-1.5 rounded-full overflow-hidden mt-2.5" style={{ background: "var(--wt-border)" }}
              role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={donePct} aria-label="สัดส่วนงานที่เสร็จแล้ว">
              <div className="h-full rounded-full" style={{ width: `${donePct}%`, background: "var(--wt-done)", transition: "width var(--wt-dur-slow) var(--wt-ease)" }} />
            </div>
            <p className="flex items-center gap-1.5 mt-2" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)", fontWeight: 600 }}>
              <CircleCheck size={13} aria-hidden="true" style={{ color: "var(--wt-done)" }} />
              เสร็จแล้ว {doneTasks} งาน
            </p>
          </div>
        </div>
      </aside>

      {/* Main */}
      {/* inert ตอน drawer เปิด: Tab ไม่หลุดไปปุ่มที่อยู่หลังฉากมืด */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden" inert={sidebarOpen}>
        {/* Header */}
        <header className="flex items-center gap-3 px-4 lg:px-5 shrink-0"
          style={{ minHeight: 64, background: "var(--wt-card)", borderBottom: "1px solid var(--wt-border)" }}>
          <button ref={openNavBtnRef} onClick={() => setSidebarOpen(true)} aria-label="เปิดเมนู" aria-expanded={sidebarOpen} className="wt-icon-btn lg:hidden">
            <Menu size={20} aria-hidden="true" />
          </button>

          <div className="flex items-center gap-3 min-w-0">
            <span className="flex items-center justify-center shrink-0"
              style={{ width: 36, height: 36, borderRadius: "var(--wt-r-md)", background: "var(--wt-brand-soft)", color: "var(--wt-brand-ink)" }}>
              <CurrentIcon size={18} aria-hidden="true" />
            </span>
            <h1 className="truncate" style={{ fontSize: "var(--wt-text-md)", fontWeight: 800, color: "var(--wt-text)", lineHeight: 1.3 }}>{currentNav.label}</h1>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"} className="wt-icon-btn">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="hidden sm:flex items-center gap-2 px-3"
              style={{ height: 40, borderRadius: "var(--wt-r-md)", background: "var(--wt-soft2)", color: "var(--wt-brand-ink)" }}>
              <CalendarDays size={16} aria-hidden="true" />
              <span style={{ fontSize: "var(--wt-text-sm)", fontWeight: 700 }}>
                {new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short" })}
              </span>
            </div>
            <div className="relative" ref={menuRef}>
              <button ref={accountBtnRef} onClick={() => setMenuOpen(o => !o)} aria-label="เมนูบัญชี" aria-haspopup="menu" aria-expanded={menuOpen}
                className="flex items-center justify-center size-10 pointer-coarse:size-11"
                style={{ borderRadius: "var(--wt-r-full)", background: settings.avatarColor }}>
                <span style={{ fontSize: "var(--wt-text-base)", fontWeight: 800, color: initialInk }}>{initial}</span>
              </button>

              {menuOpen && (
                <div ref={accountMenuRef} role="menu" aria-label="เมนูบัญชี" className="wt-popover absolute right-0 mt-2 overflow-hidden" style={{ width: 232, zIndex: 40 }}>
                  <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--wt-border)" }}>
                    <span className="flex items-center justify-center shrink-0"
                      style={{ width: 36, height: 36, borderRadius: "var(--wt-r-full)", background: settings.avatarColor }}>
                      <span style={{ fontSize: "var(--wt-text-base)", fontWeight: 800, color: initialInk }}>{initial}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="truncate" style={{ fontSize: "var(--wt-text-base)", fontWeight: 800, color: "var(--wt-text)" }}>{settings.displayName || "ผู้ใช้"}</p>
                      <p className="truncate" style={{ fontSize: "var(--wt-text-xs)", color: "var(--wt-muted)" }}>{user?.email ?? ""}</p>
                    </div>
                  </div>
                  <div className="py-1">
                    <Link href="/settings/profile" role="menuitem" onClick={() => setMenuOpen(false)} className="wt-menu-item">
                      <User size={16} aria-hidden="true" style={{ color: "var(--wt-muted)" }} />
                      โปรไฟล์
                    </Link>
                    <button role="menuitem" onClick={() => { setMenuOpen(false); signOut(); }} className="wt-menu-item wt-menu-item--danger">
                      <LogOut size={16} aria-hidden="true" />
                      ออกจากระบบ
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        {/* relative: ให้ element ที่ position:absolute ข้างใน (เช่น .sr-only) อ้างอิง main
            ไม่งั้นจะไปอ้างอิงทั้งหน้าแล้วดันความสูง document จนหน้าต่างทั้งบานเลื่อนได้ */}
        <main id="main-content" tabIndex={-1} className="relative flex-1 overflow-y-auto p-4 lg:p-5" style={{ scrollbarWidth: "thin", scrollbarColor: "var(--wt-border) transparent" }}>
          {children}
        </main>
      </div>
    </div>
  );
}
