/**
 * Lights, VFX, notes, controls and pings for the app (productization Phase 2, M-C): the shapes pages and play pass
 * about, with plain ids. Types only for now; play's thin wrappers over services.mapThings come in C4c.
 */
import type { LightKind, ControlEdge } from "@/lib/maps";
import type { VfxKind } from "@/lib/vfxDraw";

export interface LightSource {
  id: number;
  kind: LightKind;
  x: number; // grid units; cell centre = col + 0.5
  y: number;
  radius: number; // cells
  angle: number; // degrees, directional only
  spread: number; // degrees, directional only
  flicker: boolean;
  name: string;
  on: boolean; // switched on
}

/** A GM-only sticky note on the map. */
export interface MapNote {
  id: number;
  x: number;
  y: number;
  w: number; // width in grid cells
  h: number; // minimum height in grid cells (taller if the text needs it)
  text: string;
}

/** A GM button floating along an edge of the scene. */
export interface MapControl {
  id: number;
  edge: ControlEdge;
  icon: string; // react-icons Game Icons component name, e.g. "GiDoorway"
  label: string; // shown as a tooltip
  script: string; // game script run on click (docs/scripting.md)
}

/** An animated effect on a level. With no area it covers the whole map; otherwise the w × h cells from (x, y). */
export interface MapVfx {
  id: number;
  kind: VfxKind;
  x: number | null;
  y: number | null;
  w: number | null;
  h: number | null;
  intensity: number; // 0..1
  name: string;
  on: boolean; // switched on
}

export interface Ping { id: number; x: number; y: number; userId: number; name: string; gm: boolean }
