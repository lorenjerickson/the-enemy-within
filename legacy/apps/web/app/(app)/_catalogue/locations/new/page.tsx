import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { scopeOf, type Where } from "@/lib/where";
import LocationForm from "../LocationForm";

export default async function NewLocation({ params }: { params: Promise<Where> }) {
  await connection();
  await requireGm();
  return <LocationForm scope={scopeOf(await params)} />;
}
