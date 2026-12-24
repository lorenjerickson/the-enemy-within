import { useId } from "react";
import { useStore, ViewportPortal } from "@xyflow/react";
import { routing } from "./DiagramEdges";
import { scopeBounds, type Scope } from "../lib/loop-scope";

export function LoopBoundary({ scopes }: { scopes: Scope[] }) {
  const prefix = useId();
  const { boxes, links, paths } = useStore(routing);
  return <ViewportPortal>{scopes.map((scope, index) => {
    const { id, members, label } = scope;
    const region = scopeBounds(scope, boxes, links, paths);
    if (!region) return null;
    const { x, y, width, height } = region;
    const cutouts = boxes.filter((b) => !members.has(b.id) && b.x + b.width > x && b.x < x + width &&
      b.y + b.height > y && b.y < y + height);
    const mask = prefix + "-" + index;
    return (
      <svg key={id} className="sg-scope" aria-label={label} width={width} height={height}
        style={{ position: "absolute", left: x, top: y, pointerEvents: "none" }}>
        <defs>
          <mask id={mask}>
            <rect width={width} height={height} fill="white" />
            {cutouts.map((b) => <rect key={b.id} x={b.x - x - 12} y={b.y - y - 12}
              width={b.width + 24} height={b.height + 24} rx="12" fill="black" />)}
          </mask>
        </defs>
        <g mask={cutouts.length ? "url(#" + mask + ")" : undefined}>
          <rect x="2" y="2" width={width - 4} height={height - 4} rx="20" fill="#3db5a0" fillOpacity=".06"
            stroke="#3db5a0" strokeWidth="2" strokeDasharray="10 6" />
          <text x="34" y="41" fill="#78dbc6" fontWeight="600" fontSize="23">{label}</text>
        </g>
      </svg>
    );
  })}</ViewportPortal>;
}
