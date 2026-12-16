import { redirect } from "next/navigation";

export default async function World({ params }: { params: Promise<{ w: string }> }) {
  redirect(`/worlds/${(await params).w}/items`);
}
