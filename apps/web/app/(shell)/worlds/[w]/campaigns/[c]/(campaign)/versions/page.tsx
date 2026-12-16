import { api, must } from "../../../../../../../../lib/api";
import { ActionForm } from "../../../../../../../../components/ActionForm";
import { PublishButton } from "../../../../../../../../components/PublishButton";
import { publishCampaign } from "../../../../../../../f1-actions";

/** A campaign's versions (F1): publish the campaign as it is now, with an optional note; runs play one of these. */
export default async function CampaignVersions({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const versions = await must(await (await api()).world(w).campaign(c).versions());
  const day = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  return (
    <section>
      <ActionForm action={publishCampaign.bind(null, w, c)} className="inline">
        <input name="note" placeholder="A note for this version (optional)" aria-label="A note for this version (optional)" maxLength={500} />
        <PublishButton of="campaign" />
      </ActionForm>
      {versions.length === 0 ? <p className="muted">Nothing published yet.</p> : (
        <table>
          <tbody>
            {versions.map((v) => (
              <tr key={v.id}>
                <td>Version {v.number}</td>
                <td>{v.note}</td>
                <td className="muted">{v.worldVersion ? `On world version ${v.worldVersion}` : "On no world version"}</td>
                <td className="muted">{day(v.publishedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
