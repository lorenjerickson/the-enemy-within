"use client";
import { useEffect, useId, useRef } from "react";

/**
 * F6c1 (the old app's dice box): the dice as the server rolled them. The 3D dice are thrown and land on the server's
 * numbers (the package's predetermined notation, "1d20@17"); the numbers stay beside them, for screen readers and in
 * case the 3D can't draw (no WebGL). Nothing here decides a roll.
 */
export function Dice({ faces, kept, sides = 20 }: { faces: number[]; kept?: number; sides?: number }) {
  const id = `dice-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const thrown = useRef<string | null>(null);
  const key = faces.join(",");
  useEffect(() => {
    if (!faces.length || thrown.current === key) return;
    thrown.current = key;
    let gone = false;
    void (async () => {
      try {
        const { default: DiceBox } = await import("@3d-dice/dice-box-threejs");
        if (gone) return;
        const box = new DiceBox(`#${id}`, { sounds: false, theme_material: "plastic", theme_colorset: "white", shadows: false });
        await box.initialize();
        if (!gone) await box.roll(`${faces.length}d${sides}@${key}`);
      } catch {
        // No WebGL: the numbers below are the dice.
      }
    })();
    return () => { gone = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="play-dice-box">
      <div id={id} className="play-dice-3d" aria-hidden="true" />
      <p className="play-dice" aria-label={`The dice: ${faces.join(", ")}`}>
        {/* F6c2: with advantage or disadvantage, the dropped die is struck through. */}
        {faces.map((f, i) => (kept !== undefined && faces.length > 1 && i !== kept ? <s key={i} className="play-die dropped" aria-label={`${f}, dropped`}>{f}</s> : <span key={i} className="play-die">{f}</span>))}
      </p>
    </div>
  );
}
