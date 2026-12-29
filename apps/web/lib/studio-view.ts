import type { Viewport } from "@xyflow/react";
import type { Diagram } from "@wanderlust/contracts";
import { groups, rulesView } from "./diagram";

export type StudioView = {
  rules: boolean | "all";
  selected: string;
  /** The rule the canvas is on: what's chosen may not be connected to it yet. */
  rule?: string;
  tab: number;
  collapsed?: string[];
  viewport?: Viewport;
};

/** Opens every part of an entity, or closes them all: closes when any is open. */
export function toggleAll(collapsed: string[], id: string): string[] {
  const all = [...groups, "Starts"].map((g) => sectionKey(id, g)), rest = collapsed.filter((k) => !all.includes(k));
  return all.every((k) => collapsed.includes(k)) ? rest : [...rest, ...all];
}
export function sectionKey(id: string, group: string) {
  return group + ":" + id;
}

export function toggleSection(keys: string[], key: string) {
  return keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key];
}

function key(systemId: string) {
  return "wanderlust:studio:view:v1:" + systemId;
}

export function readView(systemId: string) {
  try {
    return sessionStorage.getItem(key(systemId));
  } catch {
    return null;
  }
}

export function writeView(systemId: string, revision: number, { rules, selected, rule, tab, viewport, collapsed }: StudioView) {
  try {
    const camera = viewport && { x: viewport.x, y: viewport.y, zoom: viewport.zoom };
    sessionStorage.setItem(key(systemId), JSON.stringify({ revision, rules, selected, rule, tab, collapsed, viewport: camera }));
  } catch {
    // Storage may be disabled or full. The editor remains usable without it.
  }
}

export function restoreView(raw: string | null, doc: Diagram, revision: number): StudioView {
  const entity = doc.cards.find((c) => c.kind === "entity");
  const fallback: StudioView = { rules: false, selected: entity?.id ?? "", tab: 0 };
  if (!raw) return fallback;
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (!value || ![false, true, "all"].includes(value.rules)) return fallback;
  const tab = [0, 1, 2, 3].includes(value.tab) ? value.tab : 0;
  // What was chosen may have been removed since: the rule it was on is still the one to show.
  const rule = value.rules === true ? doc.cards.find((c) => c.rule && c.id === value.rule)?.id : undefined;
  if (rule && !doc.cards.some((c) => c.id === value.selected)) value.selected = rule;
  const card = doc.cards.find((c) => c.id === value.selected);
  // Nothing chosen is a choice too, except that a rule is known by what's chosen on it.
  const visible = value.selected === "" ? value.rules !== true : card && (value.rules === "all" || (value.rules
    ? rulesView(doc, card.id).cards.some((c) => c.id === card.id)
    : card.kind !== "step"));
  if (!visible) {
    const handler = doc.cards.find((c) => c.rule);
    if (value.rules && handler) return { rules: value.rules, selected: handler.id, tab };
    if (value.rules === "all" && entity) return { rules: "all", selected: entity.id, tab };
    return { ...fallback, tab };
  }
  const view: StudioView = { rules: value.rules, selected: value.selected, tab };
  if (rule && rulesView(doc, rule).cards.some((c) => c.id === value.selected)) view.rule = rule;
  if (Array.isArray(value.collapsed)) {
    const valid = new Set(doc.cards.filter((c) => c.kind !== "step")
      .flatMap((c) => (c.kind === "enum" ? ["Values"] : [...groups, "Starts"]).map((g) => sectionKey(c.id, g))));
    view.collapsed = [...new Set<unknown>(value.collapsed)]
      .filter((key): key is string => typeof key === "string" && valid.has(key));
  }
  const v = value.viewport;
  if (value.revision === revision && v && [v.x, v.y, v.zoom].every(Number.isFinite)
      && v.zoom >= 0.1 && v.zoom <= 2) {
    view.viewport = { x: v.x, y: v.y, zoom: v.zoom };
  }
  return view;
}
