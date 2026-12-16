import type { ReactNode } from "react";
import { AreaBody, AreaHeader, AreaNav } from "../../../components/Shell";
import { setupNav } from "../../../lib/nav";

/** Setup (Q1): users and roles, invitations; the pages themselves keep their own checks of who may use them. */
export default function SetupLayout({ children }: { children: ReactNode }) {
  const items = setupNav();
  return (
    <AreaBody nav={<AreaNav label="Setup" title="Setup" subtitle="This installation" items={items} />}>
      <AreaHeader crumbs="Setup" items={items} fallback="Setup" />
      {children}
    </AreaBody>
  );
}
