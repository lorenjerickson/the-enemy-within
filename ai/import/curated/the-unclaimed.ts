import { combat, explore, type Curated } from "./types.ts";

/**
 * Batch 2, "The Unclaimed": the grotesquely mutated people. Most keep their catalogue names; a few that didn't say
 * what they are were renamed, and the old name is kept in the description. Each names the person they were (batch 3).
 */
export const THE_UNCLAIMED: Curated[] = [
  {
    id: "a", name: "The Dead Letter Stag", type: "humanoid", height: 2.3, moves: { running: 9 },
    description: "Once Edwin Pike, a telegraph clerk. His skull has forked into a rack of copper nerves like antlers, forcing the two halves of his face apart as the tines grow, and blue sparks jump the gap where his forehead used to be. The little teeth along the branches chatter whenever a telegram comes in. He still takes off his spectacles to get through a doorway; the rest of his head takes rather longer. The night he received his own death notice, he tore up the office floor looking for whoever sent it.\n\nFound: the Downing Street Telegraph Office.\n\nHook: His death notice was sent from a room in Scotland Yard that has no telegraph key. Edwin wants a living witness at each end before he answers it.",
    actions: [
      combat("Arc", "Sparks leap to one person within 15 ft who is touching metal. On a failed save they take the damage and let go of it.", { save: ["fortitude", 12], dmg: ["1d4", "lightning"], range: 15 }),
      combat("Overload", "Once per scene, every listener within 10 ft spends their next action reciting the same string of numbers on a failed save.", { save: ["intellect", 12], burst: 10, fx: "Incapacitated", lasts: [1, "turn"] }),
      explore("Tap the Wire", "Stands still for a minute and recites the traffic on the nearest telegraph line. Two messages sent at once come out interleaved."),
      explore("Take This Down", "Say \"Pike, take this down\" and he offers a cuff for dictation. He can send one sentence to the last office he heard from."),
    ],
  },
  {
    id: "b", name: "Mother Monday", type: "humanoid", height: 1.7, moves: { running: 6 },
    description: "Once Ruth Bell, forewoman of the parish steam laundry. Her ribs have swung open like cabinet doors, and between them vast red lungs swell in wet pleats, each with a row of mouths along its hem. She takes one breath at the start of a shift and lets it out in instalments; at full pressure her grey head nearly vanishes into the folds. Shut the steam off too quickly and the mouths scream in the voices of the women lost in the washhouse.\n\nFound: the parish steam laundry.\n\nHook: Someone is buying back every laundry ticket from the fatal shift. Ruth will hand over the last bundle to anyone who'll deliver the messages in person.",
    actions: [
      combat("Scalding Sigh", "Breathes a 10 ft cone of steam. Everyone caught takes the damage on a failed save. After a second use she has only cold air left.", { save: ["agility", 12], dmg: ["1d4", "fire"], cone: 10 }),
      combat("Draw In", "Inhales hard. Loose cloth and one person within 10 ft are pulled to her side unless they pass the save. Anyone tied to something holds fast.", { save: ["might", 13], range: 10 }),
      explore("Clear the Room", "Breathes in a roomful of smoke in ten seconds. She needs an open window to let it out safely."),
      explore("Air a Grievance", "Hand her a marked laundry ticket and she breathes its owner's last words at the washhouse into the matching sheet."),
    ],
  },
  {
    id: "c", name: "The Farthing Vigil", type: "humanoid", height: 1.6, moves: { running: 5 },
    description: "Once Agnes Shaw, who sat up with the dead for thirty years. Now she burns beside them. The left side of her face has melted down her black gown in thick ivory ropes of wax, and an eye peers from the wax at her waist, following every movement of the candle snuffer. Her fingers are wicks. Each night she presses her softening hands into her husband's death mask, and when the candles in her fingers catch, his lips begin to move.\n\nFound: a chapel of rest.\n\nHook: A coffin is due for burial at dawn. Its occupant's wick goes out every forty seconds, and the undertaker has started paying for extra candles.",
    actions: [
      combat("Wax Grip", "Seals one of the target's hands shut with hot wax for a turn, on a failed save, and burns them.", { save: ["agility", 12], dmg: ["1d3", "fire"], lasts: [1, "turn"] }),
      combat("Douse the Chapel", "Once per vigil, draws every open flame within 20 ft into her crown. Everyone watching is blinded for a turn on a failed save.", { save: ["fortitude", 11], burst: 20, fx: "Blinded", lasts: [1, "turn"] }),
      explore("Take a Likeness", "Cups a face for a minute and keeps its impression in her palms until they warm again. Cool water sets it for a day."),
      explore("Keep Watch", "Given a name, she burns a wick until that person next draws breath. For someone alive and asleep, it goes out almost at once."),
    ],
  },
  {
    id: "d", name: "The Left Luggage Man", type: "humanoid", height: 2.0, moves: { running: 10 },
    description: "Once Arthur Dell, a railway porter. His spine has come apart like a cheap travelling case: two humps of vertebrae grind together with his head trapped sideways between them, and his four arms bend twice between cuff and shoulder. Offer him a claim slip and the upper hands give up the parcel while the lower pair fight to keep it. Arthur apologises the whole time, even when the parcel is a person.\n\nFound: the cloakroom of a railway terminus.\n\nHook: Two people have claimed a trunk addressed to the morgue. Ask Arthur to weigh it and he whispers that it has been getting lighter with every breath.",
    actions: [
      combat("Check a Coat", "The lower hands grab the target by their clothes. On a failed save they're held until they shed the garment or spend an action pulling free.", { save: ["might", 13], fx: "Grappled" }),
      combat("Return to Sender", "Hurls a held target 10 ft into open space. On a failed save they land prone and take the damage.", { save: ["agility", 12], dmg: ["1d4", "bludgeoning"], fx: "Prone" }),
      explore("Balance the Load", "Carries two adults upstairs at walking pace, as long as each holds a matching numbered slip."),
      explore("Sort by Memory", "Blindfolded, matches a handle to the last hand that carried it. Identical gloves confuse the lower pair."),
    ],
  },
  {
    id: "e", name: "The Plate Widow", type: "humanoid", height: 1.6, moves: { running: 9 },
    description: "Once Leela Sen, a photographer. Above her mouth, her head has opened into a bouquet of fleshy pink eyelids, each one blinking at a different moment in time: one shows the room when the wallpaper was new, another has seen the building come down. A single black braid hangs from the mass. She still counts to three before she looks at anyone, and at the sight of a camera flash the flowers whip round to bury their lashes in the photographer's eyes.\n\nFound: under a photographer's skylight.\n\nHook: Leela foresees a constable collecting a portrait tomorrow. The sitter has been dead for ten years, and is waiting patiently on the stairs.",
    actions: [
      combat("Burn In", "One watcher within 20 ft sees the room as it once was and can't tell where anyone is now until their next turn, on a failed save.", { save: ["wisdom", 13], range: 20, fx: "Blinded", lasts: [1, "turn"] }),
      combat("Scatter Pollen", "Shakes pollen over one creature within 5 ft. On a failed save they take the damage and must blink away tears before they can move.", { save: ["fortitude", 11], dmg: ["1d3", "poison"] }),
      explore("Expose Yesterday", "Give her a sitter's name and keep still for a count of three. One iris shows their last visit to this room."),
      explore("Catch a Future", "A bud opens on one possible consequence of moving an object. Pluck it and that eye never opens again."),
    ],
  },
  {
    id: "f", name: "The Cinder Husband", type: "humanoid", height: 1.8, moves: { running: 8 },
    description: "Once Tom Vale, a boiler stoker. His lower jaw now reaches his belt, a cage of black bars round a fire so bright his cheeks shine like cracked porcelain, and his wedding ring has melted round one of his teeth. His wife reads his moods by the colour on the ceiling and brings him coal wrapped in old love letters. When the pipes upstairs go cold, he stops recognising her and starts looking for anything dry enough to burn.\n\nFound: a hospital boiler house.\n\nHook: The ward above was closed last winter, but Tom keeps the beds warm, because every evening someone taps on the pipes for more heat.",
    actions: [
      combat("Grate Bite", "Bites with the burning jaw. If his fire is out, the bite deals only 1d3 bludgeoning.", { save: ["agility", 13], dmg: ["1d6", "fire"] }),
      combat("Rake the Fire", "Once per feeding, coughs embers over a 5 ft patch within 15 ft. The first person to cross it this round takes 1d4 fire damage.", { range: 15, burst: 5, dmg: ["1d4", "fire"] }),
      explore("Keep Up Steam", "Heats a cold water tank in ten minutes by humming against its side. Afterwards he needs feeding."),
      explore("Read the Ashes", "Feed him a folded note and he repeats its words in the writer's voice. His wife's handwriting calms him at once."),
    ],
  },
  {
    id: "g", name: "The Widow of Low Water", type: "humanoid", height: 1.6, featured: "swimming", moves: { walking: 4 },
    description: "Once Nell Frost, a mudlark. Two great red gill fans have grown from either side of her head, pinching it between them, and a hundred finger-like gills along their edges pick at anything that comes close. Her red hair waves among them like an afterthought. The first man to find her thought an anemone had caught a woman by the chin. She pawned her wedding ring the morning she drowned, and still searches every passing hand for it.\n\nFound: the piles under a Thames ferry pier.\n\nHook: A pawnbroker offers a ring engraved with Nell's name. He wants the mud under the ferry searched before the police drag it.",
    actions: [
      combat("Drag for Gold", "One swimmer within 10 ft is pulled 5 ft towards her and loses a loose trinket on a failed save.", { save: ["might", 13], range: 10 }),
      combat("Close the Fans", "Snaps her fans round an adjacent target. On a failed save they take the damage and are blinded by gill threads until they get at least 5 ft away.", { save: ["agility", 12], dmg: ["1d4", "bludgeoning"], fx: "Blinded" }),
      explore("Taste the Mud", "Filters a handful of silt and spits out a bead of every metal in it. Gold makes her weep."),
      explore("Find a Crossing", "For a brass ring she guides a swimmer through the piles at slack tide. Pull away early and she takes your ring finger as a second fare."),
    ],
  },
  {
    id: "h", name: "The Hive Confectioner", type: "humanoid", height: 1.8, moves: { running: 8 },
    description: "Once Silas Webb, a confectioner at the sugar refinery, still known to his customers as Mr Sixpence a Pound. Above his moustache his face is all holes: amber honeycomb runs down from a swollen crown into his cheeks, and each time a grub turns over it knocks a milk tooth loose. The bees sell sweets in his voice, and if you ask for credit the whole head changes pitch. He still twists his moustache with a sugar-dusted thumb.\n\nFound: the sugar refinery.\n\nHook: The teeth under his counter are stamped with the same little crown as the charity hospital's dental plates. Silas will trade his daybook for one night without the buzzing.",
    actions: [
      combat("Open Shop", "Releases a swarm that fills a 10 ft radius for a round. Anyone who moves inside it takes the damage on a failed save.", { save: ["fortitude", 12], dmg: ["1d4", "poison"], burst: 10, lasts: [1, "round"] }),
      combat("Honey Trap", "Spits a clot of honey at one target within 15 ft. On a failed save one foot sticks fast until they spend an action freeing it.", { save: ["agility", 12], range: 15, fx: "Can't move" }),
      explore("Keep a Secret", "Whisper into a cell and it seals over. Warm the wax later and a dozen voices repeat the secret together."),
      explore("Follow the Sugar", "Sends a bee after a sweet bought at his counter. For an hour he can taste the air around it."),
    ],
  },
  {
    id: "i", name: "The Last Encore", type: "humanoid", height: 1.5, featured: "climbing", moves: { walking: 5, crawling: 6 },
    description: "Once Ada Tripp, a music hall contortionist. Her joints have turned inside out: her pelvis rides above her head and each arm has grown an extra backward hinge, so that from the gallery she looks like a cricket trying to climb out of a human suit. When she comes through the trapdoor, her knees appear first, then the soles of her boots, then the back of her smile. She waits for applause. Silence means the act has failed, and she must try it again on somebody else.\n\nFound: in the flies above a music hall stage.\n\nHook: The playbill lists a double act. Ada insists the other half of her is still on the far side of the dressing room mirror.",
    actions: [
      combat("Fold the Partner", "Folds a target into a heap. On a failed save they take the damage and fall prone. A prone target who claps makes her let go at once.", { save: ["agility", 14], dmg: ["1d4", "bludgeoning"], fx: "Prone" }),
      combat("Miss a Step", "Once a round, when an attack misses her, she folds through a gap at least a foot wide and crawls up to 10 ft.", { self: true, kind: "reaction" }),
      explore("Cross the Ceiling", "Crosses a ceiling on the backs of her hands, carrying a rope or a whispered message."),
      explore("Take a Bow", "Three measured claps bring her down to the stage for a minute. She'll answer questions if you address her by her billing."),
    ],
  },
  {
    id: "j", name: "The Two Appraisers", type: "humanoid", height: 1.75, moves: { running: 8 },
    description: "Once Alec Moss, a Limehouse pawnbroker. He has a neat grey moustache above a chin with no mouth in it: his mouths have moved to his palms and grown fat on the trade, the fingers creeping round the lips like the legs of a crab. The left mouth names a price. The right describes exactly how the article was stolen, so he keeps that hand in his pocket when respectable customers call.\n\nFound: a Limehouse pawnshop.\n\nHook: The right hand has started accusing the left of taking wedding rings from the river dead. Alec offers to close the shop and come quietly if someone will hold his hands apart.",
    actions: [
      combat("Take a Pledge", "A palm bites the target and keeps a small item they're holding, on a failed save. An empty hand pulls free without further harm.", { save: ["agility", 13], dmg: ["1d4", "piercing"] }),
      combat("Haggle", "Both mouths talk at once. One listener within 15 ft loses their next action trying to answer both, on a failed save. Muffling one palm ends it.", { save: ["wisdom", 12], range: 15, fx: "Incapacitated", lasts: [1, "turn"] }),
      explore("Assay", "Licks an object and names what it's made of, most valuable first. Plating tastes bitter."),
      explore("Redeem", "Shown the original ticket, he coughs up any pledged item small enough to swallow, even one sold years ago."),
    ],
  },
  {
    id: "k", name: "The Man in the Green Hood", type: "humanoid", height: 1.9, featured: "swimming", moves: { walking: 3 },
    description: "Once Isaac Green, a salvage diver who went down to clear a fouled propeller. Now his diving suit is empty at the neck except for a boiling mass of olive kelp that pours from his ears, nostrils and eye sockets, combing the wreck for daylight. Now and then one brown eye and a row of gold teeth line up into the face on his licence. Two tugs on a lifeline still mean home.\n\nFound: a sunken lighter barge.\n\nHook: A tug on Isaac's line gets an answer from beneath the riverbed. He'll show you the opening if you promise the salvage belongs to the crew.",
    actions: [
      combat("Foul the Line", "Kelp catches one target in the water within 15 ft by the ankle, on a failed save. An action untangles it; struggling instead deals 1d4 bludgeoning.", { save: ["agility", 13], range: 15, fx: "Grappled" }),
      combat("Kelp Forest", "Once per dive, fills a 10 ft radius with drifting fronds that block sight until the end of his next turn.", { burst: 10, fx: "Blinded", lasts: [1, "turn"] }),
      explore("Read the Current", "Lays his fronds against a hull and feels a current passing through any opening, however small."),
      explore("Answer the Line", "Two tugs on a line bring him to its far end. He carries up one object or one helpless diver, then retreats."),
    ],
  },
  {
    id: "l", name: "The Bone Milliner", type: "humanoid", height: 1.65, moves: { running: 7 },
    description: "Once Ellen Voss, a Spitalfields lacemaker who made collars light enough to send in a letter. Now a lace of ivory bone grows out through her shoulder blades and loops back into her cheeks, pinning her smile open. Every broken loop heals in a more intricate pattern. She sleeps standing in an empty wardrobe and wakes whenever someone nearby snaps a thread.\n\nFound: a Spitalfields workroom.\n\nHook: A constable's tunic has a folded warrant stitched into it before the cloth was cut. Ellen recognises the stitch as her own and asks what year it is.",
    actions: [
      combat("Snag", "Catches the clothing of a target within 5 ft on a failed save. An action frees the cloth; tearing loose instead deals 1d3 slashing.", { save: ["agility", 12], fx: "Grappled" }),
      combat("Open the Ruff", "Spreads her lace to block a doorway up to 8 ft wide for a round. Anyone forcing through takes the damage.", { self: true, dmg: ["1d4", "piercing"], lasts: [1, "round"] }),
      explore("Copy a Pattern", "Traces a raised surface with a growing loop and, in an hour, produces a delicate bone cast of it."),
      explore("Unpick an Alteration", "Given a garment and its wearer's name, unpicks every later alteration to reveal the original seams and any hidden pockets."),
    ],
  },
  {
    id: "m", name: "The Backward Barber", type: "humanoid", height: 1.75, moves: { running: 10 },
    description: "Once Len Crow, the barber at Pentonville. His face shattered the first time he saw himself in the new silvered glass, and each shard still holds a different instant of his scream. His arms are mirrored too: look closely and you can see what's happening behind you, a fraction too soon. One ear is still whole. He tucks a black curl behind it before asking how much the customer would like taken off.\n\nFound: the Pentonville prison shaving rooms.\n\nHook: Every facet shows a different customer until midnight. Then they all show the same uniformed man standing behind whoever is looking.",
    actions: [
      combat("Close Shave", "A razor-edged swipe. A target standing in front of a mirror also sees his scream and can't speak for a turn.", { save: ["agility", 13], dmg: ["1d4", "slashing"] }),
      combat("Borrow the Glare", "Turns a bright light on one creature within 20 ft. On a failed save its next attack strikes only a reflection.", { save: ["fortitude", 12], range: 20, fx: "Hampered", lasts: [1, "turn"] }),
      explore("Show the Back", "Stand between Len and a mirror to see the next ten seconds behind you. Shift your stance and the reflection changes."),
      explore("Keep the Customer", "An unpolished facet holds the face of the last person to sit in his chair. Shaving lather brings the image out."),
    ],
  },
  {
    id: "n", name: "The Red Baster", type: "humanoid", height: 1.6, moves: { running: 8 },
    description: "Once Lin Fong, a dockside seamstress. A thicket of steel needles grows from her back, each threaded with a red cord that runs under the skin of her face, so when she bends to her work the cords draw tight and gather her features into a rosette. She has to enter rooms sideways. Someone once cut a cord to help her; for three days she could feel his fingers as if they were her own.\n\nFound: a dockside alteration room.\n\nHook: For a week Lin has felt a stranger writing the same address over and over. The handwriting belongs to a dead clerk at Downing Street.",
    actions: [
      combat("Pin the Hem", "Flicks a needle at a target within 10 ft, pinning their clothing to a nearby surface on a failed save. An action pulls the needle out.", { save: ["agility", 13], range: 10, fx: "Can't move" }),
      combat("Gather", "Draws a pinned target 5 ft towards her, pulling the needle free.", { range: 10, dmg: ["1d4", "piercing"] }),
      explore("Baste a Passage", "Stitches a loose thread across a room. Until dawn, she feels how many people brush it and how fast they're moving."),
      explore("Share a Hand", "With permission, loops red thread round a wrist. For a minute she feels whatever that hand touches, even through a wall."),
    ],
  },
  {
    id: "o", name: "The Rector of Hollow Men", type: "humanoid", height: 2.6, moves: { running: 5 },
    description: "Once the Reverend Joel Gale, rector of the parish. A bank of brass organ pipes towers over his shoulders, each ending in a puckered pair of lips, and his bald face has sunk into his cassock collar with its eyes shut against the draught. He can preach a whole funeral service in harmony, and the parish still hears him breathe between verses. What he can't do is stop the congregation answering from inside him.\n\nFound: a disused organ loft.\n\nHook: A voice in the bass pipes is asking for a solicitor. The rector's burial register says its owner is still alive.",
    actions: [
      combat("Full Swell", "Blasts a 15 ft cone of sound. Everyone caught takes the damage and is pushed 5 ft away on a failed save.", { save: ["fortitude", 13], dmg: ["1d4", "thunder"], cone: 15 }),
      combat("Sing the Response", "One listener within 20 ft can only repeat his last words for a turn, on a failed save. It works once on each listener.", { save: ["sanity", 12], range: 20, lasts: [1, "turn"] }),
      explore("Call the Roll", "Speak a parishioner's name during a rest, and the matching pipe sings the last hymn they heard here."),
      explore("Sound the Nave", "A low note makes hollow walls hum. Stopping the lowest pipe with a glove buys a minute of silence."),
    ],
  },
  {
    id: "p", name: "The Second Mother", type: "humanoid", height: 1.65, moves: { running: 7 },
    description: "Once Dorothy Linn, a ward nurse. She broods clocks under her green coat: amber pouches sag from her arms and belly, each holding a wet little tangle of brass spring, blinking eye and impatient fingers. She writes each one's due time on her cuff. Touch one before it opens and every hand in the cluster reaches out through its membrane.\n\nFound: a Clerkenwell watchmaker's room.\n\nHook: All the watches from the infirmary stopped at once. One hand has walked to a sealed laundry copper and is knocking on it from the outside.",
    actions: [
      combat("Wind Tight", "Tiny fingers seize one wrist of a creature within 5 ft on a failed save, until it spends an action unwinding them.", { save: ["might", 12], fx: "Grappled" }),
      combat("Alarm", "A ripe pouch rings and falls quiet. Listeners within 10 ft take the damage and lose their next move on a failed save.", { save: ["fortitude", 12], dmg: ["1d3", "thunder"], burst: 10, fx: "Can't move", lasts: [1, "turn"] }),
      explore("Incubate", "Carries a stopped pocket watch for an hour. It comes out running backwards to the moment it stopped."),
      explore("Mind the Hour", "A hatched hand crawls to its original owner and tugs their sleeve at a time Dorothy chooses. It lasts until sunrise."),
    ],
  },
  {
    id: "q", name: "The Quicksilver Hatter", type: "humanoid", height: 1.8, featured: "crawling", moves: { walking: 4, climbing: 4 },
    description: "Once Samuel Clay, a hatter, still called the Felt King in the drying loft. He keeps his best hat jammed low to hold what's left of his face together. Mercury runs from under the brim, down one dark cheek and into the silver puddle where his arms end, and the puddle divides into dozens of long fingers that measure every head in reach, sometimes from inside the ear. A polite request for a fitting brings back his professional manners. He moves by flowing.\n\nFound: a hatters' drying loft.\n\nHook: A hat left at the loft fits exactly three men. Samuel insists they all came in wearing the same face.",
    actions: [
      combat("Take the Size", "A silver loop closes on one target within 10 ft. On a failed save it deals the damage and holds them until he moves or they spend an action slipping free.", { save: ["might", 12], dmg: ["1d4", "bludgeoning"], range: 10, fx: "Grappled" }),
      combat("Pour Away", "Once per scene, lets a blow pass through a liquid arm, taking 4 less damage. He needs a turn to gather himself again.", { self: true, kind: "reaction" }),
      explore("Feel the Floor", "Flows a fingertip under a closed door and describes the shoes on the other side."),
      explore("Keep the Measure", "Recalls the exact size of any head he has touched, and which hats hid a second lining."),
    ],
  },
  {
    id: "r", name: "The Parish Orchard", type: "humanoid", height: 2.8, featured: "walking",
    description: "Once Martha Reed, the cemetery gardener. Her feet have split into great knotted roots, each tip still carrying a yellow toenail, and two hundred yards of graveyard soil rise and fall with her breathing. Bark has pried her jaw open into a hollow where robins nest, though a strand of grey hair and a maroon dress still show through the trunk. She moves only slowly, dragging her roots. She turns violent when a spade touches an unmarked grave.\n\nFound: the cemetery greenhouse.\n\nHook: A line of empty coffins runs from the chapel to the hospital wall. Martha asks you to find names for what walks through them at night.",
    actions: [
      combat("Heave", "Bucks the soil under one creature within 15 ft, who falls prone and takes the damage on a failed save.", { save: ["agility", 13], dmg: ["1d4", "bludgeoning"], range: 15, fx: "Prone" }),
      combat("Put Down Roots", "Until her next turn she can't move or be moved, and everyone within 5 ft must pass a Might 13 save to leave.", { save: ["might", 13], burst: 5, fx: "Can't move", lasts: [1, "round"] }),
      explore("Read a Burial", "Tastes the soil for a minute and counts the coffins, empty plots and recent digging down to 10 ft."),
      explore("Offer Shelter", "Give her a name for an unmarked plot and she opens a hollow among her roots big enough to hide one adult."),
    ],
  },
  {
    id: "s", name: "Counsel for Both Sides", type: "humanoid", height: 1.8, moves: { running: 8 },
    description: "Once Horace Fitch, a barrister who won his last case and appealed it before leaving the room. His face has been pulling apart ever since. Two profiles strain in opposite directions under a split wig, joined by glistening strands of cheek and a single row of teeth that passes from mouth to mouth as each takes the floor. He fears a unanimous verdict more than death.\n\nFound: an empty assize court.\n\nHook: The city is petitioning to declare twenty-six people dead. Horace appears for both the city and the missing, and both his signatures are on the same affidavit.",
    actions: [
      combat("Objection", "Once per scene, one speaker within 20 ft chokes on the opposite of what they meant to say and loses their action, on a failed save.", { save: ["charisma", 13], range: 20, fx: "Incapacitated", lasts: [1, "turn"], kind: "reaction" }),
      combat("Cross-Examination", "Both faces interrogate one target within 10 ft, who takes the damage and backs off 5 ft on a failed save.", { save: ["sanity", 12], dmg: ["1d4", "psychic"], range: 10 }),
      explore("Argue the Facts", "Given a written accusation, each mouth names a different fact that would undermine it. Neither can invent evidence."),
      explore("Adjourn", "Ring the court bell and both faces fall asleep for a minute. The shared teeth keep grinding out a name."),
    ],
  },
  {
    id: "t", name: "The Silent Prima Donna", type: "humanoid", height: 1.7, moves: { running: 8 },
    description: "Once Clara Marr, an opera singer. Below her chin her throat has swollen into a second, toothless mouth, and pale little arms unfold from it to conduct. The small hands have their own opinions about tempo, and when Clara tries to speak they cover her face and feel along her jaw for a way to shut it. She can still sing a high, clear note through tightly closed lips.\n\nFound: an opera house dressing room.\n\nHook: Clara can name the doctor who examined the missing workers. Her hands are spelling out a warning about whoever is taking notes.",
    actions: [
      combat("Smother", "The throat hands clamp over the mouth of a target within 5 ft, silencing them on a failed save until they spend an action pushing free.", { save: ["agility", 13] }),
      combat("Crescendo", "After a full turn of uninterrupted singing, she shatters thin glass within 15 ft. Anyone beside the glass takes the damage on a failed save.", { save: ["agility", 12], dmg: ["1d4", "slashing"], burst: 15 }),
      explore("Sign the Score", "The hands spell out the words Clara has been forbidden to sing. Read from behind a mirror, the order reverses."),
      explore("Keep the Beat", "A steady beat on a tabletop keeps every hand busy for a minute, so Clara can speak privately."),
    ],
  },
  {
    id: "u", name: "The Black Canopy", type: "humanoid", height: 2.2, moves: { running: 9 },
    description: "Once Mr Abel Snow, an undertaker. His ribs have turned inside out and spread into a great umbrella of black skin, with his head and grey sideburns dangling beneath it. Every time someone shelters under him he grows another fingertip round the edge, and mourners have learnt to count them before stepping under. Rain on the membrane sounds like people trying to get out.\n\nFound: the cemetery gates.\n\nHook: A new fingertip wears a signet ring. The family will pay for its return, but Abel begs you to ask the finger first.",
    actions: [
      combat("Shut Fast", "Snaps the canopy closed. Everyone under it, within 5 ft, takes the damage and is enclosed on a failed save until he opens or they spend an action pushing out.", { save: ["agility", 13], dmg: ["1d4", "bludgeoning"], burst: 5, fx: "Restrained" }),
      combat("Catch the Wind", "Opens the canopy and sails 15 ft on a strong gust. A creature where he lands is knocked prone on a failed save.", { save: ["might", 12], range: 15, fx: "Prone" }),
      explore("Keep Off the Rain", "Shelters a mourner carrying a funeral card. Under the canopy, outside sounds vanish and the fingertips whisper the names of earlier guests."),
      explore("Trace the Procession", "In the rain he walks the most recent funeral route backwards without a wrong turn. A dry doorstep stops him."),
    ],
  },
  {
    id: "v", name: "The Claret Sister", type: "humanoid", height: 1.7, moves: { running: 7 },
    description: "Once Vera King, a glass inspector. Her blood vessels have outgrown her skin: great loops of clear glass rise over her shoulders and swing at her elbows, carrying scarlet blood with each slow heartbeat, and her head has blown out into a glass bulb that magnifies one eye enormously. She works the night shift alone, because a startled heartbeat can send a crack all the way round the room.\n\nFound: the annealing room of a glassworks.\n\nHook: Vera recognises the tonic given to every missing worker. The same batch is being served at a dinner in honour of the hospital governors.",
    actions: [
      combat("Swing a Loop", "Swings a heavy glass loop at one target within 10 ft. If it misses, she must steady the glass before using this again.", { save: ["agility", 12], dmg: ["1d4", "bludgeoning"], range: 10 }),
      combat("Red Lens", "In strong light, one watcher within 15 ft sees nothing but pulsing red for a turn, on a failed save.", { save: ["fortitude", 12], range: 15, fx: "Blinded", lasts: [1, "turn"] }),
      explore("Distil a Sample", "Draws a drop of liquid into an empty loop. Over a minute its colours separate, showing whether two samples came from the same batch."),
      explore("Listen Through Glass", "Rest a bottle against her wrist and she hears speech at the far end of any unbroken glass pipe it touches."),
    ],
  },
  {
    id: "w", name: "The Wheeled Cabman", type: "humanoid", height: 1.5, featured: "running", moves: { walking: 4 },
    description: "Once Alf Finch, a hackney cabman, now known in the yard as the Knacker's Cab. He runs on all fours, his hands spread into cartwheels of bone and wood with the fingers stretched taut between rim and hub, and every turn bends his thumbs the wrong way. His face has lengthened, but his moustache and greasy cap survive, and his striped collar cuts up under his ears. He still pulls up for a raised hand, unless he hears a whip.\n\nFound: a hackney carriage yard.\n\nHook: An empty hospital van left deep ruts going uphill and shallow ones coming down. Alf won't follow it unless someone rides beside him and keeps talking.",
    actions: [
      combat("Run Down", "After rolling at least 15 ft in a straight line, he hits one target, who takes the damage and falls prone on a failed save.", { save: ["agility", 13], dmg: ["1d6", "bludgeoning"], fx: "Prone" }),
      combat("Slew Round", "Swerves through a tight arc. An adjacent creature is shoved 10 ft to the side on a failed save.", { save: ["might", 12] }),
      explore("Take a Fare", "A coin laid flat on a hub buys an escort along the streets he knew in life. He stops at the first flight of stairs."),
      explore("Read the Ruts", "Rolls over wheel tracks and reports the carriage's weight and where it stopped to take on passengers."),
    ],
  },
  {
    id: "x", name: "The Bone Xylophone", type: "humanoid", height: 2.3, moves: { running: 8 },
    description: "Once Walter Price, an orchestral percussionist, called the Interval by the pit band. His ribs have grown into graduated rosewood bars, doubling the length of his body and lifting his red bow tie high above the orchestra pit, and teeth chatter in the dark gaps between the bars. He can't sit down between pieces any more. His lips count four before each new phrase; miss the fourth beat, and the teeth take it from somebody's pulse.\n\nFound: an orchestra pit.\n\nHook: Walter hears the same pulse in every bed of the closed ward. Ask him to play it and the hospital clock answers.",
    actions: [
      combat("Strike a Chord", "One listener within 15 ft takes the damage and drops what they're holding, on a failed save.", { save: ["fortitude", 12], dmg: ["1d4", "thunder"], range: 15 }),
      combat("Steal the Beat", "Once per scene, a target within 10 ft loses their next move on a failed save, and Walter immediately moves 10 ft.", { save: ["sanity", 13], range: 10, fx: "Can't move", lasts: [1, "turn"] }),
      explore("Play a Pulse", "Touches a wrist and plays back its rhythm. He can recognise that heartbeat years later."),
      explore("Rest Four Bars", "A companion counting in time stills the teeth. In the quiet he can pick out a single heartbeat beneath a floor."),
    ],
  },
  {
    id: "y", name: "The Dough Woman", type: "humanoid", height: 1.5, featured: "crawling",
    description: "Once Bess Lane, a baker at the co-operative bakehouse, still called the Daily Bread by her neighbours. Her face has sunk into a mass of rising dough, and by morning only a freckled eye and a twist of ginger hair show where it was. Pale yeast blisters rise over each other in slow, damp waves, and tiny hands keep surfacing to dust her apron with flour. She oozes rather than walks. The blister nearest her heart swells whenever someone says they're hungry, and she tries to tear it off and give it to them.\n\nFound: the co-operative bakehouse.\n\nHook: Relief loaves are rising again in sealed cupboards across the parish. The flour merchant wants the ovens lit before anyone can trace the deliveries.",
    actions: [
      combat("Overprove", "Swells 5 ft in every direction until her next turn. Anyone caught is stuck on a failed save until the dough subsides.", { save: ["might", 12], burst: 5, fx: "Restrained", lasts: [1, "round"] }),
      combat("Burst the Crust", "A blister bursts over one adjacent target, who takes the damage and coughs too hard to speak for a turn on a failed save.", { save: ["fortitude", 12], dmg: ["1d3", "acid"] }),
      explore("Raise a Print", "Presses herself against a floor and lifts an exact impression of the tracks in loose flour. Strong heat spoils it."),
      explore("Share the Starter", "A spoonful of her dough rises when it's near another piece from the same batch. A cold cellar keeps it dormant."),
    ],
  },
  {
    id: "z", name: "The White Rust Queen", type: "humanoid", height: 1.9, moves: { running: 5 },
    description: "Once Florence North, a worker in the galvanising yard. Blue zinc plates have driven through her shoulders and piled up round her bald head until only a pleading strip of face remains, and her lips are soldered shut. She talks by scraping one immense knuckle over the other, leaving words in white dust. Her foreman still hangs her wages on the gate. She knows exactly how many men he sent back inside.\n\nFound: the galvanising yard.\n\nHook: The unopened pay packets hold a roll of the dead, revised every Friday. Florence has marked tomorrow's additions in white.",
    actions: [
      combat("Close Ranks", "Pulls her plates together until her next turn, taking 3 less damage from each hit. While sealed she can't see or move.", { self: true, selfFx: "Blinded", lasts: [1, "round"] }),
      combat("Stamp", "Stamps the floor. Everyone within 5 ft on the same hard surface takes the damage and falls prone on a failed save.", { save: ["agility", 13], dmg: ["1d4", "bludgeoning"], burst: 5, fx: "Prone" }),
      explore("Write in Rust", "Scratches a message on dark cloth. A name written this way shows through any number of layers until it's washed."),
      explore("Hold the Roof", "Braces a failing lintel for a minute while others get past. She'll hold it longer only if the foreman comes back for the last worker."),
    ],
  },
];
