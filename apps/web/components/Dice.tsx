"use client";

/**
 * F6c1: the dice as the server rolled them. Each die shows the number it landed on; the 3D dice (the old app's dice
 * box, made to land on the server's numbers) take their place once that package is in.
 */
export function Dice({ faces }: { faces: number[] }) {
  return (
    <p className="play-dice" aria-label={`The dice: ${faces.join(", ")}`}>
      {faces.map((f, i) => <span key={i} className="play-die">{f}</span>)}
    </p>
  );
}
