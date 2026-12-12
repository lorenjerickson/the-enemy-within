"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatBytes, type MediaAsset, type MediaKind, type MediaUse } from "@wanderlust/contracts";
import { changeMedia, removeMedia } from "../app/media-actions";
import { KIND_FILTERS, KIND_NAMES, USE_FILTERS } from "../lib/labels";
import { uploadFile } from "../lib/upload";
import { useConfirm, usePrompt } from "./Confirm";

/** One asset as it shows: an image as its picture, audio and video playing in place. */
export function MediaPreview({ a }: { a: Pick<MediaAsset, "kind" | "url" | "name"> }) {
  if (a.kind === "image") return <img src={a.url} alt="" className="picture" loading="lazy" />;
  if (a.kind === "video") return <video src={a.url} className="picture" controls preload="metadata" />;
  return <span className="picture placeholder media-audio"><audio src={a.url} controls preload="none" aria-label={a.name} /></span>;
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

  return (
    <section
      className={over ? "dropzone over" : "dropzone"}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) void upload(e.dataTransfer.files); }}
    >
      <nav className="chips" aria-label="Kind">
        <Link className="chip" aria-current={!kind ? "page" : undefined} href={href(null, use)}>All</Link>
        {(Object.keys(KIND_FILTERS) as MediaKind[]).map((k) => (
          <Link key={k} className="chip" aria-current={kind === k ? "page" : undefined} href={href(k, use)}>{KIND_FILTERS[k]}</Link>
        ))}
      </nav>
      <nav className="chips" aria-label="Use">
        {(Object.keys(USE_FILTERS) as MediaUse[]).map((u) => (
          <Link key={u} className="chip" aria-current={use === u ? "page" : undefined} href={href(kind, use === u ? null : u)}>{USE_FILTERS[u]}</Link>
        ))}
      </nav>
      <p className="actions">
        <button type="button" onClick={() => picker.current?.click()}>Upload</button>
        <span className="muted">or drop files here</span>
        <input ref={picker} type="file" multiple hidden onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = ""; }} />
      </p>
      {Object.entries(uploading).map(([key, p]) => (
        <p key={key} role="status">Uploading {names(key)}: {Math.round(p * 100)}% <progress max={1} value={p} /></p>
      ))}
      {notes.map((n, i) => <p key={i} className={n.error ? "error" : "done"} role="status">{n.text}</p>)}
      {!assets.length ? (
        <p className="muted">{kind || use ? "Nothing matches these filters." : "No media yet. Upload images, audio or video to use in this world."}</p>
      ) : (
        <ul className="cards">
          {assets.map((a) => (
            <li key={a.id}>
              <div className="card">
                <MediaPreview a={a} />
                <span className="card-body">
                  <strong>{a.name}</strong>
                  <span className="muted">{KIND_NAMES[a.kind]}, {formatBytes(a.bytes)}</span>
                  {a.createdBy && <span className="muted">Added by {a.createdBy}</span>}
                  <span className="actions">
                    <button type="button" className="secondary small" onClick={() => rename(a)}>Rename</button>
                    <button type="button" className="danger small" onClick={() => remove(a)}>Remove</button>
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
