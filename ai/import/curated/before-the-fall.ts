import { combat, explore, type Curated } from "./types.ts";

/**
 * Batch 3, "Before the Fall": the ordinary people the batch 2 mutants once were, named as themselves. Their
 * confrontation actions avoid harm (shielding, escaping, calling for help), so few carry mechanics.
 */
export const BEFORE_THE_FALL: Curated[] = [
  {
    id: "a", name: "Edwin Pike", type: "humanoid", height: 1.75, moves: { running: 10 },
    description: "A telegraph clerk at the Downing Street Telegraph Office. Edwin takes off his round spectacles before squeezing past the sorting racks, ever since a broken lens cost him a week's wages. He wears a handsome oxblood waistcoat with one pocket sewn shut round a sovereign for emergencies. He can tell which clerk is sending by the spacing of their words, and has lately taken to copying odd phrases onto his detachable cuffs.\n\nLater becomes: The Dead Letter Stag.\n\nHook: An order for blank death certificates carries tomorrow's date. Edwin wants someone else to hear the repeat before he reports his supervisor.",
    actions: [
      combat("Duck Behind the Desk", "Drops behind a solid counter. Anyone on the other side has to come round it to reach him.", { self: true }),
      combat("Call the Watch", "If the alarm pull is within reach, rings the yard bell. The duty porter arrives in two rounds.", { self: true }),
      explore("Read the Hand", "Compares two transmissions as they come in. A distinctive pause can identify a familiar operator, though a written transcript loses it."),
      explore("Request a Repeat", "With a working line and a message number, asks the sending office to repeat a doubtful word. The exchange goes in the log."),
    ],
  },
  {
    id: "b", name: "Ruth Bell", type: "humanoid", height: 1.65, moves: { running: 9 },
    description: "Forewoman of the parish steam laundry. Ruth twists her grey hair tight before the first copper boils, and her indigo sleeves stay rolled until the last woman is paid. She learnt her letters from laundry marks and can sort a whole ward's linen by its repairs. On Mondays she keeps two places at the long table for women looking for work, even when there's only one vacancy.\n\nLater becomes: Mother Monday.\n\nHook: Six tickets came back from a ward that sends no washing. Ruth has kept the bundle tied until a witness can see it opened.",
    actions: [
      combat("Make a Screen", "Snaps a wet sheet up between two people within 5 ft. It blocks their view of each other until she drops it or one steps round.", { self: true }),
      combat("Shoulder Through", "An adjacent person blocking the way steps 5 ft aside on a failed save, leaving room for one worker to pass.", { save: ["might", 12] }),
      explore("Sort the Bundles", "In ten minutes, separates a mixed delivery by ward and spots any missing numbers against her tally."),
      explore("Muster the Shift", "At the yard whistle she calls the roll from memory. She knows who swapped shifts and who left a coat behind."),
    ],
  },
  {
    id: "c", name: "Agnes Shaw", type: "humanoid", height: 1.55, moves: { running: 5 },
    description: "Vigil keeper at the chapel of rest. Agnes has sat beside the parish dead for thirty years, and her black bonnet is older than most of the constables who come to take statements. She brings a cushion for the mourner and a plain chair for herself. Each evening she rubs her thumb over the nick in her wedding band and winds the little clock her husband made.\n\nLater becomes: The Farthing Vigil.\n\nHook: A family paid for two nights of vigil. Between them the coffin was taken away, and it came back with its handles on the other side.",
    actions: [
      combat("Summon the Sexton", "Rings her handbell twice. If the sexton is in the next room, he reaches the chapel door next round.", { self: true }),
      combat("Close the Curtain", "Draws the heavy mourning drape across the alcove. A pursuer must pull it aside or go round to see who's behind it.", { self: true }),
      explore("Keep the Book", "Records arrivals by the chapel clock, noting visitors who decline to sign. She'll read an entry aloud to a relative."),
      explore("Sit Through the Night", "Stays with a frightened witness for one watch, and can later tell their own words apart from things visitors suggested."),
    ],
  },
  {
    id: "d", name: "Arthur Dell", type: "humanoid", height: 1.8, moves: { running: 11 },
    description: "A railway porter in the terminus cloakroom. Arthur polishes the buttons of his green coat with the same rag he uses on brass trunk corners, and his apologetic smile has earned more tips than punctual trains ever did. He always asks permission before touching a passenger's things, even when a supervisor orders him to shift them. He is saving for a handcart of his own.\n\nLater becomes: The Left Luggage Man.\n\nHook: Two men have brought the same ticket. The trunk between them is ticking, and Arthur recognises the sound of a travelling clock packed in straw.",
    actions: [
      combat("Clear a Lane", "Calls the platform warning and pushes an empty trolley 10 ft along a clear aisle. Anyone in its path steps 5 ft aside on a failed save.", { save: ["agility", 11], line: 10 }),
      combat("Brace the Door", "Plants his boots against the threshold. Someone on the far side needs a Might 13 save to push it open this turn.", { self: true }),
      explore("Balance the Load", "With a trolley and a clear route, moves two heavy trunks at walking pace. Stairs need a second pair of hands."),
      explore("Reconcile Tickets", "Matches numbered stubs to parcels and checks collection times in the book. Duplicate numbers stand out immediately."),
    ],
  },
  {
    id: "e", name: "Leela Sen", type: "humanoid", height: 1.6, moves: { running: 9 },
    description: "A photographer at a daylight portrait studio. Leela gathers her long black braid over one shoulder before ducking under the focusing cloth, and pins back the narrow gold border of her mustard sari because it catches enough light to spoil a plate. She counts to three in a voice so steady that even a nervous sitter looks straight at her on the last beat.\n\nLater becomes: The Plate Widow.\n\nHook: A commission for twenty-six portraits arrived with the mount cards already printed. Each has a birth date, a dash, and a blank space.",
    actions: [
      combat("Break the Sightline", "Swings the studio backdrop along its rail. It hides one person behind it until someone changes position.", { self: true }),
      combat("Slip Through", "Ducks through the narrow gap behind the posing chairs and moves 5 ft. A pursuer carrying anything bulky must put it down or go round.", { self: true }),
      explore("Take a Portrait", "With daylight, a prepared plate and a still sitter, takes a portrait. Developing it in the darkroom takes half an hour."),
      explore("Read a Negative", "Under a lens, spots scraped emulsion, a double exposure or a retouched face. She needs the original plate to be sure."),
    ],
  },
  {
    id: "f", name: "Tom Vale", type: "humanoid", height: 1.8, moves: { running: 9 },
    description: "A stoker in the hospital boiler house. Bald, broad and soft-spoken, Tom takes off his wedding ring for work and buttons it into his shirt pocket beside a letter from his wife, leaving a pale band on his finger under the coal dust. He knows the wards upstairs by the hours they ask for hot water, and keeps the quietest corner of the boiler house free for orderlies on their break.\n\nLater becomes: The Cinder Husband.\n\nHook: Someone answers from the closed ward every night. Tom wants you upstairs while he makes the next call.",
    actions: [
      combat("Cover a Retreat", "Steps between a nearby companion and a pursuer in a narrow passage. The pursuer must pass a Might 13 save to get by this turn.", { self: true }),
      combat("Haul Clear", "Pulls a willing or helpless person next to him 5 ft out of danger. A heavier adult needs help.", { range: 5 }),
      explore("Trace a Complaint", "Checks the shift log against the ward calls and tells which floors were still occupied after lights out."),
      explore("Pass the Word", "Uses the agreed knock for an orderly. A staffed ward answers on the pipe within a minute."),
    ],
  },
  {
    id: "g", name: "Nell Frost", type: "humanoid", height: 1.6, moves: { running: 11, swimming: 3 },
    description: "A mudlark who works the Thames ferry steps. Nell knots her red hair under the collar of a second-hand yellow oilskin, and at low water she walks the shingle with her eyes a yard ahead of her boots, telling the glint of brass from the shine of broken bottles. Since her husband died she has sold everything of his except the wedding ring, which she turns round her finger whenever the rent collector calls.\n\nLater becomes: The Widow of Low Water.\n\nHook: The ring has to go to the pawnshop today. Nell offers a share of her next find to anyone who'll keep the ticket out of her landlord's hands.",
    actions: [
      combat("Pick a Footing", "Crosses 10 ft of slick stones she knows well. Anyone rushing after her falls prone on a failed save.", { save: ["agility", 12], fx: "Prone" }),
      combat("Give a Hand", "Helps one person climb out of the mud onto the lowest ferry step. Both need a free hand.", { self: true }),
      explore("Work the Tide", "Reads the tide board and points out a safe window to search a particular stretch of bank."),
      explore("Sort the Finds", "Spreads a bucket of finds on a cloth and sorts the likely metals by colour and weight. A dealer must confirm anything valuable."),
    ],
  },
  {
    id: "h", name: "Silas Webb", type: "humanoid", height: 1.75, moves: { running: 9 },
    description: "A confectioner who keeps the refinery sweet shop. Silas curls his moustache with a sugar-dusted thumb and sells the broken pieces by weight at the end of the day. His brown apron has a pocket for every coin except the farthing, which he gives back in peppermints. He has a good ear for gossip and a bad habit of giving credit to anyone who calls him Mr Webb.\n\nLater becomes: The Hive Confectioner.\n\nHook: A hospital order paid for six hundred individually wrapped sweets. The invoice calls them medicinal lozenges, and Silas has never made such a thing.",
    actions: [
      combat("Drop the Shutter", "Pulls the serving hatch shut, if nobody is leaning through it. Opening it again from his side takes an action.", { self: true }),
      combat("Clear the Shop", "Calls out the back way and opens the gate. Two willing bystanders beside him may move 5 ft towards it.", { self: true }),
      explore("Check the Weight", "Weighs a parcel on his counter scales against its stated weight and can show any shortfall in front of a witness."),
      explore("Trace an Order", "Matches distinctive paper twists to the packer who wrapped them and checks their daybook for the buyer."),
    ],
  },
  {
    id: "i", name: "Ada Tripp", type: "humanoid", height: 1.55, featured: "climbing", moves: { walking: 5, running: 11 },
    description: "A music hall contortionist. Ada keeps her hair short enough to clear the catches on the scenery, and the knees of her burgundy costume are darned in three shades of red, each the best match she could find on tour. She rehearses every entrance in daylight and won't climb anything until the stagehands show her the way down. Offstage, she hates being asked to perform for free.\n\nLater becomes: The Last Encore.\n\nHook: Her partner missed the matinee, yet the manager paid both halves of the act. Ada wants to know who signed the other receipt.",
    actions: [
      combat("Slip a Hold", "Twists free of a single ordinary grip and moves 5 ft. She can't do it while carrying someone.", { self: true, kind: "reaction" }),
      combat("Vault the Rail", "Vaults a waist-high barrier and lands 5 ft beyond it, as long as the landing is clear.", { self: true }),
      explore("Walk the Wings", "Leads a small group through the backstage passages during a scene change without crossing the audience's view."),
      explore("Find the Double", "Studies a stage illusion from the wings and points out where a second performer could get in or out."),
    ],
  },
  {
    id: "j", name: "Alec Moss", type: "humanoid", height: 1.7, moves: { running: 8 },
    description: "A Limehouse pawnbroker. Alec trims his grey moustache with the same care he gives the figures in his pledge book. He saves his plum coat for the counter and keeps his ink-stained cuffs out of sight; one hand holds the goods while the other writes down the customer's exact words. He can be remarkably generous when no one else is there to see it.\n\nLater becomes: The Two Appraisers.\n\nHook: A red-haired widow's ring is listed twice, under two different dates, and one ticket is in Alec's own hand. He'll open the safe for a discreet witness.",
    actions: [
      combat("Shut the Grille", "Slides the counter grille closed, if the track is clear. It keeps out reaching hands until opened from inside.", { self: true }),
      combat("Offer Terms", "Offers an angry customer their property back. If they accept, he spends his turn handing it over and they can leave together.", { range: 5 }),
      explore("Appraise", "With a lens and scales, estimates a small object's value and notes any signs of repair. Hidden contents stay a mystery."),
      explore("Redeem a Pledge", "Checks a ticket against the ledger and fetches the matching parcel, if it's still on the shelf."),
    ],
  },
  {
    id: "k", name: "Isaac Green", type: "humanoid", height: 1.8, moves: { running: 8, swimming: 3 },
    description: "A salvage diver working from a barge on the Thames. Isaac keeps his grey beard clipped short where the diving collar sits, and one gold tooth flashes when a new tender asks how long he can hold his breath. He insists on learning a man's name before trusting him with the other end of a line. On deck he leaves his brass helmet on an upturned crate and draws wrecks in chalk on the boards.\n\nLater becomes: The Man in the Green Hood.\n\nHook: A salvage contract lists a sunken barge by its old registration. Isaac saw that same number on a boat still carrying freight last Thursday.",
    actions: [
      combat("Steady a Shipmate", "Catches a stumbling person next to him by the coat, if he has a hand free. Neither can move further this turn.", { range: 5 }),
      combat("Duck Below", "Steps down the companionway out of sight of the deck. Anyone following has to come down single file.", { self: true }),
      explore("Survey a Wreck", "With a fitted suit, an air crew on the surface and time at slack water, examines one section of a hull and sketches it afterwards."),
      explore("Read a Signal", "Knows the crew's line signals and can tell a repeated request from random tugging in a steady current."),
    ],
  },
  {
    id: "l", name: "Ellen Voss", type: "humanoid", height: 1.6, moves: { running: 7 },
    description: "A lacemaker in a Spitalfields workroom. Ellen pins her silver hair up so it never falls among the bobbins. The ivory collar on her teal dress is the last piece her sister finished, and she mends it only by window light. The workroom pays by the inch, so every Thursday she asks the newest hand to measure the finished lengths and say the total out loud.\n\nLater becomes: The Bone Milliner.\n\nHook: A funeral order includes collars measured for twenty-six particular necks. Ellen is wearing one of the samples, and knows who supplied the measurements.",
    actions: [
      combat("Shield the Table", "Tips a padded lace pillow upright to protect someone seated beside her. It stops the next 1 damage from a thrown object this turn.", { range: 5, kind: "reaction" }),
      combat("Call the Floor", "Bangs on the partition and calls a worker by name. If they're next door, they open the connecting door next round.", { self: true }),
      explore("Identify a Pattern", "Compares a lace sample with her order cards. A rare border can narrow a commission down to one household."),
      explore("Copy a Trim", "With thread, bobbins and a quiet evening, makes a few inches of matching edging for a repair or a disguise."),
    ],
  },
  {
    id: "m", name: "Len Crow", type: "humanoid", height: 1.75, moves: { running: 10 },
    description: "The barber in the Pentonville prison shaving rooms. Len tucks a stray black curl behind his ear before asking a customer how much to take off, and his striped waistcoat is the smartest thing in a room full of cracked tiles. A second mirror gives him a clear view of the waiting bench and the door. He keeps a cutting of every newspaper story that mentions one of his regulars.\n\nLater becomes: The Backward Barber.\n\nHook: Three customers have asked to be shaved to look exactly like the same man in a photograph. The fourth customer is the man himself.",
    actions: [
      combat("Turn the Chair", "Swings an empty barber's chair across a narrow gap. Anyone forcing past it this turn uses 5 ft of extra movement.", { self: true }),
      combat("Watch the Door", "Uses the wall mirror to warn a seated customer of someone coming up behind. They can stand before the newcomer reaches them.", { range: 10, kind: "reaction" }),
      explore("Change a Likeness", "In half an hour, alters a willing customer's hair and whiskers enough to confuse a casual description."),
      explore("Place a Regular", "Checks a dated cutting against the appointment slate to recall who shared the waiting bench that day."),
    ],
  },
  {
    id: "n", name: "Lin Fong", type: "humanoid", height: 1.55, moves: { running: 9 },
    description: "A seamstress who runs a dockside alteration room. Lin wears her navy jacket buttoned to the throat and keeps a twist of red thread in the cuff for temporary seams. She inherited the business from her aunt, along with a book of measurements going back twenty years. Dockers leave notes in the linings of their work clothes, because they know she always checks the pockets before returning a coat.\n\nLater becomes: The Red Baster.\n\nHook: A constable paid to have a civilian coat let out to fit over his uniform. In the lining Lin found a telegram addressed to a clerk at Downing Street.",
    actions: [
      combat("Slip the Sleeve", "If grabbed by a loose outer garment, she leaves it in the other person's hands and steps 5 ft away.", { self: true, kind: "reaction" }),
      combat("Open the Passage", "Sweeps the hanging coats aside so a companion can use the narrow passage behind the rack.", { self: true }),
      explore("Spot an Alteration", "Examines a garment's stitching for fresh work, letting out, hidden pockets or a moved label."),
      explore("Baste a Fit", "With ten minutes and a willing wearer, makes a borrowed uniform look convincing at a distance. Close inspection shows the red thread."),
    ],
  },
  {
    id: "o", name: "Joel Gale", type: "humanoid", height: 1.75, moves: { running: 7 },
    description: "Rector of the parish church. Joel leans forward to hear a quiet voice and often forgets to straighten up again, and his white collar is always a little crooked. As a young curate he played the organ whenever the parish couldn't pay a musician, and he still goes up to the loft to practise after evensong. His most reliable congregation is the three women who come to help with the accounts.\n\nLater becomes: The Rector of Hollow Men.\n\nHook: Someone has left a burial form for a man Joel married this morning. The groom is upstairs, helping him tune the organ.",
    actions: [
      combat("Ask for Quiet", "Calls a parishioner by name. A willing listener can break off a quarrel and move 5 ft to his side.", { range: 30 }),
      combat("Lead the Way Out", "Holds open a side door he knows and guides two nearby bystanders through it before following.", { self: true }),
      explore("Check the Register", "Finds a baptism, marriage or burial by name and year. Later alterations can be compared with the clerk's copy."),
      explore("Find a Witness", "Uses the seating plan and choir rota to work out who could have seen the vestry door during a particular service."),
    ],
  },
  {
    id: "p", name: "Dorothy Linn", type: "humanoid", height: 1.6, moves: { running: 9 },
    description: "A ward nurse at the charity infirmary. Dorothy pins her watch upside down on her green dress so she can read it at a glance, and checks it against the public clock every morning, a habit a Clerkenwell watchmaker taught her. She calls patients by their surnames because the beds change more often than the people. Her neatest handwriting is saved for corrections to the admissions book.\n\nLater becomes: The Second Mother.\n\nHook: Every watch sent to the Clerkenwell repairer has the same time pencilled on its ticket. Dorothy's still runs perfectly, and she never sent it away.",
    actions: [
      combat("Screen the Bed", "Wheels an empty screen between a patient and a disturbance. It blocks sight until moved, but offers no protection from a blow.", { self: true }),
      combat("Help Them Out", "Supports a willing injured person on level ground. Together they move 5 ft without the patient needing a free hand.", { range: 5 }),
      explore("Compare the Charts", "Checks dated observations and bed transfers for entries copied between patients, and can name the reporting nurse from the initials."),
      explore("Time a Round", "With her watch and the duty sheet, reconstructs the gap between two ward visits to the nearest five minutes."),
    ],
  },
  {
    id: "q", name: "Samuel Clay", type: "humanoid", height: 1.75, moves: { running: 9 },
    description: "A hatter who works from a drying loft. Samuel's own black top hat has gone soft at the brim from years of greeting customers, and he wears it with a russet waistcoat despite his assistant's hints that it's time for a new one. His fitting book records the tilt of a customer's hat as carefully as its size; he says the difference is where a man's vanity lives.\n\nLater becomes: The Quicksilver Hatter.\n\nHook: A customer has ordered three copies of his favourite hat, each padded to a different size. The assistant remembers delivering the first one to a barber.",
    actions: [
      combat("Block the Aisle", "Pulls a stack of empty hatboxes across a narrow passage. Clearing them takes an action.", { self: true }),
      combat("Step Aside", "Moves behind a fitting stand when approached from the front. A pursuer has to circle it to close the last 5 ft.", { self: true, kind: "reaction" }),
      explore("Take a Measure", "Checks a hat against a customer's recorded measurements and spots any padding that would let a smaller head wear it."),
      explore("Dress the Part", "Picks a believable hat from stock for a visitor's pretended trade and district. It won't fool an acquaintance."),
    ],
  },
  {
    id: "r", name: "Martha Reed", type: "humanoid", height: 1.6, moves: { running: 9 },
    description: "The cemetery gardener. Martha wears a maroon dress faded almost brown at the hem and a wool shawl pinned clear of her hands, and damp soil always finds its way into her grey curls. She keeps the grounds by the old parish map, pencilling in every change herself, and can tell which families have moved away by the spring bulbs left undivided.\n\nLater becomes: The Parish Orchard.\n\nHook: A row of fresh cuts runs across the old boundary towards the hospital wall. The sexton's book shows no work ordered there.",
    actions: [
      combat("Take the Wicket", "Slips through a narrow garden gate and pulls it shut. Anyone following spends an action lifting the latch.", { self: true }),
      combat("Lead to Shelter", "Guides one companion 10 ft behind a thick hedge, along a path hidden from the main walk.", { range: 5 }),
      explore("Read the Beds", "Studies soil colour, tool marks and torn roots to tell recent digging from old subsidence."),
      explore("Locate a Plot", "Uses her annotated map to trace a renumbered grave or find where the old boundary ran."),
    ],
  },
  {
    id: "s", name: "Horace Fitch", type: "humanoid", height: 1.85, moves: { running: 9 },
    description: "A barrister at the assize court. Horace smooths the white bands under his chin before asking a question he already knows the answer to. He has a long clean-shaven face, a carefully powdered wig, and a private terror of losing his place. He ties his briefs with two ribbons, one for his case and one for the strongest case against it, and welcomes being contradicted in private.\n\nLater becomes: Counsel for Both Sides.\n\nHook: A petition to declare twenty-six people dead doesn't give a single date of disappearance. Horace needs someone to visit the first name before the hearing.",
    actions: [
      combat("Call the Usher", "In court, points out a disturbance to the duty usher, who comes over next round if free.", { self: true }),
      combat("Ask for Terms", "Offers to record a grievance before witnesses. If both sides agree, each gets one uninterrupted sentence while he takes notes.", { range: 15 }),
      explore("Test a Statement", "Sets two written accounts side by side and picks out a claim that can be checked independently."),
      explore("Trace a Filing", "With the court clerk's help and the cause book, finds the solicitor who lodged a petition and when."),
    ],
  },
  {
    id: "t", name: "Clara Marr", type: "humanoid", height: 1.65, moves: { running: 9 },
    description: "An opera singer. Clara takes out one pearl earring when she warms up, so she can hear the accompanist without its little click against her jaw. Her auburn hair is pinned high above a violet gown, and her dressing table is littered with pencil stubs: she writes disputed lyrics in the margins of her score, where the manager can't quietly swap a loose page.\n\nLater becomes: The Silent Prima Donna.\n\nHook: A verse thanking the hospital governors has been added without her consent. Its first letters spell the name of a nurse.",
    actions: [
      combat("Project a Warning", "Calls a short warning across a noisy hall. Anyone in earshot who understands it can turn to face the danger.", { range: 60 }),
      combat("Drop the Curtain", "Gives the rehearsed emergency cue. If the stage crew are there, the curtain falls next round, cutting off sight across the stage.", { self: true }),
      explore("Hold the Room", "With an accompanist and a willing audience, keeps every eye on stage for a short song while a companion crosses the wings."),
      explore("Recall a Change", "Compares how a line is sung with her annotated score and names the rehearsal where it changed."),
    ],
  },
  {
    id: "u", name: "Abel Snow", type: "humanoid", height: 1.95, moves: { running: 10 },
    description: "An undertaker who meets the processions at the cemetery gates. Abel is tall enough to spot the last carriage over the heads of a crowd, and rain beads on his long grey sideburns and the brim of his black top hat. He notes every passenger before closing a carriage door, ever since a family left an elderly aunt behind. A folded umbrella under his arm means he's willing to talk.\n\nLater becomes: The Black Canopy.\n\nHook: One carriage came back with wet clay on the seats. The driver says it never left the paved road, and Abel will vouch for every passenger but one.",
    actions: [
      combat("Make a Passage", "Signals two willing bearers to step apart. One companion can move 5 ft through the gap before the line closes.", { self: true }),
      combat("Offer Cover", "Opens his umbrella to shield a nearby face from onlookers on one side until he moves or lowers it.", { range: 5 }),
      explore("Reconstruct a Route", "Uses the procession order and coach receipts to trace the stops between the chapel and the gate."),
      explore("Count the Mourners", "Matches carriage seats to his passenger list and spots an extra rider or a missing return fare."),
    ],
  },
  {
    id: "v", name: "Vera King", type: "humanoid", height: 1.65, moves: { running: 9 },
    description: "A glass inspector in the glassworks annealing room. Vera has cut her black hair level with her jaw to keep it out of her eyes. At the bench she turns every bottle twice, once against a pale card and once against the crimson sleeve of her dress, and she rejects more glass than any other inspector. The packing women won't put their names to a shipment without her mark.\n\nLater becomes: The Claret Sister.\n\nHook: A shipment of hospital tonic carries her inspection mark, yet Vera still has the matching batch of empty bottles sealed in the returns cage.",
    actions: [
      combat("Warn of Glass", "Spots a clear path through a spill and directs one ally 5 ft along it. She must be able to see the path.", { range: 30 }),
      combat("Roll the Screen", "Pushes the workshop screen across the inspection bay. Anyone on the far side must step round it to see her bench.", { self: true }),
      explore("Match a Batch", "Compares mould seams and maker's marks with kept samples to narrow down the shift that made a bottle."),
      explore("Check the Tally", "Reconciles rejected bottles with the returns ledger, and can show which crates left uninspected."),
    ],
  },
  {
    id: "w", name: "Alf Finch", type: "humanoid", height: 1.7, moves: { running: 9 },
    description: "A hackney cabman. Alf pushes his greasy flat cap up with the back of his wrist whenever he thinks a fare is lying. He rolls his striped sleeves to the same height and combs his brown moustache between journeys, knows half the night porters in London by their boots, and gives the first apple of every shift to a young mare called Button.\n\nLater becomes: The Wheeled Cabman.\n\nHook: A hospital van has been using his cab number at night. Alf wants a witness at the rank while he goes to protest the fines.",
    actions: [
      combat("Get Aboard", "Helps a willing passenger next to him into a stationary cab and shuts the door. There must be an empty seat.", { range: 5 }),
      combat("Hold the Horse", "Settles his startled mare long enough for one passenger to get clear before the cab moves. Roll a Wisdom 11 save; on a failure the mare bolts.", { self: true }),
      explore("Read a Journey", "Uses the fare book, road closures and time of day to judge whether a claimed journey was possible."),
      explore("Ask at the Rank", "Spends a quarter of an hour comparing notes with other drivers about an unusual passenger or carriage. He needs a place and a rough time."),
    ],
  },
  {
    id: "x", name: "Walter Price", type: "humanoid", height: 1.75, moves: { running: 8 },
    description: "A percussionist in the orchestra pit. Walter ties his red bow tie by touch and keeps his silver hair cropped close. He counts the long rests with one thumb against the side of his forefinger, and years of filling in at short notice have taught him to note the exits before he unpacks his music. His favourite pupils are the ones who can bear to wait for their entrance.\n\nLater becomes: The Bone Xylophone.\n\nHook: Four extra bars have appeared in every part except Clara's. During those bars at rehearsal, Walter saw a stagehand cross to the private boxes.",
    actions: [
      combat("Sound the Stop", "Plays the company's stop signal on the nearest drum. Musicians who hear it fall silent, so a warning can carry.", { self: true }),
      combat("Mind the Drop", "Catches the sleeve of a willing person about to step backwards into the pit and guides them 5 ft along the edge.", { range: 5, kind: "reaction" }),
      explore("Place a Noise", "Checks the running order in his part book to say which passage could have covered a particular sound."),
      explore("Keep a Cue", "Counts a rehearsed interval and gives a discreet nod to anyone who can see him, even mid-performance."),
    ],
  },
  {
    id: "y", name: "Bess Lane", type: "humanoid", height: 1.6, moves: { running: 9 },
    description: "A baker at the co-operative bakehouse. Bess tucks her ginger curls under a floury cap, and by the end of the morning rush her freckles show through the dust. She writes every oven time on the slate before she takes off her apron, keeps a weekly tally of loaves returned uneaten, and sends a neighbour round to check on anyone who misses two deliveries. On Sundays she always goes herself.\n\nLater becomes: The Dough Woman.\n\nHook: Every household on one landing returned yesterday's bread. Today the door numbers have been painted out, and a hospital orderly is collecting the basket.",
    actions: [
      combat("Shut the Half-Door", "Closes the lower half of the shop door to slow a rush. A pursuer spends an action opening it, or vaults it with an Agility 12 save.", { self: true }),
      combat("Out the Back", "Leads one companion 10 ft along the delivery aisle to the yard, if the racks are where they usually are.", { range: 5 }),
      explore("Trace a Loaf", "Recognises the scoring pattern of her own shift and checks a delivery slip against the count on her slate."),
      explore("Make the Rounds", "Carries a basket along the usual route and quietly asks after a missing customer. A full round takes an hour."),
    ],
  },
  {
    id: "z", name: "Florence North", type: "humanoid", height: 1.7, moves: { running: 9 },
    description: "A worker at the galvanising yard. Florence has close-cropped hair and a square chin that lifts a fraction whenever the foreman says the books balance. Her leather apron is patched at the waist where she leans on the counting bench. The crew chose her to check the Friday pay envelopes after she caught a short payment by the weight of the coins, and she makes everyone count their own twice.\n\nLater becomes: The White Rust Queen.\n\nHook: Unopened pay packets hang on the gate for workers who are plainly on shift. Florence wants a clerk to record their names before the foreman takes them down.",
    actions: [
      combat("Stand Together", "Calls a willing colleague to her side. While they both hold a narrow opening, a pursuer needs a Might 14 save to force through.", { self: true }),
      combat("Lift Clear", "With a second adult, lifts a fallen crate off someone trapped beneath it. Both helpers spend their action and need firm footing.", { range: 5 }),
      explore("Check the Pay", "Compares the envelopes with the shift slate and flags deductions, duplicate names or pay for absent workers."),
      explore("Take a Vote", "Gathers the crew at a break and asks who'll put their name to a statement. With the foreman present, some won't."),
    ],
  },
];
