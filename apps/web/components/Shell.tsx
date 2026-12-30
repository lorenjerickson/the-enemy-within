"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getAccessToken } from "@auth0/nextjs-auth0";
import { live, type Live, type LiveState } from "@wanderlust/client";
import type { WatchInvite } from "@wanderlust/contracts";
import {
  AppBar, Button, ConnectionStatus, Icon, IconButton, NavHeader, NavItem, PageHeader, SideNav, StatusBar, Tabs, cx,
} from "@wanderlust/ui";
import { currentItem, destinations, type Item } from "../lib/nav";

// The shell's moving parts (U2): one live connection per page for the bell and the status bar, the current place
// for the status bar, and the secondary navigation's items for the mobile menu.

type Area = { label: string; title: string; items: Item[]; back?: { label: string; href: string } };
type ShellState = { conn: Live | null; area: Area | null; setArea: (a: Area | null) => void; menu: boolean; setMenu: (open: boolean) => void };
const ShellContext = createContext<ShellState>({ conn: null, area: null, setArea: () => {}, menu: false, setMenu: () => {} });

export function ShellProvider({ liveUrl, children }: { liveUrl: string; children: ReactNode }) {
  const [conn, setConn] = useState<Live | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const c = live({ baseUrl: liveUrl, token: () => getAccessToken().catch(() => null) });
    setConn(c);
    return () => c.close();
  }, [liveUrl]);
  const path = usePathname();
  useEffect(() => setMenu(false), [path]);
  const value = useMemo(() => ({ conn, area, setArea, menu, setMenu }), [conn, area, menu]);
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** The app bar: Home, Setup and Worlds as the person's roles allow (Q1, Q2), the bell, and the account menu. */
export function ShellAppBar({ name, email, roles }: { name: string; email: string; roles: string[] }) {
  const path = usePathname();
  const { setMenu, area } = useContext(ShellContext);
  return (
    <AppBar
      link={Link}
      destinations={destinations(roles, path)}
      context={area?.back && (
        // W1 (Figma "Top bar / Desktop"): the switcher names where you are and opens the list to switch from.
        <Link href={area.back.href} aria-label={`${area.title}: switch (${area.back.label})`} className="hidden items-center gap-1.5 rounded-[6px] border border-line-subtle bg-surface-2 px-2.5 py-1.5 text-small text-fg-secondary no-underline hover:text-fg md:flex">
          <span className="max-w-[24rem] truncate">{area.title}</span><Icon name="chevD" />
        </Link>
      )}
      start={<span className="md:hidden"><IconButton icon="menu" label="Menu" onClick={() => setMenu(true)} /></span>}
      end={
        <>
          <Bell />
          <details className="relative">
            <summary className="grid size-8 cursor-pointer list-none place-items-center rounded-full bg-amber-tint text-label text-amber [&::-webkit-details-marker]:hidden" aria-label="Your account">
              {initials(name)}
            </summary>
            <div className="absolute right-0 z-30 mt-2 flex w-60 flex-col gap-2 rounded-[8px] border border-line bg-surface-2 p-3 text-body">
              <span className="text-body-strong text-fg">{name}</span>
              <span className="truncate text-small text-fg-muted">{email}</span>
              <a href="/auth/logout" className="text-label text-amber no-underline">Sign out</a>
            </div>
          </details>
        </>
      }
    />
  );
}

/** The bell (Q4): runs a GM has let this account watch, asked about at once; nothing moves the person without asking. */
function Bell() {
  const { conn } = useContext(ShellContext);
  const [invites, setInvites] = useState<WatchInvite[]>([]);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (!conn) return;
    return conn.onInvited((i) => {
      setInvites((xs) => [...xs.filter((x) => x.runId !== i.runId), i]);
      setOpen(true);
    });
  }, [conn]);
  const drop = (runId: string) => setInvites((xs) => xs.filter((x) => x.runId !== runId));
  return (
    <div className="relative">
      <IconButton icon="bell" label={invites.length ? `Notifications, ${invites.length} new` : "Notifications"} onClick={() => setOpen(!open)} aria-expanded={open} />
      {invites.length > 0 && <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 size-2 rounded-full bg-amber" />}
      {open && (
        <div role="status" className="absolute right-0 z-30 mt-2 flex w-80 flex-col gap-3 rounded-[8px] border border-line bg-surface-2 p-3">
          {invites.length === 0 && <span className="text-small text-fg-muted">Nothing new.</span>}
          {invites.map((i) => (
            <div key={i.runId} className="flex flex-col gap-2">
              <span className="text-body">{i.by} let you watch <strong>{i.runName}</strong>.</span>
              <span className="flex gap-2">
                <Button kind="primary" onClick={() => (drop(i.runId), setOpen(false), router.push(`/play/${i.worldId}/${i.campaignId}/${i.runId}`))}>Watch now</Button>
                <Button kind="ghost" onClick={() => (drop(i.runId), router.refresh())}>Later</Button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The status bar (Q5): the live connection and its round trip, pinged every 10 s; where you are on the right. */
export function ShellStatusBar() {
  const { conn, area } = useContext(ShellContext);
  const path = usePathname();
  const [state, setState] = useState<LiveState>("reconnecting");
  const [samples, setSamples] = useState<{ at: number; ms: number }[]>([]);
  useEffect(() => {
    if (!conn) return;
    const stop = conn.onState(setState);
    const measure = async () => {
      const ms = await conn.ping();
      if (ms == null) return;
      const now = Date.now();
      setSamples((xs) => [...xs.filter((x) => now - x.at < 60_000), { at: now, ms }]);
    };
    const first = setTimeout(measure, 1000), every = setInterval(measure, 10_000);
    return () => (stop(), clearTimeout(first), clearInterval(every));
  }, [conn]);
  const last = samples.at(-1)?.ms ?? null;
  const average = samples.length ? Math.round(samples.reduce((n, x) => n + x.ms, 0) / samples.length) : null;
  const here = area ? [area.title, currentItem(area.items, path)?.label].filter(Boolean).join(" · ") : "";
  return <StatusBar start={<ConnectionStatus state={state} ms={last} average={average} />} end={here} />;
}

/** W1–W2: whether a path is one of these, where `*` stands for any one segment ("/worlds/w/maps/*"). */
export function onPath(patterns: string[] | undefined, path: string): boolean {
  if (!patterns) return false;
  const at = path.split("/");
  return patterns.some((p) => {
    const want = p.split("/");
    return want.length === at.length && want.every((seg, i) => seg === "*" || seg === at[i]);
  });
}

/** A level's secondary navigation (desktop), and its items for the mobile menu; the current item from the URL. */
/** What isn't there on these pages: a map being made has the whole view, with only what makes it (Loren's Contextual and Focused). */
export function NotOn({ paths, children }: { paths: string[]; children: ReactNode }) { return onPath(paths, usePathname()) ? null : children; }

export function AreaNav({ label, title, subtitle, back, items, counts, tags, hideOn }: Area & { subtitle?: string; counts?: Record<string, number>; tags?: Record<string, string>; hideOn?: string[] }) {
  const path = usePathname();
  const { setArea } = useContext(ShellContext);
  useEffect(() => {
    setArea({ label, title, items, back });
    return () => setArea(null);
  }, [label, title, back?.href]); // eslint-disable-line react-hooks/exhaustive-deps
  // W1–W2: the spine's views (World home, a new location, Location) are laid out by themselves in Figma, without
  // the navigation; the area is still set.
  if (onPath(hideOn, path)) return null;
  const current = currentItem(items, path);
  return (
    <SideNav label={label} header={<NavHeader link={Link} title={title} subtitle={subtitle} back={back} />}>
      {items.map((i) => <NavItem key={i.key} link={Link} label={i.label} href={i.href} icon={i.icon} count={counts?.[i.key]} tag={tags?.[i.key]} current={i === current} />)}
    </SideNav>
  );
}

/**
 * The page header over a level's pages: the place as breadcrumb, the current item as title, its tabs, and the
 * level's actions (Rename, Versions); the tools panel's button.
 */
export function AreaHeader({ crumbs, items, fallback, actions, hideOn }: { crumbs: ReactNode; items: Item[]; fallback: string; actions?: ReactNode; hideOn?: string[] }) {
  const path = usePathname();
  if (onPath(hideOn, path)) return null;
  const current = currentItem(items, path);
  const tabs = current?.tabs;
  return (
    <PageHeader crumbs={crumbs} title={current?.label ?? fallback} actions={<>{actions}<ToolsButton /></>}>
      {tabs && tabs.length > 1 && <Tabs label={current!.label} link={Link} tabs={tabs.map((t) => ({ ...t, active: path === t.href || path.startsWith(`${t.href}/`) }))} />}
    </PageHeader>
  );
}

// The contextual tools panel (U2: the slot, empty until an area fills it), open or closed per browser.
const TOOLS_KEY = "wl.tools";
const ToolsContext = createContext<{ open: boolean; toggle: () => void }>({ open: false, toggle: () => {} });

function ToolsButton() {
  const { open, toggle } = useContext(ToolsContext);
  return <IconButton icon="panel" label={open ? "Hide tools" : "Show tools"} aria-pressed={open} onClick={toggle} />;
}

/** A level's body: its navigation, its main column, and the tools panel (a bottom sheet below 768 px). */
export function AreaBody({ nav, children, tools, spineOn, flushOn }: {
  nav?: ReactNode; children: ReactNode; tools?: ReactNode;
  /** W2: views laid out with Figma's 48 px margins (the spine's), and views whose map fills the area edge to edge. */
  spineOn?: string[]; flushOn?: string[];
}) {
  const path = usePathname();
  const layout = onPath(spineOn, path) ? "flex flex-col gap-5 px-4 pt-4 pb-6 md:px-12 md:pt-11"
    : onPath(flushOn, path) ? "flex h-full flex-col"
    : "flex flex-col gap-5 px-4 pt-4 pb-6 md:px-7 md:pt-5";
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(localStorage.getItem(TOOLS_KEY) === "open"), []);
  const toggle = () => setOpen((o) => (localStorage.setItem(TOOLS_KEY, o ? "closed" : "open"), !o));
  return (
    <ToolsContext.Provider value={{ open, toggle }}>
      {nav}
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className={layout}>{children}</div>
      </div>
      {open && (
        <aside aria-label="Tools" className="fixed inset-x-0 bottom-0 z-20 flex max-h-[60dvh] flex-col gap-3 rounded-t-[12px] border-t border-line bg-surface-1 p-4 md:static md:max-h-none md:w-[300px] md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:border-line-subtle">
          <div className="flex items-start justify-between">
            <span className="flex flex-col"><span className="text-heading text-fg">Tools</span><span className="text-small text-fg-muted">For this page</span></span>
            <IconButton icon="x" label="Hide tools" onClick={toggle} />
          </div>
          {tools ?? <span className="text-small text-fg-muted">Nothing here yet.</span>}
        </aside>
      )}
    </ToolsContext.Provider>
  );
}

/** The mobile menu, drilled up (Figma): the main destinations, then the current place's navigation. */
export function MobileMenu({ roles }: { roles: string[] }) {
  const { menu, setMenu, area } = useContext(ShellContext);
  const path = usePathname();
  if (!menu) return null;
  const current = area ? currentItem(area.items, path) : undefined;
  return (
    <div className="fixed inset-0 z-40 flex md:hidden">
      <nav aria-label="Menu" className="flex w-80 max-w-[85vw] flex-col gap-1 overflow-y-auto bg-surface-1 p-3">
        <div className="flex items-center justify-between pb-2">
          <span className="text-title text-fg">Menu</span>
          <IconButton icon="x" label="Close the menu" onClick={() => setMenu(false)} />
        </div>
        {destinations(roles, path).map((d) => <NavItem key={d.href} link={Link} label={d.label} href={d.href} current={d.current && !area} />)}
        {area && (
          <>
            <div className={cx("mt-3 border-t border-line-subtle pt-3")}>
              <NavHeader link={Link} title={area.title} back={area.back} />
            </div>
            {area.items.map((i) => <NavItem key={i.key} link={Link} label={i.label} href={i.href} icon={i.icon} current={i === current} />)}
          </>
        )}
      </nav>
      <button type="button" aria-label="Close the menu" className="flex-1 border-0 bg-scrim/70 p-0" onClick={() => setMenu(false)} />
    </div>
  );
}

export { Icon };
