import type { ArtifactFields, ArtifactId, ArtifactKind, FieldsOf, Json, LayerKind, LinkId, VersionId } from "@wanderlust/domain";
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

export type FoldedArtifact<K extends ArtifactKind = ArtifactKind> = {
  id: ArtifactId;
  kind: K;
  /** The layer that made it. */
  origin: LayerKind;
  fields: FieldsOf<K>;
  /** The GM-only facet (M16), folded the same way; null when it has none. */
  gmFields: ArtifactFields | null;
  links: FoldedLink[];
  /** What to name as `base` when changing it in this scope: this layer's latest revision number, 0 if it has none. */
  base: number;
  /** Made in a lower layer and changed in this one: a campaign's overlay of a world artifact ("changed here", G3). */
  overlaid: boolean;
};

export type NewArtifact<K extends ArtifactKind = ArtifactKind> = { kind: K; fields: FieldsOf<K>; gmFields?: ArtifactFields; links?: LinkInput[] };

export type ArtifactChange<K extends ArtifactKind = ArtifactKind> = {
  /** Fields to set in this layer (top-level; upper wins in the fold): some of the kind's fields. */
  fields?: Partial<FieldsOf<K>>;
  gmFields?: ArtifactFields;
  /** The links it should have, all of them, in order: the layer records what's added and what's taken away. */
  links?: LinkInput[];
};

/** A published version (G3); F1 adds its note and, for a campaign's, the number of the world version it pinned. */
export type PublishedVersion = { id: VersionId; number: number; publishedAt: Date; note: string | null; base: number | null };

/** One artifact's contribution in one layer, at a version or in the draft (F1's rebase preview compares these). */
export type LayerEntry = { kind: ArtifactKind; fields: ArtifactFields; gmFields: ArtifactFields | null; removed: boolean };

/**
 * Typed by kind (G1): each call names the kind, so fields are that kind's shape (FieldsOf, the domain's registry), and
 * the repositories check them against it. An artifact of another kind is not found, as if it weren't there.
 */
export interface AuthoringRepository {
  /** Makes an artifact in the scope's layer. Fields holding an identity are invalid; a taken name is refused. */
  create<K extends ArtifactKind>(scope: AuthoringScope, artifact: NewArtifact<K>): Promise<FoldedArtifact<K>>;
  /**
   * Writes a revision in the scope's layer: for a world artifact in a campaign, an overlay. `base` is this layer's
   * revision the change was made from (FoldedArtifact.base); anything else is a conflict. Discoveries can't be
   * overlaid (refused, "not-overlaid"). Not found if the scope doesn't see the artifact.
   */
  revise<K extends ArtifactKind>(scope: AuthoringScope, kind: K, id: ArtifactId, base: number, change: ArtifactChange<K>): Promise<FoldedArtifact<K>>;
  /** Removes it in the scope's layer: a tombstone, with the same base rule as revise. */
  remove(scope: AuthoringScope, kind: ArtifactKind, id: ArtifactId, base: number): Promise<void>;
  /** The draft, folded; undefined if the scope doesn't see it, it's removed, or it isn't of that kind. */
  get<K extends ArtifactKind>(scope: AuthoringScope, kind: K, id: ArtifactId): Promise<FoldedArtifact<K> | undefined>;
  /** Every artifact of a kind the scope sees in its draft, by name. */
  list<K extends ArtifactKind>(scope: AuthoringScope, kind: K): Promise<FoldedArtifact<K>[]>;
  /** Publishes the scope's layer as its next version: every artifact and link it holds, at its latest revision. */
  publish(scope: AuthoringScope, note?: string | null): Promise<PublishedVersion>;
  /**
   * A layer's own contributions (F1): with a version, what that version holds (any version in the scope's world, of
   * the world's layer or one of its campaigns'); with null, the scope's own layer's draft. The world's GM only.
   */
  contents(scope: AuthoringScope, version: VersionId | null): Promise<Map<ArtifactId, LayerEntry>>;
  /** Pins a campaign to one of its world's versions; not found if it isn't one. */
  pin(scope: CampaignScope, worldVersion: VersionId): Promise<void>;
  /** The scope's layer's versions, newest first (G3). */
  versions(scope: AuthoringScope): Promise<PublishedVersion[]>;
  /**
   * Removes a campaign's overlay of a world artifact's fields: it reads as the world's again (G3). `base` as for
   * revise. Refused ("not-overlaid") for an artifact made in the campaign. The links it changed go back too (F2d: a creature's equipment and pictures are links).
   */
  revert<K extends ArtifactKind>(scope: CampaignScope, kind: K, id: ArtifactId, base: number): Promise<FoldedArtifact<K>>;
}

/**
 * What an implementation writes: the same calls, untyped by kind. Its runtime checks (the kind's shape on every write,
 * the kind on every read) are what make the typed contract true, so `typedByKind` is the one place that says so.
 */
export type UntypedAuthoring = {
  create(scope: AuthoringScope, artifact: { kind: ArtifactKind; fields: ArtifactFields; gmFields?: ArtifactFields; links?: LinkInput[] }): Promise<FoldedArtifact>;
  revise(scope: AuthoringScope, kind: ArtifactKind, id: ArtifactId, base: number, change: { fields?: ArtifactFields; gmFields?: ArtifactFields; links?: LinkInput[] }): Promise<FoldedArtifact>;
  remove(scope: AuthoringScope, kind: ArtifactKind, id: ArtifactId, base: number): Promise<void>;
  get(scope: AuthoringScope, kind: ArtifactKind, id: ArtifactId): Promise<FoldedArtifact | undefined>;
  list(scope: AuthoringScope, kind: ArtifactKind): Promise<FoldedArtifact[]>;
  publish(scope: AuthoringScope, note?: string | null): Promise<PublishedVersion>;
  contents(scope: AuthoringScope, version: VersionId | null): Promise<Map<ArtifactId, LayerEntry>>;
  pin(scope: CampaignScope, worldVersion: VersionId): Promise<void>;
  versions(scope: AuthoringScope): Promise<PublishedVersion[]>;
  revert(scope: CampaignScope, kind: ArtifactKind, id: ArtifactId, base: number): Promise<FoldedArtifact>;
};
export const typedByKind = (untyped: UntypedAuthoring) => untyped as unknown as AuthoringRepository;
