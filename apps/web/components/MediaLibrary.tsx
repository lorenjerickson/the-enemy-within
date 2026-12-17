"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatBytes, type MediaAsset, type MediaKind, type MediaUse } from "@wanderlust/contracts";
import { changeMedia, removeMedia } from "../app/media-actions";
import { KIND_FILTERS, KIND_NAMES, USE_FILTERS } from "../lib/labels";
import { uploadFile } from "../lib/upload";
import { useConfirm, usePrompt } from "./Confirm";
import { Button, Card, CardGrid, EmptyState, LibraryToolbar } from "@wanderlust/ui";

/** One asset as it shows: an image as its picture, audio and video playing in place. */
export function MediaPreview({ a }: { a: Pick<MediaAsset, "kind" | "url" | "name"> }) {
  if (a.kind === "image") return <img src={a.url} alt="" className="size-full object-cover" loading="lazy" />;
  if (a.kind === "video") return <video src={a.url} className="size-full object-cover" controls preload="metadata" />;
  return <span className="grid size-full place-items-center p-2"><audio src={a.url} controls preload="none" aria-label={a.name} className="w-full" /></span>;
}

const usedBySentence = (a: MediaAsset) => {
  const n = a.usedBy.length, few = a.usedBy.slice(0, 3).map((u) => u.name).join(", ");
  return `${a.name} is used by ${n} ${n === 1 ? "thing" : "things"}: ${few}${n > 3 ? "…" : ""}. Change those first.`;
};

/**
 * A world's media library (G6): filters by kind and use, Upload (picked or dropped, with progress), and the assets as
 * cards with Rename and Remove. An upload takes the use being shown (or none in particular).
 */
export function MediaLibrary({ w, assets, kind, use }: { w: string; assets: MediaAsset[]; kind: MediaKind | null; use: MediaUse | null }) {
  const router = useRouter();
  const confirm = useConfirm(), prompt = usePrompt();
  const picker = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<{ text: string; error?: boolean }[]>([]);
  const [over, setOver] = useState(false);
  const href = (k: MediaKind | null, u: MediaUse | null) => {
    const q = new URLSearchParams([...(k ? [["kind", k]] : []), ...(u ? [["use", u]] : [])]).toString();
    return `/worlds/${w}/media${q ? `?${q}` : ""}`;
  };

  const upload = async (files: FileList | File[]) => {
    setNotes([]);
    await Promise.all([...files].map(async (f) => {
      const key = `${f.name}-${f.size}-${f.lastModified}`;
      setUploading((u) => ({ ...u, [key]: 0 }));
      const r = await uploadFile(w, f, use ?? "other", (p) => setUploading((u) => ({ ...u, [key]: p })));
      setUploading(({ [key]: _, ...rest }) => rest);
      setNotes((n) => [...n, r.ok ? { text: `${f.name} added.` } : { text: r.message, error: true }]);
    }));
    router.refresh();
  };
  const names = (key: string) => key.replace(/-\d+-\d+$/, "");

  const rename = async (a: MediaAsset) => {
    const name = await prompt({ title: `Rename ${a.name}`, label: "Name", value: a.name, confirm: "Rename", maxLength: 200 });
    if (!name || name === a.name) return;
    const r = await changeMedia(w, a.id, { name });
    setNotes([r.ok ? { text: "Renamed." } : { text: r.message, error: true }]);
    router.refresh();
  };
  const remove = async (a: MediaAsset) => {
    if (a.usedBy.length) return setNotes([{ text: usedBySentence(a), error: true }]);
    if (!(await confirm({ title: `Remove ${a.name}?`, message: "It's not used anywhere. This can't be undone.", confirm: "Remove", danger: true }))) return;
    const r = await removeMedia(w, a.id);
    if (!r.ok && r.inUse) return setNotes([{ text: usedBySentence({ ...a, usedBy: r.inUse }), error: true }]);
    setNotes([r.ok ? { text: `${a.name} removed.` } : { text: r.message, error: true }]);
    router.refresh();
  };

  const filters = [
    { label: "All", href: href(null, use), active: !kind },
    ...(Object.keys(KIND_FILTERS) as MediaKind[]).map((k) => ({ label: KIND_FILTERS[k], href: href(k, use), active: kind === k })),
  ];
  const uses = (Object.keys(USE_FILTERS) as MediaUse[]).map((u) => ({ label: USE_FILTERS[u] ?? u, href: href(kind, use === u ? null : u), active: use === u }));
  const uploadButton = <Button kind="primary" icon="upload" onClick={() => picker.current?.click()}>Upload</Button>;
  return (
    <section
      aria-label="Media"
      className={`flex flex-col gap-4 rounded-[8px] outline-offset-4 ${over ? "outline-2 outline-dashed outline-amber" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) void upload(e.dataTransfer.files); }}
    >
      <LibraryToolbar link={Link} filters={filters}>
        <span className="text-small text-fg-secondary">or drop files here</span>
        {uploadButton}
      </LibraryToolbar>
      <nav aria-label="Use"><LibraryToolbar link={Link} filters={uses} /></nav>
      <input ref={picker} type="file" multiple hidden onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = ""; }} />
      {Object.entries(uploading).map(([key, p]) => (
        <p key={key} role="status" className="m-0 flex items-center gap-2 text-small text-fg-secondary">Uploading {names(key)}: {Math.round(p * 100)}% <progress max={1} value={p} /></p>
      ))}
      {notes.map((n, i) => <p key={i} className={n.error ? "m-0 text-small text-danger" : "m-0 text-small text-success"} role="status">{n.text}</p>)}
      {!assets.length ? (
        kind || use
          ? <EmptyState title="No media matches" glyph="filter">Try another kind or use.</EmptyState>
          : <EmptyState title="No media yet" glyph="image" action={uploadButton}>Upload images, audio or video to use in this world.</EmptyState>
      ) : (
        <CardGrid label="Media">
          {assets.map((a) => (
            <Card
              key={a.id}
              title={a.name}
              art={<MediaPreview a={a} />}
              meta={`${KIND_NAMES[a.kind]}, ${formatBytes(a.bytes)}`}
              description={a.createdBy ? `Added by ${a.createdBy}` : undefined}
              actions={<><Button kind="ghost" onClick={() => rename(a)}>Rename</Button><Button kind="ghost" onClick={() => remove(a)}>Remove</Button></>}
            />
          ))}
        </CardGrid>
      )}
    </section>
  );
}
