/** What a canvas offers, by group: pressed to add it, or dragged to where it goes. The same on every canvas. */
export function NodePalette<O extends { key: string; label: string; hint: string }>({ groups, mime, add }: { groups: [string, O[]][]; mime: string; add: (o: O) => void }) {
  return <>{groups.map(([group, list]) => (
    <div key={group}>
      <small>{group}</small>
      {list.map((o) => (
        <div key={o.key} className="sg-definition sg-node">
          <button draggable onDragStart={(e) => { e.dataTransfer.setData(mime, o.key); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => add(o)}>
            {o.label}<span className="sg-muted">{o.hint}</span>
          </button>
        </div>
      ))}
    </div>
  ))}</>;
}
