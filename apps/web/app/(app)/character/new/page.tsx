import { RUN_ONE } from "@/lib/where";
import { has } from "@tew/services/access";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { listPlayerCharacters } from "@/lib/characters";
import CreatureForm from "@/app/(app)/_catalogue/bestiary/new/CreatureForm";
import { equippableItems, professionOptions } from "../../campaign/characters/formOptions";
import RankInput from "../../campaign/characters/RankInput";
import Heartbeat from "../../Heartbeat";
import { checkIn } from "../../lobby/actions";
import { createPlayerCharacter } from "../actions";
import { findHuman } from "../human";

/** A player creates their character (based on the Human creature), within their own pages. */
export default async function NewPlayerCharacter() {
  await connection();
  const user = await requireUser();
  if (!has(user, "player")) redirect(`${RUN_ONE}/characters/new`);
  if (listPlayerCharacters(user.id).length) redirect(`${RUN_ONE}/lobby`);
  const human = findHuman();
  if (!human) {
    return <p className="opacity-70">Your GM hasn&apos;t set up characters yet (there&apos;s no Human creature). Check back soon.</p>;
  }
  const { id: _id, ...data } = human;
  return (
    <>
      <Heartbeat checkIn={checkIn} />
      <p className="mb-4 max-w-2xl opacity-80">Before you join, create your character.</p>
      <CreatureForm
        items={equippableItems()}
        initial={{ ...data, name: "", description: "", image: null, tokenOverhead: null, tokenSide: null }}
        action={createPlayerCharacter}
        title="Your character"
        template={{ name: human.name }}
        submitLabel="Create character"
        extra={<RankInput professions={professionOptions()} startingOnly />}
      />
    </>
  );
}
