import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { pinOf } from "@/lib/db/versions";
import { scopeOf, type Where } from "@/lib/where";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { getLibraryScript, listLibraryScripts } from "@/lib/scriptLibrary";
import ScriptForm from "../ScriptForm";

export default async function EditScript({ params }: { params: Promise<{ id: string } & Where> }) {
  const scope = scopeOf(await params);
  await connection();
  await requireGm();
  const script = getLibraryScript(Number((await params).id));
  if (!script) notFound();
  const locked = fromWorld(scope, listLibraryScripts(pinOf(worldPart(scope))).map((s) => s.id), script.id);
  return (
    <div className="space-y-4">
      {locked && <FromWorldNotice href={`/world/${scope.worldId}/scripts/${script.id}`} />}
      <ReadOnly when={locked}>
        <ScriptForm key={JSON.stringify(script)} initial={script} />
      </ReadOnly>
    </div>
  );
}
