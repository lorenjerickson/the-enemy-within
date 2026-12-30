"use client";
import "@xyflow/react/dist/style.css";
import "./studio.css";
import type { ConditionDraft, SystemView } from "@wanderlust/contracts";
import { PieceCanvas } from "./PieceCanvas";

const nothing = () => {}, NO_DOC = { cards: [], wires: [] };
/** The canvas for a condition, over a world's own page: what's drawn is that thing's alone, and the system stays as it is. */
export function OwnCondition({ system, draft, trail, back, keep, close }: { system: SystemView; draft?: ConditionDraft; trail: string[]; back: string; keep: (draft: ConditionDraft) => void; close: () => void }) {
  return <PieceCanvas kind="condition" system={system} revision={system.revision} doc={NO_DOC as never} goTo={nothing} trail={trail} back={back} level={0} top placed={false} close={close} saved={nothing}
    enter={() => false} dirty={nothing} named={nothing} anyDirty={() => false} own={{ draft, keep }} />;
}
