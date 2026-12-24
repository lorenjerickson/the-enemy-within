import { api, must } from "../../../../lib/api";
import Studio from "../../../../components/Studio";

export default async function SystemHome({ params }: { params: Promise<{ s: string }> }) {
  const sys = await must(await (await api()).designer.system((await params).s));
  return <Studio key={sys.id} system={sys} />;
}
