-- What the database enforces that keys can't (G0d D7, D9, D10, D14). Hand-written (D5).

-- A campaign layer's parent is its world's layer; a run layer's is its campaign's (M13).
CREATE FUNCTION check_layer_parent() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent layer%ROWTYPE;
BEGIN
  IF NEW.kind = 'world' THEN
    IF NEW.parent_layer_id IS NOT NULL OR NEW.scope_id <> NEW.world_id THEN
      RAISE EXCEPTION 'a world layer has no parent and belongs to its own world' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO parent FROM layer WHERE world_id = NEW.world_id AND id = NEW.parent_layer_id;
  IF parent IS NULL
     OR (NEW.kind = 'campaign' AND parent.kind <> 'world')
     OR (NEW.kind = 'run' AND (parent.kind <> 'campaign'
         OR parent.scope_id <> (SELECT campaign_id FROM run WHERE world_id = NEW.world_id AND id = NEW.scope_id))) THEN
    RAISE EXCEPTION 'a % layer''s parent must be the layer above it', NEW.kind USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER layer_parent BEFORE INSERT OR UPDATE ON layer FOR EACH ROW EXECUTE FUNCTION check_layer_parent();
--> statement-breakpoint

-- A revision's layer is the artifact's origin layer or one descended from it; discoveries can't be overlaid (D9, M42).
CREATE FUNCTION check_revision_layer() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a artifact%ROWTYPE; cur uuid;
BEGIN
  SELECT * INTO a FROM artifact WHERE world_id = NEW.world_id AND id = NEW.artifact_id;
  IF NEW.layer_id = a.origin_layer_id THEN RETURN NEW; END IF;
  IF a.kind = 'discovery' THEN
    RAISE EXCEPTION 'a discovery can''t be overlaid in another layer' USING ERRCODE = 'check_violation';
  END IF;
  cur := NEW.layer_id;
  WHILE cur IS NOT NULL LOOP
    SELECT parent_layer_id INTO cur FROM layer WHERE world_id = NEW.world_id AND id = cur;
    IF cur = a.origin_layer_id THEN RETURN NEW; END IF;
  END LOOP;
  RAISE EXCEPTION 'a revision''s layer must be the artifact''s origin layer or one above it' USING ERRCODE = 'check_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER revision_layer BEFORE INSERT ON revision FOR EACH ROW EXECUTE FUNCTION check_revision_layer();
--> statement-breakpoint

-- Unique names (D14): each script's and discovery's latest revision in its origin layer, as one row per artifact.
-- Scripts are unique case aside within the world (B7); discoveries within their scope, the origin layer (Q15).
-- SECURITY DEFINER: the index is the owner's bookkeeping, kept whatever role writes the revision.
CREATE FUNCTION keep_artifact_name() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a artifact%ROWTYPE;
BEGIN
  SELECT * INTO a FROM artifact WHERE world_id = NEW.world_id AND id = NEW.artifact_id;
  IF a.kind NOT IN ('script', 'discovery') OR NEW.layer_id <> a.origin_layer_id THEN RETURN NEW; END IF;
  DELETE FROM artifact_name WHERE world_id = NEW.world_id AND artifact_id = NEW.artifact_id;
  IF NOT NEW.tombstone AND NEW.name IS NOT NULL THEN
    INSERT INTO artifact_name (world_id, artifact_id, kind, scope_id, name_key)
    VALUES (NEW.world_id, NEW.artifact_id, a.kind,
            CASE WHEN a.kind = 'script' THEN NEW.world_id ELSE NEW.layer_id END, lower(NEW.name));
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER revision_name AFTER INSERT ON revision FOR EACH ROW EXECUTE FUNCTION keep_artifact_name();
--> statement-breakpoint

-- A version's manifest holds only its own layer's revisions (D10).
CREATE FUNCTION check_manifest_entry() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.revision_layer_id <> (SELECT layer_id FROM version WHERE world_id = NEW.world_id AND id = NEW.version_id) THEN
    RAISE EXCEPTION 'a version''s manifest holds only its own layer''s revisions' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER manifest_entry_layer BEFORE INSERT ON manifest_entry FOR EACH ROW EXECUTE FUNCTION check_manifest_entry();
--> statement-breakpoint

-- A campaign's pin is a version of its world's layer; a run's, a version of its campaign's layer (D7, D10).
CREATE FUNCTION check_campaign_pin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.pinned_world_version_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM version v JOIN layer l ON l.world_id = v.world_id AND l.id = v.layer_id
    WHERE v.world_id = NEW.world_id AND v.id = NEW.pinned_world_version_id AND l.kind = 'world') THEN
    RAISE EXCEPTION 'a campaign is pinned to a version of its world' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER campaign_pin BEFORE INSERT OR UPDATE OF pinned_world_version_id ON campaign
  FOR EACH ROW EXECUTE FUNCTION check_campaign_pin();
--> statement-breakpoint
CREATE FUNCTION check_run_pin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.pinned_campaign_version_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM version v JOIN layer l ON l.world_id = v.world_id AND l.id = v.layer_id
    WHERE v.world_id = NEW.world_id AND v.id = NEW.pinned_campaign_version_id
      AND l.kind = 'campaign' AND l.scope_id = NEW.campaign_id) THEN
    RAISE EXCEPTION 'a run is pinned to a version of its campaign' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER run_pin BEFORE INSERT OR UPDATE OF pinned_campaign_version_id ON run
  FOR EACH ROW EXECUTE FUNCTION check_run_pin();
