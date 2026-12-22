"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";

export type NavGroup = { category: string; items: { label: string; href: string; icon: React.ReactNode }[] };

const dockItem = "flex flex-col items-center gap-0.5 min-w-16 px-3 py-1.5 rounded-full text-[10px] font-semibold cursor-pointer";
const pill = "bg-[var(--surface)] border border-[var(--line)]";
const on = "bg-[var(--ink)] text-[var(--ink-inv)]";
const off = "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--c-text)]";

/** Mobile dock link; highlights when its page is open. */
export function DockLink({ href, label, exact, children }: { href: string; label: string; exact?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const active = path === href || (!exact && path.startsWith(href + "/"));
  return (
    <Link href={href} className={`${dockItem} ${active ? on : "text-[var(--c-text)]"}`}>
      {children}
      <span>{label}</span>
    </Link>
  );
}

/** Light/night switch; the new theme sweeps in behind a curved edge (::view-transition-new(root) in globals.css). */
function setTheme(next: "light" | "dark") {
  const root = document.documentElement;
  if (root.dataset.theme === next) return;
  const apply = () => {
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) apply();
  else document.startViewTransition(apply);
}

function ThemeSwitch({ className = "" }: { className?: string }) {
  // Which button is filled comes from CSS on <html data-theme>, so server and client render the same markup.
  const btn = `press w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors duration-200 ${off}`;
  return (
    <div className={`flex items-center gap-1 p-1 rounded-full ${pill} ${className}`}>
      <button type="button" onClick={() => setTheme("light")} aria-label="Light mode" className={`theme-light ${btn}`}>
        <Sun className="w-[18px] h-[18px]" strokeWidth={1.75} />
      </button>
      <button type="button" onClick={() => setTheme("dark")} aria-label="Night mode" className={`theme-dark ${btn}`}>
        <Moon className="w-[18px] h-[18px]" strokeWidth={1.75} />
      </button>
    </div>
  );
}

const lead = "0.45s cubic-bezier(0.34, 1.3, 0.64, 1)";
const trail = "0.65s cubic-bezier(0.65, 0, 0.35, 1)";

/**
 * Slides a pill onto the active link (aria-current) in the same container. The leading edge moves fast with a
 * small overshoot and the trailing edge follows slower, so the pill stretches and settles like a drop of water.
 */
function slidePill(pill: HTMLElement | null, animate: boolean) {
  const box = pill?.parentElement;
  if (!pill || !box) return;
  const target = box.querySelector<HTMLElement>("a[aria-current]");
  if (!target) {
    pill.style.opacity = "0";
    return;
  }
  const vertical = pill.dataset.axis === "y";
  const [start, end] = vertical ? (["top", "bottom"] as const) : (["left", "right"] as const);
  const a = vertical ? target.offsetTop : target.offsetLeft;
  const b = (vertical ? box.clientHeight - target.offsetHeight : box.clientWidth - target.offsetWidth) - a;
  const prev = parseFloat(pill.style[start]);
  // Already heading there (e.g. the page arrives mid-slide): leave the running animation alone.
  if (prev === a && parseFloat(pill.style[end]) === b && pill.style.opacity === "1") return;
  pill.style.transition = !animate || Number.isNaN(prev) ? "none" : a > prev ? `${end} ${lead}, ${start} ${trail}` : `${start} ${lead}, ${end} ${trail}`;
  pill.style[start] = `${a}px`;
  pill.style[end] = `${b}px`;
  pill.style.opacity = "1";
}

/** Clicked tab/icon pulses softly while its page loads; the highlight itself moves only once the page has changed. */
function Pending({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={`flex items-center ${pending ? "link-pending" : ""}`}>{children}</span>;
}

/** Logo top-left, section tabs in the top bar, icon rail for the open section (name on hover); slide-in drawer below md.
 *  `pinned` links sit in their own rail pill under the theme switch, outside every section. */
export function AppShell({
  home,
  nav,
  pinned,
  actions,
  dock,
  children,
}: {
  home: string;
  nav: NavGroup[];
  pinned?: NavGroup["items"];
  actions: React.ReactNode;
  dock?: React.ReactNode;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // Fixed-position tooltip so the rail can scroll on short screens without clipping it.
  const [tip, setTip] = useState<{ label: string; top: number; left: number } | null>(null);
  // The URL alone decides what is highlighted, so the pills slide when the new page arrives, not on click.
  const isOn = (href: string) => path === href || (href !== home && path.startsWith(href + "/"));
  const found = nav.findIndex((g) => g.items.some((item) => isOn(item.href)));
  // A page outside the menu keeps the home page's tab open; -1 (no section) when home is a pinned link.
  const activeTab = found >= 0 ? found : nav.findIndex((g) => g.items.some((item) => item.href === home));
  const tabPill = useRef<HTMLSpanElement>(null);
  const railPill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    slidePill(tabPill.current, true);
    slidePill(railPill.current, true);
  });
  useLayoutEffect(() => {
    const snap = () => {
      slidePill(tabPill.current, false);
      slidePill(railPill.current, false);
    };
    window.addEventListener("resize", snap);
    document.fonts?.ready.then(snap); // tab widths change once the web font loads
    return () => window.removeEventListener("resize", snap);
  }, []);
  const showTip = (label: string) => (e: React.SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2, left: r.right + 12 });
  };
  const railLink = (item: NavGroup["items"][number], activeClass: string) => (
    <Link
      key={item.href}
      href={item.href}
      aria-label={item.label}
      aria-current={isOn(item.href) ? "page" : undefined}
      onMouseEnter={showTip(item.label)}
      onFocus={showTip(item.label)}
      onMouseLeave={() => setTip(null)}
      onBlur={() => setTip(null)}
      onClick={() => setTip(null)}
      className={`press relative w-10 h-10 shrink-0 rounded-full flex items-center justify-center transition-colors duration-300 ${isOn(item.href) ? activeClass : off}`}
    >
      <Pending>{item.icon}</Pending>
    </Link>
  );
  const logo = (
    <Image src="/westeel-logo-cropped.png" alt="Westeel Buildings" width={100} height={38} className="h-6 md:h-7 w-auto object-contain" priority />
  );

  return (
    <div className="h-dvh overflow-hidden glass-canvas flex flex-col">
      <header className="h-16 md:h-[76px] shrink-0 flex items-center gap-3 px-3 md:px-5">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className={`${dock ? "hidden" : "md:hidden"} press w-10 h-10 rounded-full ${pill} flex items-center justify-center text-[var(--c-text)] cursor-pointer`}
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href={home} className="h-10 md:h-11 px-4 rounded-full bg-white border border-[var(--line)] flex items-center">
            {logo}
          </Link>
        </div>

        <nav aria-label="Sections" className="hidden md:flex flex-1 min-w-0 justify-center">
          <div className={`relative flex items-center gap-1 p-1 rounded-full ${pill} max-w-full overflow-x-auto`}>
            <span ref={tabPill} data-axis="x" aria-hidden className="tab-pill absolute top-1 bottom-1 rounded-full bg-[var(--ink)] opacity-0" />
            {nav.map((group, i) => (
              <Link
                key={group.category}
                href={group.items[0].href}
                aria-current={i === activeTab ? "true" : undefined}
                className={`press relative shrink-0 h-9 px-4 rounded-full flex items-center text-xs whitespace-nowrap transition-colors duration-300 ${
                  i === activeTab ? "text-[var(--ink-inv)]" : off
                }`}
              >
                <Pending>{group.category}</Pending>
              </Link>
            ))}
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-2 shrink-0">{actions}</div>
      </header>

      <div className="flex-1 min-h-0 flex gap-6 px-3 md:px-5">
        <div className="hidden md:flex flex-col items-center gap-3 self-start max-h-[calc(100%-1.25rem)] min-h-0 shrink-0">
          <ThemeSwitch className="flex-col" />
          {pinned && (
            <nav aria-label="Home" className={`w-[50px] flex flex-col items-center gap-1 py-1 rounded-full ${pill}`}>
              {pinned.map((item) => railLink(item, on))}
            </nav>
          )}
          {activeTab >= 0 && (
            <nav
              aria-label="Pages"
              onScroll={() => setTip(null)}
              className={`relative min-h-0 w-[50px] flex flex-col items-center gap-1 py-1 rounded-full ${pill} overflow-y-auto`}
            >
              <span ref={railPill} data-axis="y" aria-hidden className="tab-pill absolute left-1 right-1 rounded-full bg-[var(--ink)] opacity-0" />
              {nav[activeTab].items.map((item) => railLink(item, "text-[var(--ink-inv)]"))}
            </nav>
          )}
        </div>

        <main className={`flex-1 min-w-0 overflow-y-auto overflow-x-hidden space-y-4 md:space-y-6 ${dock ? "pb-24" : "pb-8"} md:pb-8`}>
          {children}
        </main>
      </div>

      {tip && (
        <div
          role="tooltip"
          style={{ top: tip.top, left: tip.left }}
          className={`rail-tip fixed z-50 -translate-y-1/2 pointer-events-none px-3 py-1.5 rounded-lg text-xs whitespace-nowrap ${on}`}
        >
          {tip.label}
        </div>
      )}

      {open && <div className="fixed inset-0 z-40 drawer-scrim md:hidden" onClick={() => setOpen(false)} />}
      <aside
        onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}
        className={`fixed inset-y-2 left-2 z-50 w-72 max-w-[85vw] rounded-3xl ${pill} shadow-xl flex flex-col transition-transform duration-300 md:hidden ${
          open ? "translate-x-0" : "-translate-x-[110%]"
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--line)] shrink-0">
          <span className="px-3 py-1.5 rounded-full bg-white">{logo}</span>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="p-2 -mr-2 text-[var(--muted)] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {(pinned ? [{ category: "", items: pinned }, ...nav] : nav).map((group) => (
            <div key={group.category} className="space-y-1">
              {group.category && <p className="px-3 pb-1 text-[11px] text-[var(--muted)]">{group.category}</p>}
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-3 rounded-2xl text-sm ${
                    isOn(item.href) ? on : "text-[var(--c-text)] hover:bg-[var(--hover)]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-[var(--line)] shrink-0">
          <ThemeSwitch className="w-fit" />
        </div>
      </aside>

      {dock && (
        <nav className={`md:hidden fixed bottom-3 inset-x-0 mx-auto w-fit z-30 dock-glass rounded-full p-1.5 flex items-center gap-1 ${pill}`}>
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className={`${dockItem} text-[var(--c-text)]`}>
            <Menu className="w-5 h-5" />
            <span>Menu</span>
          </button>
          {dock}
        </nav>
      )}
    </div>
  );
}
