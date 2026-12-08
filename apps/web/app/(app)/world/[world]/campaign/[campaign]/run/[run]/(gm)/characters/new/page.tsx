import { baseOf, type Where } from "@/lib/where";
import Link from "next/link";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import CreatureForm from "@/app/(app)/_catalogue/bestiary/new/CreatureForm";
import { submitCharacter } from "@/app/(app)/campaign/characters/actions";
import { equippableItems, professionOptions } from "@/app/(app)/campaign/characters/formOptions";
import RankInput from "@/app/(app)/campaign/characters/RankInput";
import InPartyInput from "@/app/(app)/campaign/characters/InPartyInput";
import { currentScope, services } from "@/lib/services";
import type { CreatureId } from "@tew/domain";

/** Step 1: pick a creature template. Step 2 (?template=id): the creature form, preloaded from it. */
export default async function NewCharacter({ params, searchParams }: { params: Promise<Where>; searchParams: Promise<{ template?: string }> }) {
  const base = baseOf(await params);
  await connection();
  await requireGm();
  const template = services.creatures.creature(currentScope(), Number((await searchParams).template) as CreatureId);

  if (!template) {
    const creatures = services.creatures.creatures(currentScope());
    return (
      <section className="space-y-4 max-w-2xl">
        <h2 className="text-xl font-semibold">New character: choose a creature</h2>
        {creatures.length === 0 && <p className="opacity-70">Add a creature to the bestiary first.</p>}
        <ul className="list bg-base-200 rounded-box">
          {creatures.map((c) => (
            <li key={c.id}>
              <Link href={`${base}/characters/new?template=${c.id}`} className="list-row hover:bg-base-300 rounded-box">
                {c.image ? <img src={c.image} alt="" className="size-12 rounded-box object-cover" /> : <div className="size-12 rounded-box bg-base-300" />}
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-sm opacity-70">{c.description}</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const { id, ...data } = template;
  return (
    <CreatureForm
      key={id}
      items={equippableItems()}
      initial={{ ...data, name: "" }}
      action={submitCharacter.bind(null, null, id)}
      title={`New character (based on ${template.name})`}
      template={{ name: template.name, href: `${base.replace(/\/run\/\d+$/, "")}/bestiary/${id}` }}
      submitLabel="Save character"
      extra={
        <>
          <InPartyInput players={services.users.players()} />
          <RankInput professions={professionOptions()} />
        </>
      }
    />
  );
}
