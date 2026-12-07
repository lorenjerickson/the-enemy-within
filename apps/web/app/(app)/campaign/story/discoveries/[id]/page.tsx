import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import type { DiscoveryId } from "@tew/domain";
import { campaignScope, services } from "@/lib/services";
import DiscoveryForm from "../../DiscoveryForm";

export default async function EditDiscovery({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireGm();
  const discovery = services.story.discovery(campaignScope(), Number((await params).id) as DiscoveryId);
  if (!discovery) notFound();
  return <DiscoveryForm initial={discovery} />;
}
