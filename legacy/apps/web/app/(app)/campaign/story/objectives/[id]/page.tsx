import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import type { ObjectiveId } from "@tew/domain";
import { campaignScope, services } from "@/lib/services";
import ObjectiveForm from "../../ObjectiveForm";

export default async function EditObjective({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireGm();
  const objective = services.story.objective(campaignScope(), Number((await params).id) as ObjectiveId);
  if (!objective) notFound();
  return <ObjectiveForm initial={objective} />;
}
