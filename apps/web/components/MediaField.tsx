"use client";
import { useRef, useState } from "react";
import { MEDIA_TYPES, type MediaAsset } from "@wanderlust/contracts";
import { Button } from "@wanderlust/ui";
import { generateMedia } from "../app/media-actions";
import { uploadFile } from "../lib/upload";
import { usePrompt } from "./Confirm";
import { MediaPreview } from "./MediaLibrary";

/** One picture, sound or video: chosen from the world's media, uploaded, or a picture generated from a description. What's uploaded or generated joins the world's media. */
export function MediaField({ worldId, label, value, set, assets, added }: { worldId: string; label: string; value: string; set: (id: string) => void; assets: MediaAsset[]; added: (a: MediaAsset) => void }) {
  const file = useRef<HTMLInputElement>(null), chooser = useRef<HTMLDialogElement>(null), prompt = usePrompt();
  const [doing, setDoing] = useState<{ text: string; part?: number } | null>(null), [problem, setProblem] = useState("");
  const chosen = assets.find((a) => a.id === value);
  const use = (r: { ok: true; value: MediaAsset } | { ok: false; message: string }) => {
    setDoing(null);
    if (!r.ok) return setProblem(r.message);
    added(r.value);
    set(r.value.id);
  };
  const upload = async (f: File) => {
    setProblem("");
    setDoing({ text: `Uploading ${f.name}`, part: 0 });
    use(await uploadFile(worldId, f, "other", (part) => setDoing({ text: `Uploading ${f.name}`, part })));
  };
  const generate = async () => {
    const description = await prompt({ title: "Generate a picture", label: "What it shows", confirm: "Generate", maxLength: 4000 });
    if (!description) return;
    setProblem("");
    setDoing({ text: "Generating the picture. This can take a minute or two." });
    use(await generateMedia(worldId, description).catch(() => ({ ok: false as const, message: "The picture wasn’t made. Try again." })));
  };
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-start gap-4">
      <span className={`grid w-40 place-items-center overflow-hidden rounded-[8px] bg-surface-2 text-small text-fg-muted ${chosen?.kind === "audio" ? "" : "aspect-square"}`}>{chosen ? <MediaPreview a={chosen} /> : "Nothing chosen"}</span>
      <span className="flex min-w-[190px] flex-1 flex-col gap-2">
        {chosen && <span className="text-body text-fg-secondary">{chosen.name}</span>}
        <span className="flex flex-wrap gap-2">
          <Button type="button" disabled={!!doing} onClick={() => chooser.current?.showModal()}>Choose from media</Button>
          <Button type="button" icon="upload" disabled={!!doing} onClick={() => file.current?.click()}>Upload</Button>
          <Button type="button" disabled={!!doing} onClick={() => void generate()}>Generate</Button>
          {value && <Button type="button" kind="ghost" disabled={!!doing} onClick={() => set("")}>Clear</Button>}
        </span>
        {doing && <span role="status" className="text-small text-fg-secondary">{doing.text}{doing.part !== undefined && <>: {Math.round(doing.part * 100)}% <progress max={1} value={doing.part} /></>}</span>}
        {problem && <span role="alert" className="text-small text-danger">{problem}</span>}
      </span>
      <input ref={file} type="file" aria-label={`Upload ${label}`} accept={Object.values(MEDIA_TYPES).flat().join(",")} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      <dialog ref={chooser} className="confirm media-picker" aria-label={`Choose ${label} from media`}>
        <h2>Choose from media</h2>
        {assets.length ? (
          <ul className="picker">
            {assets.map((a) => (
              <li key={a.id}>
                <button type="button" aria-pressed={a.id === value} onClick={() => { set(a.id); setProblem(""); chooser.current?.close(); }}>
                  {a.kind === "image" ? <img src={a.url} alt="" className="picture" loading="lazy" /> : <span className="grid aspect-square place-items-center text-small text-fg-muted">{a.kind === "audio" ? "Sound" : "Video"}</span>}
                  <span className="name">{a.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">This world has no media yet. Upload some, or generate a picture.</p>}
        <p className="actions end"><button type="button" className="secondary" onClick={() => chooser.current?.close()}>Cancel</button></p>
      </dialog>
    </div>
  );
}
