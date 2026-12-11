"use client";
import { useConfirm } from "./Confirm";

/** Asks before publishing (G3 wording), then submits its form. */
export function PublishButton() {
  const confirm = useConfirm();
  return (
    <button type="button" onClick={async (e) => {
      const form = e.currentTarget.form;
      if (await confirm({ title: "Publish the world as it is now?", message: "Campaigns can then update to it.", confirm: "Publish" })) form?.requestSubmit();
    }}>
      Publish
    </button>
  );
}
