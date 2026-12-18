import { combat, explore, type Curated } from "./types.ts";

/** Batch 1, "The Night Shift": London animals mutated to different degrees. Named for the animal (Loren, 2026-12-13). */
export const NIGHT_SHIFT: Curated[] = [
  {
    id: "a", name: "Adder", type: "beast", height: 0.9, moves: { swimming: 2 },
    description: "A yard-long black adder with a row of amber beads down its spine. It coils inside gas lamps and drinks their light, so every third lamp on the towpath burns a dull honey yellow long after the lamplighter has passed. The beads glow with what it has taken, and when it swallows, the shadows of midges can be seen tumbling from bead to bead. Towpath folk sometimes refer to it in hushed tones as the Lamplighter's Wicking.\n\nFound: the gasworks towpath.\n\nHook: A missing lamplighter's boots are still walking his round. Follow the glowing prints before the beads go out.",
    actions: [
      combat("Glowing Bite", "Bites at an ankle. On a failed save the target takes the damage and leaves luminous footprints for a minute.", { save: ["agility", 12], dmg: ["1d4", "piercing"] }),
      combat("Flare", "Once after feeding, it spends its stored light in a dazzling flash. Everyone within 10 ft who is looking at it is blinded until the end of their next turn on a failed save.", { save: ["fortitude", 11], burst: 10, fx: "Blinded", lasts: [1, "turn"] }),
      explore("Drink the Lamps", "Drains one lamp dark each minute. The warmest dark pane marks where it fed last."),
      explore("Brood", "Coils round neglected eggs wherever a steady light shines. A shaded lantern can lure the whole family away."),
    ],
  },
  {
    id: "b", name: "Badger", type: "beast", height: 0.3, featured: "crawling", moves: { walking: 4, running: 8 },
    description: "A low, striped badger whose bristles are bundles of iron filings rooted in the skin. At dawn it backs out of the railway embankment, combing its shoulders against the sleepers, and the rust-red bristles fan up whenever a train approaches. It digs through loose spoil and picks up buried iron as it goes, and its cubs know their mother by the jingle of her coat. Railwaymen call it the Fileback.\n\nFound: a railway cutting.\n\nHook: A widow recognises a numbered iron key caught in its fan. Her husband was the last man locked into the collapsed works.",
    actions: [
      combat("Shoulder Charge", "Barges into a target, who takes the damage and is shoved 5 ft sideways on a failed save.", { save: ["might", 13], dmg: ["1d4", "bludgeoning"] }),
      combat("Raise Hackles", "Stands still and fans its iron bristles. Until its next turn, anyone who touches its back takes 1 piercing damage.", { self: true, lasts: [1, "round"] }),
      explore("Sift the Spoil", "Rolls in loose soil to pull buried iron into its coat. Brass and gold stay behind."),
      explore("Call the Litter", "Rattles its coat at the sett entrance. Hidden cubs scratch back from the nearest hollow wall."),
    ],
  },
  {
    id: "c", name: "Crow", type: "beast", height: 0.45, moves: { walking: 3 },
    description: "A crow with a second, smaller ivory bill beneath its beak. The upper beak caws for scraps; the lower speaks in the voice of the last person who fed it, and between meals the two argue over single words. The flock nests above the interview rooms at Scotland Yard and lines its nests with twists of paper, favouring pages that smell of fresh ink. The constables call it the Second Witness.\n\nFound: the roof of Scotland Yard.\n\nHook: A magistrate orders the birds fed before an inquest. One of them still has the gaoler's confession in its throat.",
    actions: [
      combat("Double Peck", "Pecks with both bills. On a failed save the target takes the damage and the crow snatches anything small they were holding out.", { save: ["agility", 12], dmg: ["1d4", "piercing"] }),
      combat("Countermand", "One listener within 30 ft hears a familiar voice order them to halt, and can't move until their next turn on a failed save. It works once on each listener.", { save: ["wisdom", 12], range: 30, fx: "Can't move", lasts: [1, "turn"] }),
      explore("Give Evidence", "Repeats the last sentence it heard while eating, pauses and background noise included. Feeding it again overwrites the recording."),
      explore("File Away", "Folds a damp document into a tight wad and flies it up to the nest."),
    ],
  },
  {
    id: "d", name: "Donkey", type: "beast", height: 1.3, moves: { running: 10 },
    description: "A patient costermonger's donkey with tall ears of thin blue membrane, veined like leaded windows. Hold a newspaper behind them and you can see the print tremble whenever a cart moves two streets away. Years of sleeping over a buried telegraph conduit have taught it to sort the noises of London by depth. The costers call it the Blue Listener.\n\nFound: a costers' yard.\n\nHook: The donkey refuses to cross a new courtyard. Beneath the flagstones someone has been wheeling a hospital trolley in circles.",
    actions: [
      combat("Panic Kick", "Lashes out with both hind legs at a target behind it.", { save: ["agility", 13], dmg: ["1d6", "bludgeoning"] }),
      combat("Ringing Bray", "Brays at a pitch that sets glass singing. Everyone within 15 ft drops one fragile object they're holding on a failed save.", { save: ["fortitude", 11], burst: 15 }),
      explore("Sound the Paving", "Stops over a hollow under the street and turns both ears towards its nearest open end."),
      explore("Remember the Cart", "Follows a distinctive wheel squeak through fog for half a mile. A smear of grease on the axle throws it off."),
    ],
  },
  {
    id: "e", name: "Eel", type: "aquatic", height: 1.2, featured: "swimming", moves: { crawling: 2 },
    description: "A long black river eel ringed with blue hoops that light up as it draws charge from the cables under the Thames. Coins stick flat to its wet sides, and in the dark the row of little royal profiles seems to swim by itself. Ferrymen count the lit hoops to reckon how much fare money they'll lose tonight, and call it the Farthing Current.\n\nFound: a Thames landing stage.\n\nHook: Every penny from a sealed relief box turns up in its cache under the steps. The box itself is still heavy.",
    actions: [
      combat("Shock", "Discharges into one wet target within 5 ft, and one of its hoops goes dark.", { save: ["fortitude", 12], dmg: ["1d4", "lightning"] }),
      combat("Slip Free", "Once per scene, sheds a sleeve of slime to escape a grip and swims 10 ft away.", { self: true, kind: "reaction" }),
      explore("Collect the Toll", "Sweeps loose coins along the mud into a cache under the steps, sorted by size."),
      explore("Find the Cable", "Swims towards a live submerged cable. Its hoops light in sequence from snout to tail as it gets close."),
    ],
  },
  {
    id: "f", name: "Fox", type: "beast", height: 0.4, featured: "running", moves: { walking: 5, climbing: 3 },
    description: "A red fox with two white-tipped brushes. In thick fog each tail casts the likeness of a whole fox, so two animals seem to go round opposite sides of a cab and only one comes out. The illusion lasts only while the tips stay white. Scullery maids know the real one by the tick of a cracked hind claw on the cobbles. The mews call it the Fork in the Fog.\n\nFound: a Baker Street mews.\n\nHook: Two witnesses place the same stolen glove at opposite ends of the mews. The laundress has its mate.",
    actions: [
      combat("Hamstring", "A darting snap at the legs. On a failed save the target takes the damage and moves at half speed through their next turn.", { save: ["agility", 13], dmg: ["1d4", "slashing"], lasts: [1, "turn"] }),
      combat("False Brush", "In fog, one pursuer within 20 ft chases a phantom fox 10 ft towards open ground on a failed save.", { save: ["wisdom", 13], range: 20 }),
      explore("Split the Trail", "Drags a separate scent on each tail and leaves both on the gateposts at a fork."),
      explore("Wash the Tips", "Looks for clean laundry water after a crossing. A dab of soot on each brush spoils the illusion until it's washed off."),
    ],
  },
  {
    id: "g", name: "Goose", type: "beast", height: 0.9, moves: { swimming: 3, flying: 15 },
    description: "A grey goose with a pleated crimson throat that fills with air from the post office compressors. The porters once kept it to warn of strangers; now they set their watches by the folds of its neck, one pleat filling with each stroke of the machines. Fully inflated, it waddles backwards, eyes watering, until someone opens a sorting hatch and lets it blow. The porters call it the Union Bellows.\n\nFound: the pneumatic post sorting office.\n\nHook: One tube answers with a human whistle. The office plans show it ending in solid masonry.",
    actions: [
      combat("Wing Cuff", "Buffets a target with a wing. On a failed save they take the damage and are turned to face the goose.", { save: ["might", 12], dmg: ["1d4", "bludgeoning"] }),
      combat("Blowback", "When inflated, empties its throat in a 15 ft gale. Everyone in the line is knocked prone on a failed save, and loose paper flies the full distance.", { save: ["might", 13], line: 15, fx: "Prone" }),
      explore("Take Pressure", "Spends a minute inflating beside a running compressor, briefly slowing the post."),
      explore("Answer the Tube", "Answers a whistled note by honking into the matching hatch. A listener at the far end hears it."),
    ],
  },
  {
    id: "h", name: "Hare", type: "beast", height: 0.5, featured: "running", moves: { walking: 4, jumping: 15 },
    description: "A brown hare with a pair of black fronds between its long ears that unfurl at the first tap of a telegraph key. With its feet on damp earth it feels each message as a run of tiny shocks. It sleeps in hollows worn smooth by generations of nervous heels, and the fresh hollows all point at the same unmarked grave. The railwaymen call it the Mourning Aerial.\n\nFound: the cemetery railway siding.\n\nHook: A clerk recognises his own dismissal notice in the marks it tapped out. It bears tomorrow's date.",
    actions: [
      combat("Drum", "Drums its hind feet against one target within 5 ft, who takes the damage and is deafened for a turn on a failed save.", { save: ["fortitude", 11], dmg: ["1d3", "bludgeoning"], fx: "Deafened", lasts: [1, "turn"] }),
      combat("Break Cover", "Leaps 15 ft over a low obstacle into cover. A watcher who passes a Wisdom 13 save sees where it lands.", { self: true }),
      explore("Take Dictation", "Taps the strongest nearby transmission into soft earth as long and short marks. They last until it rains."),
      explore("Go to Ground", "Folds its fronds and lies flat whenever the wires fall silent. Stop the key and you can approach unheard."),
    ],
  },
  {
    id: "i", name: "Ivy bee", type: "beast", height: 0.05, featured: "flying", moves: { crawling: 1 },
    description: "A thumb-sized green bee that carries an amber honeycomb on its back like a bustle. Each cell holds a different smell from the rooms on its round. The colony grew in a tenement wall soaked in cheap furniture polish, and at dusk it calls at every household to collect a little wax, even from rooms whose tenants left months ago. The tenants call it the Rent Collector.\n\nFound: the air bricks of a tenement.\n\nHook: The landlord swears the top floor is empty. Its cell smells of hot soup and carbolic soap.",
    actions: [
      combat("Sting", "On a failed save the target takes the damage and reeks of furniture polish until they wash.", { save: ["fortitude", 11], dmg: ["1d3", "poison"] }),
      combat("Seal the Vent", "Plugs a thumb-sized opening within reach with wax. Picking it clear takes an action.", { self: true }),
      explore("Make the Round", "Visits rooms in a fixed order, pausing at hidden air bricks. Fresh wax draws it out early."),
      explore("Trade a Scent", "Swaps a full scent cell for a shaving of beeswax. Warming the cell in your fingers releases the smell it holds."),
    ],
  },
  {
    id: "j", name: "Jellyfish", type: "aquatic", height: 0.25, featured: "swimming",
    description: "A jellyfish the size of a dinner plate with a red human handprint spread inside its bell. The print grows from the bell's nerves and changes whenever a swimmer touches it. At high water it presses against the dock windows like a man asking to be let in. The dredgers know one specimen by its missing little finger, and call the creature the Drowned Signature.\n\nFound: the dock impound basin.\n\nHook: The print matches a dock official who signed his pension papers in front of witnesses an hour after he drowned.",
    actions: [
      combat("Trailing Sting", "Lashes one target within 10 ft in the water. On a failed save they take the damage and let go of whatever they're holding.", { save: ["fortitude", 12], dmg: ["1d4", "acid"], range: 10 }),
      combat("False Distress", "Waves its hand as if drowning. One onlooker within 20 ft spends their next move heading for the water's edge on a failed save, stopping at the brink.", { save: ["wisdom", 11], range: 20 }),
      explore("Take an Impression", "Copies the palm of anyone who touches it and keeps it until the next high tide, when the old outline dissolves."),
      explore("Stamp the Glass", "Leaves its print in red mucus on a smooth underwater surface. Cold water preserves it."),
    ],
  },
  {
    id: "k", name: "Kingfisher", type: "beast", height: 0.2, featured: "flying", moves: { walking: 1 },
    description: "A kingfisher with a long bill of clear glass, grown from years of feeding in the glassworks outflow. When it streaks across the canal a little rainbow opens beneath it. It spots fish by splitting the reflected sky into bands, and under a bridge it watches for the tiny breaks a swimmer makes drawing breath. The glassblowers call it the Cutwater Glazier.\n\nFound: a canal-side glassworks.\n\nHook: A locked counting house has a neat round hole in its skylight. On the desk lies a single wet minnow.",
    actions: [
      combat("Prism Dive", "After flying at least 10 ft, it stabs one target at the water's surface.", { save: ["agility", 13], dmg: ["1d4", "piercing"] }),
      combat("Flash", "In direct light, it throws a beam of split sunlight at one target within 20 ft, who can't see distant things for a turn on a failed save.", { save: ["agility", 12], range: 20, lasts: [1, "turn"] }),
      explore("Read the Ripple", "Hovers over movement under the water and tracks it, even through murk."),
      explore("Cut a Pane", "Scores a circle in thin window glass to reach a bright lure inside. A cloth over the lure stops it."),
    ],
  },
  {
    id: "l", name: "Lobster", type: "aquatic", height: 0.7, moves: { swimming: 3 },
    description: "A lobster as long as a man's arm with one immense claw of white porcelain, blue veins showing just under the glaze. Fed on kitchen scraps and chips of the dinner service, it has learnt the ring of a sound plate and drags the cracked ones off to build its burrow. The night cook hears plates clink in the empty washroom and calls it the China Porter.\n\nFound: a hotel scullery.\n\nHook: The missing ambassador's soup tureen rings hollow. The lobster will trade it for a cracked blue saucer.",
    actions: [
      combat("Clamp", "Seizes a target in the porcelain claw. On a failed save they take the damage and are held until the lobster moves or they spend an action pulling free.", { save: ["might", 13], dmg: ["1d4", "bludgeoning"], fx: "Grappled" }),
      combat("Porcelain Guard", "Raises the claw as a shield. Until its next turn, the next hit from in front of it deals 3 less damage.", { self: true, kind: "reaction" }),
      explore("Test the Service", "Taps every dish in reach and sets aside anything cracked or with a false bottom."),
      explore("Mend the Shell", "Once a night, clamps a matching shard against a chip for ten minutes to regain 1d4 health."),
    ],
  },
  {
    id: "m", name: "Mole", type: "beast", height: 0.25, featured: "crawling", moves: { walking: 2 },
    description: "A mole the size of a terrier with broad brass-coloured hands and a pink star of a nose sensitive enough to feel a pulse through brick. It works the old mortar below Scotland Yard's last occupied landing, and each morning five bright scratches appear on a different cell door. When a pulse stops, it carefully fills the passage in behind it. The gaolers call it the Brass Sexton.\n\nFound: the lower cells of Scotland Yard.\n\nHook: The official returns list six prisoners below. The mole taps seven times, then starts digging under the clerk's stool.",
    actions: [
      combat("Undermine", "Collapses the ground under one creature standing on loose earth above it. On a failed save they take the damage and fall prone.", { save: ["agility", 12], dmg: ["1d3", "bludgeoning"], fx: "Prone" }),
      combat("Seal the Tunnel", "Pulls loose earth across a passage up to 3 ft wide. Clearing it takes two actions.", { self: true }),
      explore("Count the Living", "Laid against a still palm, it taps once for each separate heartbeat behind a wall."),
      explore("Follow the Quiet", "Digs towards a slowing pulse, and gives up if loud footsteps drown it out."),
    ],
  },
  {
    id: "n", name: "Newt", type: "aquatic", height: 0.1, moves: { crawling: 2 },
    description: "A translucent newt whose bones are full of settled phosphor, so its green skeleton glows through a folded shirt. Laundry girls hold it up to the light to count the dark gaps between its vertebrae; each gap marks a week when the match factory stopped dumping waste into the wash. They call it the Lucifer's Clerk.\n\nFound: the match factory washhouse.\n\nHook: The factory closed six weeks ago. A hatchling has six bright bands, and the washhouse floor is warm.",
    actions: [
      combat("Cold Flare", "Flashes its bones at one adjacent watcher, who sees only a green afterimage until the end of their next turn on a failed save.", { save: ["fortitude", 11], fx: "Blinded", lasts: [1, "turn"] }),
      combat("Drop the Tail", "Once a week, sheds a wriggling, glowing tail to break a hold and slips 5 ft away.", { self: true, kind: "reaction" }),
      explore("Read the Rinse", "Within a minute its bones brighten in contaminated water and dim in clean water."),
      explore("Trace the Seam", "Crawls along the wettest seam in a wall, leaving a glowing trail that lasts ten minutes."),
    ],
  },
  {
    id: "o", name: "Owl", type: "beast", height: 0.35, featured: "flying", moves: { walking: 1 },
    description: "A barn owl with four orange eyes that roosts in the clock case of an Underground platform. The upper pair watches the platform; the lower pair follows movements in yesterday's dust. The station master pays a boy to paint over the eyes on the posters, but it makes little difference. Its pellets hold punched tickets folded lengthwise like tiny ledgers. The night staff call it the Double Watch.\n\nFound: an Underground platform at night.\n\nHook: At midnight it follows passengers through a tiled wall where the oldest timetable still shows a connection.",
    actions: [
      combat("Silent Stoop", "Drops on a target from above. On a failed save they take the damage and lose one loose item to its talons.", { save: ["agility", 13], dmg: ["1d4", "slashing"] }),
      combat("Hold the Gaze", "A creature within 15 ft who meets both pairs of eyes relives its last step on a failed save, moving 5 ft back if that's safe.", { save: ["sanity", 12], range: 15 }),
      explore("Read Yesterday", "Follows a day-old trail across undisturbed dust. Sweeping a strip breaks the trail."),
      explore("Change the Watch", "Closes one pair of eyes at each chime. For a minute at a time it sees only the past or only the present."),
    ],
  },
  {
    id: "p", name: "Pigeon", type: "beast", height: 0.3, featured: "flying", moves: { walking: 2 },
    description: "A pigeon with silver scales across its crop, a legacy of the photographic rooms above the telegraph office. Each scale keeps the last bright thing it saw, so when clerks lean out to throw crumbs a dozen little copies of their faces tilt up to meet them. A flock leaving at dawn carries whole pages away in pieces. The clerks call it the Looking-Glass Post.\n\nFound: the Downing Street Telegraph Office.\n\nHook: One reflected dispatch carries the signature of a clerk who can't write. Another bird has the hand that signed it.",
    actions: [
      combat("Mirror Flash", "In lamplight, one watcher within 15 ft loses track of the bird until it lands on a failed save.", { save: ["wisdom", 12], range: 15 }),
      combat("Window Rush", "Flies straight at a target, who takes the damage and drops one sheet of paper on a failed save.", { save: ["agility", 11], dmg: ["1d3", "bludgeoning"] }),
      explore("Take a Picture", "Holds still before a bright page for ten seconds and captures a reversed fragment of it."),
      explore("Develop", "In darkness, the captured fragment appears on the nearest pale wall. A new picture erases it."),
    ],
  },
  {
    id: "q", name: "Quail", type: "beast", height: 0.18, featured: "running", moves: { walking: 4, flying: 15 },
    description: "A small brown quail with a crest of soft red sealing wax. It came into the probate registry in a hamper of game, escaped into the warm shelving, and now lives on the seals of old wills. When it settles to sleep, its waxy crest takes a perfect impression of whatever is above it. The registry clerks call it the Penny Seal.\n\nFound: the probate registry.\n\nHook: Three wills bear the same perfect seal. Only one has the print of a tiny feather in it.",
    actions: [
      combat("Hot Wax", "Shakes hot wax at one face within 5 ft. On a failed save the target takes the damage and must spend an action clearing an eye.", { save: ["agility", 11], dmg: ["1d3", "fire"] }),
      combat("Flush", "Bursts 10 ft out of cover. One startled creature nearby must follow it at once unless it passes the save.", { save: ["wisdom", 11], range: 10 }),
      explore("Lift a Seal", "Spends a minute warming a wax seal off a document without tearing the paper."),
      explore("Copy a Seal", "Nests under a raised design and carries its impression in its crest until its next warm meal."),
    ],
  },
  {
    id: "r", name: "Rat", type: "beast", height: 0.12, featured: "climbing", moves: { walking: 6, swimming: 3 },
    description: "A rat with a tail of braided copper wire. Before crossing the dynamo vault floor it wraps its tail round a pipe, and every clock in the vault misses a beat. Under its nest lies a tidy heap of coloured insulation, stripped from the cables and sorted by taste. The watchman has learnt to tell it from ordinary rats by the sound, and calls it the Copper Runner.\n\nFound: the dynamo vault.\n\nHook: A bell rings in the Yard whenever a vault clock stalls. Its label reads \"Condemned landing\".",
    actions: [
      combat("Tail Lash", "Lashes a target within 5 ft with its copper tail. On a failed save they take the damage and drop any metal object they're holding.", { save: ["agility", 12], dmg: ["1d4", "lightning"] }),
      combat("Blackout", "Once per scene, beside a live conduit, it puts out every electric light in the room until its next turn.", { self: true, lasts: [1, "round"] }),
      explore("Bridge the Break", "Spans a hand-wide gap in an old bell circuit with its tail, ringing the bell at the far end."),
      explore("Sort the Scraps", "Carries each coloured scrap to the matching pile. Follow a marked scrap to find the nest."),
    ],
  },
  {
    id: "s", name: "Snail", type: "beast", height: 0.08, featured: "crawling", moves: { climbing: 1 },
    description: "A snail whose shell is a spiral of hard coal built round a slow red fire. Hold a palm near the opening and it feels as warm as a sleeping cat. It crawls against the draught in cold grates, trailing a single orange spark, and in winter whole streets pass it from hearth to hearth in a chipped teacup. The coalmen call it the Banked Fire.\n\nFound: a coal merchant's cellar.\n\nHook: Every hearth on the street has gone cold except one, in a cellar that was bricked up last spring.",
    actions: [
      combat("Spit Clinker", "Spits a hot cinder at one target within 10 ft.", { save: ["agility", 11], dmg: ["1d4", "fire"], range: 10 }),
      combat("Bank Down", "Withdraws into its shell until its next turn, taking 2 less damage from each hit. Water forces it out.", { self: true }),
      explore("Keep the Heat", "Warms a small room overnight on a handful of coal and leaves a perfect spiral of ash."),
      explore("Find a Draught", "Crawls towards incoming air, even through a painted-over grille. A saucer of water turns it aside."),
    ],
  },
  {
    id: "t", name: "Toad", type: "beast", height: 0.15, featured: "jumping", moves: { walking: 2, swimming: 3 },
    description: "A squat toad with a pair of violet throat sacs as big as plums. The sacs fill with the sweet vapour from the infirmary wash and empty with a little sigh, and in the hush that follows even the mice lie down together. The night nurse hangs two purple stockings on the line as a warning. The laundry girls call it the Violet Matron.\n\nFound: the infirmary laundry.\n\nHook: The toad spends every round beside one empty cot. Under its mattress a speaking tube carries the sounds of a struggle.",
    actions: [
      combat("Lullaby", "When its sacs are full, it exhales a sleepy vapour in a 5 ft radius. Everyone caught grows drowsy and loses their next move on a failed save.", { save: ["fortitude", 12], burst: 5, fx: "Can't move", lasts: [1, "turn"] }),
      combat("Tongue Snatch", "Flicks its tongue up to 10 ft. On a failed save the target takes 1 damage and loses a small held object to it.", { save: ["agility", 12], dmg: ["1d1", "bludgeoning"], range: 10 }),
      explore("Make the Rounds", "Hops from bed to bed, pausing longest beside the most restless sleeper."),
      explore("Air the Linen", "Draws vapour from a damp sheet for ten minutes to refill one sac. Open windows stop it refilling."),
    ],
  },
  {
    id: "u", name: "Sea urchin", type: "aquatic", height: 0.15, featured: "crawling",
    description: "A sea urchin with one green eye staring out through a forest of ivory spines. It arrived at the marine specimen room in Thames water, and now its needles turn to follow the blood in any wrist held near the tank. The eye closes when the tide turns, but the spines keep pointing at the nearest warm body, through wood or glass. The curator calls it the Ivory Compass.\n\nFound: the marine specimen room.\n\nHook: Every spine points down through the floor of the locked museum. The curator insists the room below holds only wax models.",
    actions: [
      combat("Bristle", "Until its next turn, the first creature to touch it takes 1d4 piercing damage.", { self: true, kind: "reaction", dmg: ["1d4", "piercing"] }),
      combat("Drowning Stare", "One watcher within 10 ft feels themselves underwater and can't speak until their next turn on a failed save.", { save: ["sanity", 11], range: 10, lasts: [1, "turn"] }),
      explore("Take a Bearing", "Points at the nearest warm body within 20 ft. A hot water bottle can pull the spines off course."),
      explore("Tell the Tide", "Shuts its eye for exactly one minute at slack water, even far inland."),
    ],
  },
  {
    id: "v", name: "Water vole", type: "aquatic", height: 0.12, featured: "swimming", moves: { walking: 4, climbing: 3 },
    description: "A round brown water vole with long white whiskers that glow wherever they touch water moving through brickwork. It sits halfway down a forgotten well, combing its whiskers with both paws and drinking only from the unlit tips. Water drawn after dark holds a few pale hairs that shine for a moment on the lip of the bucket. The parish calls it the Wick Reader.\n\nFound: an unmapped parish well.\n\nHook: Its brightest whisker points up the shaft. Something is pumping water from the parish well into the roofs.",
    actions: [
      combat("Whisker Flash", "Flashes its whiskers in a nearby face. On a failed save the target loses sight of the vole until its next turn.", { save: ["agility", 12] }),
      combat("Tow Under", "In water, drags a target 5 ft and bumps them against the bank.", { save: ["might", 11], dmg: ["1d3", "bludgeoning"] }),
      explore("Survey a Leak", "Sweeps its face along a wall and lights up the outline of every fresh seep."),
      explore("Choose a Cup", "Tests still water with its whiskers and drinks from the cleanest vessel first."),
    ],
  },
  {
    id: "w", name: "Weasel", type: "beast", height: 0.4, featured: "running", moves: { walking: 6, climbing: 5 },
    description: "A weasel long enough to lie across a newspaper column, whose paws soak up fresh ink, type and all. It leaves black handprints even on clean linen, and in its sleep it runs through the day's edition and prints a broken copy on its bedding. Compositors keep it away from the corrections tray with a saucer of cream, and call it the Black Compositor.\n\nFound: a Fleet Street pressroom.\n\nHook: Tomorrow's obituary column has a white gap in it. The editor will pay double for the nest if it reaches him unopened.",
    actions: [
      combat("Strike Out", "Swipes an inky paw across a face. On a failed save the target takes the damage and can't read until they wipe their eyes clean.", { save: ["agility", 13], dmg: ["1d3", "slashing"] }),
      combat("Ink Slick", "Leaves a slick 10 ft trail of ink. The first creature to cross it this turn slips and falls prone on a failed save.", { save: ["agility", 12], line: 10, fx: "Prone" }),
      explore("Lift a Line", "Walks across wet print and carries off a sentence, leaving a white track through the page."),
      explore("Print in Its Sleep", "Reprints the last line it lifted across its nest in paw-sized pieces. Cream makes it sleepy."),
    ],
  },
  {
    id: "x", name: "X-ray tetra", type: "aquatic", height: 0.05, featured: "swimming",
    description: "A tiny clear-bodied fish whose golden vertebrae mesh like the wheels of a clock. It came upriver in a jar packed between crates of watch parts. It swims one circuit of its tank every minute and falters whenever a nearby mechanism misses a beat, so its keeper has stopped winding the clocks in the front room. The watchmaker calls it the Second Hand.\n\nFound: a watchmaker's aquarium.\n\nHook: Every night the fish stalls in perfect time with the dynamo vault. The watchmaker sold its twin to a prison chaplain.",
    actions: [
      combat("Skip a Beat", "Once per scene, one observer within 10 ft loses their next move as the fish seems to jump ahead in time, on a failed save.", { save: ["sanity", 12], range: 10, fx: "Can't move", lasts: [1, "turn"] }),
      combat("Snap", "Bites a hand put in its water. On a failed save the target takes the damage and pulls back from the tank.", { save: ["agility", 11], dmg: ["1d3", "piercing"] }),
      explore("Keep Time", "Paces out exact minutes in still water. Any disturbance resets the circuit to the start."),
      explore("Find the Fault", "Breaks formation beside a faulty clock within 10 ft, jerking each time the fault recurs."),
    ],
  },
  {
    id: "y", name: "Yellowhammer", type: "beast", height: 0.17, featured: "flying", moves: { walking: 1 },
    description: "A yellowhammer whose black tail has grown into two stiff prongs that hum at a single pitch, like a tuning fork. Raised in the rafters above the music hall orchestra, it courts by finding a room's most resonant note and holding it until the gas globes start to sing, and it always looks down from the rigging at the exact moment a singer draws breath. The stagehands call it the Pitch Clerk.\n\nFound: the flies above a music hall stage.\n\nHook: The bird gives the cue for a trapdoor that disappeared in the refit. Something under the stalls applauds.",
    actions: [
      combat("Shriek", "Hits a piercing high note. Everyone within 10 ft who can hear takes the damage and is deafened for a turn on a failed save.", { save: ["fortitude", 12], dmg: ["1d3", "thunder"], burst: 10, fx: "Deafened", lasts: [1, "turn"] }),
      combat("Cancel the Call", "Silences one call or shout within 20 ft by matching its pitch. It can't sing again until its next turn.", { range: 20, kind: "reaction" }),
      explore("Tune the House", "Sings up a scale. A hidden cavity answers with a sustained hum."),
      explore("Take a Cue", "Repeats a whistled stage cue after exactly eight beats. A soft hood keeps it quiet."),
    ],
  },
  {
    id: "z", name: "Zebra", type: "beast", height: 1.4, featured: "running", moves: { walking: 5 },
    description: "A zebra mare whose black stripes peel free at one end in the smoke of the goods yard and stream behind her like funeral ribbons. She went missing from a travelling menagerie somewhere between the van and the ramp; witnesses saw only a gust of black ribbon. When frightened she winds her stripes round the nearest post and waits for the train to pass. The yardmen call her the Loose Mourner.\n\nFound: the menagerie goods platform.\n\nHook: A black ribbon tied to the condemned landing rail points towards the royal carriage. Her groom begs for ten minutes before the police arrive.",
    actions: [
      combat("Trample", "After a straight run of at least 15 ft, she hits one target, who takes the damage and is knocked prone on a failed save.", { save: ["agility", 13], dmg: ["1d6", "bludgeoning"], fx: "Prone" }),
      combat("Mourning Ribbon", "Lashes a stripe round one target within 10 ft, who is tethered on a failed save until they spend an action unwinding it or she bolts.", { save: ["might", 13], range: 10, fx: "Grappled" }),
      explore("Dress the Rail", "Leaves a loose stripe tied at each place she stops. For the next hour it curls towards her."),
      explore("Come to the Groom", "A familiar two-note whistle draws her out of the smoke. Given oats, she lets one person lead her."),
    ],
  },
];
