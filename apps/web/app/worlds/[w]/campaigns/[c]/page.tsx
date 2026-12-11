import { redirect } from "next/navigation";

export default async function Campaign({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  redirect(`/worlds/${w}/campaigns/${c}/items`);
}
