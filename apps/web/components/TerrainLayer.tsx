"use client";
import { useId, type ReactNode } from "react";
import { type Drawn, cornersOf, middleOf } from "../lib/level-areas";
import { type Look, lookOf } from "../lib/level-terrain";

/** What the map editor's Terrain layer draws. The picture is still seen through it. */
const MARK: Record<Look["marks"], ReactNode> = {
  waves: <path d="M0 6q4.5 -5 9 0t9 0" fill="none" strokeWidth={1.7} />, dots: <><circle cx={4.5} cy={5} r={0.9} strokeWidth={1.4} /><circle cx={13} cy={13} r={1.4} strokeWidth={1.4} /></>,
  tufts: <path d="M8 13V6M8 13 4 8M8 13 12 8" fill="none" strokeWidth={1.6} />, stones: <path d="M3 8 6 4 10 5 11 9 6 10ZM12 15 14 12 17 14 16 17Z" fill="none" strokeWidth={1.4} />,
};
const Shape = ({ area: a }: { area: Drawn }) => (a.shape === "circle" ? <circle cx={a.x} cy={a.y} r={a.radius!} /> : <polygon points={cornersOf(a).map((p) => `${p.x},${p.y}`).join(" ")} />);

/** Everything of one sort: pieces that overlap look like one, with one edge around them. A line is only its stroke. */
export function Ground({ sort, areas, px, width, height }: { sort: string; areas: Drawn[]; px: number; width: number; height: number }) {
  const id = useId(), { color, marks } = lookOf(sort), flat = areas.filter((a) => a.shape !== "line"), lines = areas.filter((a) => a.shape === "line"), size = 18 * px, all = { x: -width, y: -height, width: width * 3, height: height * 3 };
  return (
    <g data-ground={sort} className="pointer-events-none">
      <defs>
        <pattern id={`${id}p`} width={size} height={size} patternUnits="userSpaceOnUse"><rect width={size} height={size} fill={color} fillOpacity={0.38} /><g transform={`scale(${px})`} stroke={color} fill={color} strokeLinecap="round" strokeLinejoin="round">{MARK[marks]}</g></pattern>
        <clipPath id={`${id}c`}>{flat.map((a, i) => <Shape key={i} area={a} />)}</clipPath>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" {...all}><rect {...all} fill="#fff" /><g fill="#000">{flat.map((a, i) => <Shape key={i} area={a} />)}</g></mask>
      </defs>
      {!!flat.length && <><rect {...all} fill={`url(#${id}p)`} clipPath={`url(#${id}c)`} /><g mask={`url(#${id}m)`} fill="none" stroke={color} strokeWidth={4.5 * px} strokeLinejoin="round">{flat.map((a, i) => <Shape key={i} area={a} />)}</g></>}
      {lines.map((a, i) => { const [p, q] = cornersOf(a) as [Drawn, Drawn], at = { x1: p.x, y1: p.y, x2: q.x, y2: q.y }; return <g key={i} strokeLinecap="round"><line {...at} stroke="#0b0d11" strokeOpacity={0.6} strokeWidth={9 * px} /><line {...at} stroke={color} strokeWidth={5 * px} /></g>; })}
    </g>
  );
}
/** All of one piece, to take hold of, and what it's called. */
export function GroundHold({ area, name, px }: { area: Drawn; name: string; px: number }) {
  const at = middleOf(area), [p, q] = cornersOf(area);
  return <>
    {area.shape === "line" ? <line x1={p!.x} y1={p!.y} x2={q!.x} y2={q!.y} stroke="transparent" strokeWidth={18 * px} /> : <g fill="transparent"><Shape area={area} /></g>}
    <text transform={`translate(${at.x} ${at.y}) scale(${px})`} y={area.shape === "line" ? -9 : 4} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="pointer-events-none fill-fg stroke-surface-1">{name}</text>
  </>;
}
