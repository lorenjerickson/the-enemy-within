import type { ReactNode } from "react";
import { api, must } from "../../../../lib/api";
import { Guide } from "../../../../components/Guide";
import { MAKE_A_SYSTEM_TITLE, systemSteps } from "../../../../lib/guide";
import SystemFrame from "./SystemFrame";

export default async function SystemArea({ children, params }: { children: ReactNode; params: Promise<{ s: string }> }) {
  const sys = await must(await (await api()).designer.system((await params).s));
  return <SystemFrame sys={sys} guide={<Guide title={MAKE_A_SYSTEM_TITLE} steps={systemSteps(true, sys.written)} />}>{children}</SystemFrame>;
}
