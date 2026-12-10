import type { ArtifactFields, ArtifactId, ArtifactKind, Json, LayerKind, LinkId, VersionId } from "@wanderlust/domain";
import type { AuthoringScope, CampaignScope } from "./scope.ts";

/**
 * Authoring: artifacts in a world's or a campaign's layer, as revisions, links and versions (G0d D9–D14a; G0e API-9,
 * API-10; check 6 S5, S6). One contract for every kind: each kind's own field shapes arrive with its Tier 2 slice.
 *
 * - **Revisions, never overwrites.** Every change is a new revision naming the revision it was based on; a stale base
 *   is a conflict, so two editors can't overwrite each other.
 * - **Never deleted.** Removing writes a tombstone; the identity stays and is never reused.
 * - **The fold.** A read layers the campaign's revisions over the world's (top-level fields, upper wins), and returns
 *   the links with the fields, so a caller sees one object. A campaign sees its world through the version it's pinned
 *   to; the GM's reads are of the draft (each layer's latest revisions, published or not).
 * - **References are links.** Fields hold values only (a reference in them is invalid); links carry the references,
 *   in the order given.
 */

/** A reference from one artifact to another (D15). Order among links of a kind is the order given. */
export type LinkInput = { kind: string; to: ArtifactId; attrs?: Json; gmOnly?: boolean };
export type FoldedLink = { id: LinkId; kind: string; to: ArtifactId; attrs: Json | null; gmOnly: boolean; layer: LayerKind };

export type FoldedArtifact = {
  id: ArtifactId;
  kind: ArtifactKind;
  /** The layer that made it. */
  origin: LayerKind;
  fields: ArtifactFields;
  /** The GM-only facet (M16), folded the same way; null when it has none. */
  gmFields: ArtifactFields | null;
  links: FoldedLink[];
  /** What to name as `base` when changing it in this scope: this layer's latest revision number, 0 if it has none. */
  base: number;
};

export type NewArtifact = { kind: ArtifactKind; fields: ArtifactFields; gmFields?: ArtifactFields; links?: LinkInput[] };

export type ArtifactChange = {
  /** Fields to set in this layer (top-level; upper wins in the fold). */
  fields?: ArtifactFields;
  gmFields?: ArtifactFields;
  /** The links it should have, all of them, in order: the layer records what's added and what's taken away. */
  links?: LinkInput[];
};

export type PublishedVersion = { id: VersionId; number: number };

export interface AuthoringRepository {
  /** Makes an artifact in the scope's layer. Fields holding an identity are invalid; a taken name is refused. */
  create(scope: AuthoringScope, artifact: NewArtifact): Promise<FoldedArtifact>;
  /**
   * Writes a revision in the scope's layer: for a world artifact in a campaign, an overlay. `base` is this layer's
   * revision the change was made from (FoldedArtifact.base); anything else is a conflict. Discoveries can't be
   * overlaid (refused, "not-overlaid"). Not found if the scope doesn't see the artifact.
   */
  revise(scope: AuthoringScope, id: ArtifactId, base: number, change: ArtifactChange): Promise<FoldedArtifact>;
  /** Removes it in the scope's layer: a tombstone, with the same base rule as revise. */
  remove(scope: AuthoringScope, id: ArtifactId, base: number): Promise<void>;
  /** The draft, folded; undefined if the scope doesn't see it or it's removed. */
  get(scope: AuthoringScope, id: ArtifactId): Promise<FoldedArtifact | undefined>;
  /** Every artifact of a kind the scope sees in its draft, by name. */
  list(scope: AuthoringScope, kind: ArtifactKind): Promise<FoldedArtifact[]>;
  /** Publishes the scope's layer as its next version: every artifact and link it holds, at its latest revision. */
  publish(scope: AuthoringScope): Promise<PublishedVersion>;
  /** Pins a campaign to one of its world's versions; not found if it isn't one. */
  pin(scope: CampaignScope, worldVersion: VersionId): Promise<void>;
}
