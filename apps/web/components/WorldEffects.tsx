"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ScopeRef } from "@wanderlust/contracts";
import { addEffect, addEffectLayer, changeEffect, dropEffectLayer, removeEffect } from "../app/effects-actions";
import type { EffectLayer } from "@wanderlust/vfx/visual-effect";
import type { Blocker, Fx, Patch, Sound } from "../lib/effects";
import { uploadFile } from "../lib/upload";
import { EffectDesigner, type Keeper } from "./EffectDesigner";
import { useTokenSpace } from "./SystemLists";

type Answer = { ok: true } | { ok: false; message: string };
/** The effects a world has, or a campaign, with what they can block and play. */
export type Effects = { effects: Fx[]; blockers: Blocker[]; sounds: Sound[]; /** The enum that says what can be blocked, as a line on a map names it. */ blocking: string; /** What the system that some come with is called. */ system?: string };
/** What the designer needs for them: each change shows at once, and is saved after the one before it. */
export function useWorldEffects({ scope, effects, blockers, sounds, system }: Effects & { scope: ScopeRef }) {
  const router = useRouter(), { unit } = useTokenSpace(), [all, setAll] = useState(effects), [trouble, say] = useState(""), [more, setMore] = useState<Sound[]>([]);
  const last = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0), newest = useRef(effects), [saving, setSaving] = useState(false), queued = useRef(new Map<string, Patch & Partial<EffectLayer>>());
  newest.current = effects;
  // What the world has now, once nothing that was changed here is still on its way there.
  useEffect(() => { if (!waiting.current) setAll(effects); }, [effects]);
  /** After whatever is being saved, so that one change never undoes another. */
  const save = <T extends Answer>(what: () => Promise<T>): Promise<T | { ok: false; message: string }> => {
    waiting.current++;
    setSaving(true);
    const r = last.current.then(what).catch(() => ({ ok: false as const, message: "It wasn’t saved. Check your connection, then try again." })).then((r) => {
      waiting.current--;
      say(r.ok ? "" : r.message);
      if (!r.ok) setAll(newest.current);
      if (!waiting.current) { setSaving(false); router.refresh(); }
      return r;
    });
    last.current = r;
    return r;
  };
  /** What's changed about one while an earlier change is being saved goes together. */
  const change = (id: string, p: Patch & Partial<EffectLayer>) => {
    const had = queued.current.get(id);
    if (had) return void Object.assign(had, p);
    queued.current.set(id, { ...p });
    void save(() => { const all = queued.current.get(id)!; queued.current.delete(id); return changeEffect(scope, id, all); });
  };
  useEffect(() => {
    if (!saving) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);
  const show = (id: string, to: (fx: Fx) => Fx) => setAll((a) => a.map((x) => (x.id === id ? to(x) : x)));
  const keeper: Keeper = {
    add: async (start) => {
      const r = await save(() => addEffect(scope, start));
      if (!r.ok) return undefined;
      const { id, layers } = r.value;
      setAll((a) => [...a, { ...(start.look ?? { intensity: 1, fallOff: start.kind === "audio" ? 0.5 : 0.4, media: "", volume: 0.8, loops: true, blocks: [], blockedBy: [] }), id, name: start.name, kind: start.kind, layers: start.layers.map((l, i) => ({ ...l, id: layers[i]! })), usedBy: [], system: undefined }]);
      return id;
    },
    change: (id, p) => { show(id, (x) => ({ ...x, ...p })); change(id, p); },
    addLayer: async (id, l) => { const r = await save(() => addEffectLayer(scope, id, l)); if (!r.ok) return undefined; show(id, (x) => ({ ...x, layers: [...x.layers.filter((y) => y.id !== r.value), { ...l, id: r.value }] })); return r.value; },
    changeLayer: (id, layer, p) => { show(id, (x) => ({ ...x, layers: x.layers.map((l) => (l.id === layer ? { ...l, ...p } : l)) })); change(layer, p); },
    dropLayer: (id, layer) => { show(id, (x) => ({ ...x, layers: x.layers.filter((l) => l.id !== layer) })); void save(() => dropEffectLayer(scope, id, layer)); },
    remove: async (id) => { const r = await save(() => removeEffect(scope, id)); if (!r.ok) return r.message; setAll((a) => a.filter((x) => x.id !== id)); },
    upload: async (id, file, progress) => {
      const r = await uploadFile(scope.worldId, file, "other", progress);
      if (!r.ok) return r.message;
      setMore((m) => [...m, { id: r.value.id, name: r.value.name, url: r.value.url }]);
      keeper.change(id, { media: r.value.id });
    },
  };
  return { effects: all, blockers, sounds:[...sounds, ...more.filter((m) => !sounds.some((s) => s.id === m.id))], unit, keeper, from: system, trouble, saving, place: scope.campaignId ? "campaign" as const : "world" as const };
}
/** The designer on a world's page, or a campaign's. */
export function WorldEffects({ here, first, fresh, ...its }: Effects & { scope: ScopeRef; here: string; first?: string; fresh: boolean }) {
  return <EffectDesigner {...useWorldEffects(its)} first={first} fresh={fresh} opened={(id) => window.history.replaceState(null, "", id ? `${here}/${id}` : here)} />;
}
