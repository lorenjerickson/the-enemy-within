import { redirect } from "next/navigation";

/** V1: a system opens on its character, where a designer starts (frame 2). */
export default async function SystemHome({ params }: { params: Promise<{ s: string }> }) {
  redirect(`/systems/${(await params).s}/kinds/character`);
}
