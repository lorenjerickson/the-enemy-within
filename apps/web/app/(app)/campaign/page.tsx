import { redirect } from "next/navigation";

/** The old Campaign section keeps only story, players and export now (P5b-3): its first page is the story. */
export default function Campaign() {
  redirect("/campaign/story");
}
