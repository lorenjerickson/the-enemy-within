"use client";
import { useRouter } from "next/navigation";
import { GUIDE_COOKIE } from "../lib/guideCookie";

/** W1: hides the guide, or shows it again; the choice is kept for the next view (a year's cookie). */
export function GuideToggle({ show = false }: { show?: boolean }) {
  const router = useRouter();
  const set = () => {
    document.cookie = show ? `${GUIDE_COOKIE}=; path=/; max-age=0; samesite=lax` : `${GUIDE_COOKIE}=hidden; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  if (show) return <button type="button" onClick={set} className="cursor-pointer rounded-[6px] border border-line bg-surface-2 px-2 py-1.5 text-label text-fg-secondary [writing-mode:vertical-rl] hover:text-fg">Show guide</button>;
  return <button type="button" onClick={set} className="cursor-pointer border-0 bg-transparent p-0 text-label text-fg-secondary hover:text-fg">Hide guide</button>;
}
