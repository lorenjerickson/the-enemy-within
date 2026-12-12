"use client";
import { useConfirm } from "./Confirm";

/** Asks before publishing (G3 wording for a world; F1 for a campaign), then submits its form. */
export function PublishButton({ of = "world" }: { of?: "world" | "campaign" }) {
  const confirm = useConfirm();
  return (
    <button type="button" onClick={async (e) => {
      const form = e.currentTarget.form;
      const ask = of === "world"
        ? { title: "Publish the world as it is now?", message: "Campaigns can then update to it.", confirm: "Publish" }
        : { title: "Publish the campaign as it is now?", message: "Runs can then play it or update to it.", confirm: "Publish version" };
      if (await confirm(ask)) form?.requestSubmit();
    }}>
      {of === "world" ? "Publish" : "Publish version"}
    </button>
  );
}
