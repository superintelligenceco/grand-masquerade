// THE GRAND MASQUERADE — Narrative Director Script, 7-Clue Evidence Dossier,
// 4 Live Multi-Shot 2.39:1 In-Engine Cinematics & 10-Mission Drive-and-Talk Subtitles.
// ZERO EARLY SPOILERS: Eliya Goldratt is introduced casually in M01 as a polite cafe patron
// paying for Uncle Fadi's coffee, operates anonymously as "ENCRYPTED RADIO" in Act II,
// and is unmasked ONLY via Clue 7 (Uncle Fadi's 1998 Pier 4 tape) in Mission 08!

export const SPEAKERS = {
  SAMI:       { label: 'SAMI KHOURY',       color: '#f8fafc' },
  NADIA:      { label: 'NADIA HADDAD',      color: '#fb7185' },
  FADI:       { label: 'UNCLE FADI',        color: '#fbbf24' },
  GOLDRATT:   { label: 'MR. GOLDRATT',      color: '#fde68a' },
  ELIYA:      { label: 'ELIYA GOLDRATT',    color: '#f43f5e' },
  TARIQ:      { label: 'CAPT. TARIQ',       color: '#60a5fa' },
  KARIM:      { label: 'KARIM "THE TAILOR"',color: '#c084fc' },
  BENEFACTOR: { label: 'ENCRYPTED RADIO',   color: '#2dd4bf' },
  TAPE:       { label: '1998 CASSETTE TAPE',color: '#f97316' },
};

// 7-Piece Conspiracy Board — locked clues show ONLY redacted placeholders (ZERO spoilers!)
export const CLUES = [
  {
    bit: 1,
    code: 'EXHIBIT 01',
    name: 'Torn Carbon Manifest (E.G.)',
    mission: 'M01 · Cardamom & Salt',
    surface: 'Salt-stained customs slip for missing Container 44-B. Signed with a 1998 override code and two initials: "E.G."',
    truth: '"E.G." was never Eastern Gate Shipping — it is Eliya Goldratt’s personal customs authorization cipher.',
  },
  {
    bit: 2,
    code: 'EXHIBIT 02',
    name: 'Cracked Cedar Wax Seal',
    mission: 'M02 · Ghost Ledger',
    surface: 'An authentic state customs brass die with a hairline crack across the left cedar branch — freshly used at a condemned notary.',
    truth: 'Sami’s father, Georges Khoury, chipped this exact die struggling against two enforcers on Pier 4 in 1998.',
  },
  {
    bit: 3,
    code: 'EXHIBIT 03',
    name: 'Darak Incident File #98-04',
    mission: 'M03 · Checkpoint 98',
    surface: 'Capt. Tariq’s secret copy of the 1998 Pier 4 crane-failure report. Every authorizing signature was redacted by a civilian patron.',
    truth: 'The same sovereign clearance that buried Georges Khoury’s murder unlocked Container 44-B three nights ago.',
  },
  {
    bit: 4,
    code: 'EXHIBIT 04',
    name: 'Gold Filigree Gala Invite',
    mission: 'M04 · The Tailor of Jounieh',
    surface: 'Heavy ivory cardstock stamped with the cracked cedar crest: "The Grand Masquerade — Sidon Sea Citadel."',
    truth: 'Not a charity ball — it is the syndicate’s annual debt-settlement summit inside the Sovereign Vault.',
  },
  {
    bit: 5,
    code: 'EXHIBIT 05',
    name: 'VHF Relay Frequency Log',
    mission: 'M05 · Switchback Frequency',
    surface: 'Channel 7-Alpha — the encrypted radio frequency used by "The Benefactor" — bounces off a Beirut cultural foundation repeater.',
    truth: 'The repeater is licensed directly to Goldratt Heritage Trust, Eliya’s public philanthropic front.',
  },
  {
    bit: 6,
    code: 'EXHIBIT 06',
    name: 'Baalbek Phantom Registry',
    mission: 'M06 · Pillars of Jupiter',
    surface: 'Eastern Gate Shipping owns zero vessels. Every shell account merges into one parent entity: Goldratt Heritage Trust.',
    truth: 'The Benefactor was never helping Sami dismantle the cartel — he was using Sami to prune disloyal brokers.',
  },
  {
    bit: 7,
    code: 'EXHIBIT 07',
    name: "Uncle Fadi's 1998 Dockyard Tape",
    mission: 'M08 · Tape Ninety-Eight',
    surface: 'Magnetic cassette hidden beneath Café Al-Manara’s floorboards for 28 years. Captures Georges Khoury’s final night on Pier 4.',
    truth: 'THE UNMASKING: The velvet voice ordering Georges "retired" is identical to The Benefactor — and to Eliya Goldratt.',
  },
];

// 4 Multi-Shot Live 2.39:1 In-Engine Cinematics (Camera flies through real 3D Lebanon with live cast!)
export const STORY_CINEMATICS = {
  0: [
    {
      act: 'ACT I · THE MISSING MANIFEST',
      title: 'CARDAMOM & SALT',
      speaker: 'NADIA',
      line: 'Beirut Corniche, golden hour. Container 44-B vanished off Pier 4 using a customs code decommissioned in 1998.',
    },
    {
      act: 'ACT I · CAFÉ AL-MANARA',
      title: 'A POLITE NEIGHBOR',
      speaker: 'GOLDRATT',
      line: '"Fadi, put Sami and Nadia’s coffee on my tab. Your heritage lease cleared this morning. Enjoy the afternoon, both of you."',
    },
    {
      act: 'ACT I · MISSION 01',
      title: 'THE TRAIL BEGINS',
      speaker: 'SAMI',
      line: '"Polite guy. Now show me that Pier 4 manifest, Nadia — my father died on that exact dock in ’98."',
    },
  ],
  1: [
    {
      act: 'ACT II · THE VELVET HAND',
      title: 'JOUNIEH NEON BAY',
      speaker: 'BENEFACTOR',
      line: '"Your road north is clear, Sami. Find Karim ‘The Tailor’ under the casino strip. Tell him the velvet hand sent you."',
    },
    {
      act: 'ACT II · MISSION 04',
      title: 'THE TAILOR OF JOUNIEH',
      speaker: 'KARIM',
      line: '"You’re either very brave or terribly dressed, Sami Khoury. Keep your voice down — this whole bay has ears."',
    },
  ],
  2: [
    {
      act: 'ACT III · THE UNMASKING',
      title: 'TAPE NINETY-EIGHT',
      speaker: 'FADI',
      line: '"Forgive me, habibi. I hid this brass tin for twenty-eight years because I thought silence would keep you alive."',
    },
    {
      act: 'ACT III · PIER 4 REEL (1998)',
      title: 'THE VOICE ON THE RADIO',
      speaker: 'TAPE',
      line: 'GEORGES: "Put the wax die down, Eliya!" — ELIYA: "Pity, Georges. Honest men are rare. Clear the crane cable."',
    },
    {
      act: 'ACT III · CONSPIRACY SOLVED',
      title: 'BEHIND THE MASK',
      speaker: 'SAMI',
      line: '"The exact calm voice on my radio… ‘E.G.’… the philanthropist from Fadi’s café. It was Eliya Goldratt the entire time."',
    },
  ],
  3: [
    {
      act: 'ACT III · GRAND FINALE',
      title: 'THE GRAND MASQUERADE',
      speaker: 'NADIA',
      line: '"Signal’s hot, Sami. Plug my drive into Container 44-B’s terminal and every single ledger hits every newsroom in Lebanon."',
    },
    {
      act: 'ACT III · CITADEL ATRIUM',
      title: 'THE MASK DROPS',
      speaker: 'ELIYA',
      line: '"Ah. Sami. You kept the appointment. Nations don’t survive on honesty — they survive on leverage. I cleared the board for you."',
    },
    {
      act: 'ACT III · FINAL RECKONING',
      title: 'ONE LAST AUDIT',
      speaker: 'SAMI',
      line: '"You groomed the wrong Khoury, Eliya. Tariq’s Darak units are sealing the block — and I brought the 1998 tape."',
    },
  ],
};

// All 10 Story Missions + Stage Objectives, Drive-and-Talk Subtitles & Cliffhanger Hooks
export const STORY_MISSIONS = [
  {
    id: 0, act: 'ACT I', title: 'CARDAMOM & SALT',
    rewardText: '+$500 · +100 RESPECT · 9MM PISTOL UNLOCKED',
    hook: 'A courier van just pulled out of Zaitunay Marina carrying a sealed wooden crate toward Downtown.',
    stages: [
      {
        obj: 'Talk to Uncle Fadi & Nadia at Cafe Al-Manara',
        prompt: 'TALK TO FADI & NADIA',
        lines: [
          { sp: 'FADI', text: 'Sit down, Sami. Two minutes with Nadia and you already look like you swallowed a customs audit.' },
          { sp: 'NADIA', text: 'Container 44-B vanished off Pier 4 without a broken lock — stamped with a retired 1998 code.' },
          { sp: 'SAMI', text: 'Walk up to the terrace and press [E] to check Nadia’s port file.' },
        ],
      },
      {
        obj: 'Drive Nadia along the Corniche to Raouche Overlook',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Hop in the car beside the cafe ([E]) — let’s cruise past Pigeon Rocks before rush hour.' },
          { sp: 'NADIA', text: 'Wait… Georges Khoury worked Pier 4 in ’98? Sami, I didn’t know. We can drop this right now.' },
          { sp: 'SAMI', text: 'No. Pull up by Raouche Overlook — I want eyes on Zaitunay Marina from the ridge.' },
        ],
      },
      {
        obj: 'Inspect Locker 14 at Zaitunay Marina Promenade',
        prompt: 'SEARCH LOCKER 14',
        lines: [
          { sp: 'SAMI', text: 'White cabin cruiser on Slip 9, no transponder. Nadia says the carbon slip is in Locker 14.' },
          { sp: 'NADIA', text: 'Grab that manifest before shift change — press [E] at the golden beacon on the marina.' },
        ],
      },
    ],
  },
  {
    id: 1, act: 'ACT I', title: 'GHOST LEDGER',
    rewardText: '+$850 · +150 RESPECT · MP5 SMG UNLOCKED',
    hook: 'Capt. Tariq Mansour texts from the north Darak Checkpoint: "Come alone after dark. Bring the stamp."',
    stages: [
      {
        obj: 'Drive to Downtown Courthouse Notary Plaza',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Only signature on Container 44-B’s waiver is two initials: "E.G." — Eastern Gate Shipping?' },
          { sp: 'NADIA', text: 'Their courier van just parked by the old limestone courthouse downtown. Don’t spook them.' },
        ],
      },
      {
        obj: 'Inspect the Notary Wax Seal on the Courthouse Steps',
        prompt: 'INSPECT WAX SEAL',
        lines: [
          { sp: 'SAMI', text: 'Fresh sealing wax — still warm. And a brass state customs die with a hairline crack across the cedar.' },
          { sp: 'SAMI', text: 'Press [E] to bag the brass die. Wait… unmarked sedans just boxed in the plaza!' },
        ],
      },
      {
        obj: 'Clear the 4 Syndicate Enforcers (Use Cover!)',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Four armed men over a brass stamp! Use the concrete barriers and marble columns for cover!' },
          { sp: 'NADIA', text: 'They’re shooting to bury this, Sami! Neutralize all four gunmen!' },
        ],
      },
      {
        obj: 'Return the Cracked Seal to Uncle Fadi at Cafe Al-Manara',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Plaza’s clear. Driving this cracked brass die straight back to Uncle Fadi.' },
          { sp: 'FADI', text: 'Your father chipped that cedar branch fighting two men on Pier 4 in ’98. Call Tariq at the checkpoint.' },
        ],
      },
    ],
  },
  {
    id: 2, act: 'ACT I', title: 'CHECKPOINT 98',
    rewardText: '+$1,200 · +200 RESPECT · PUMP SHOTGUN UNLOCKED',
    hook: 'An unknown calm voice cuts onto Sami’s encrypted car radio as police sirens fade behind him…',
    stages: [
      {
        obj: 'Drive north to the Darak Corniche Checkpoint',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Sodium streetlights, empty highway. Tariq never asks for midnight favors unless brass is dirty.' },
          { sp: 'TARIQ', text: 'Kill your high beams before the concrete barriers, Khoury. Meet me by the cruiser.' },
        ],
      },
      {
        obj: 'Speak with Captain Tariq Mansour [E]',
        prompt: 'TALK TO CAPT. TARIQ',
        lines: [
          { sp: 'TARIQ', text: 'That cracked die matches Exhibit 4 from File 98-04 — your father’s "crane accident."' },
          { sp: 'TARIQ', text: 'Every signature was redacted by a civilian patron. Press [E] — wait, headlights jumping the median!' },
        ],
      },
      {
        obj: 'Defend Capt. Tariq & Eliminate the 5-Man Hit Squad',
        prompt: '',
        lines: [
          { sp: 'TARIQ', text: 'Use the concrete Jersey barriers! Five hitters with no plates trying to burn the booth!' },
          { sp: 'SAMI', text: 'Stay down, Captain — I’ve got the flank!' },
        ],
      },
      {
        obj: 'Escape North to Jounieh Bay Overlook',
        prompt: '',
        lines: [
          { sp: 'TARIQ', text: 'Fake APB just hit your plates! Punch it north toward Jounieh Bay!' },
          { sp: 'BENEFACTOR', text: 'Sami Khoury. Breathe. Your road ahead is clear. Call me a friend of order.' },
          { sp: 'BENEFACTOR', text: 'Those men belong to greedy brokers who stole 44-B. Find Karim "The Tailor" in Jounieh.' },
        ],
      },
    ],
  },
  {
    id: 3, act: 'ACT II', title: 'THE TAILOR OF JOUNIEH',
    rewardText: '+$1,500 · +220 RESPECT · AK-47 RIFLE UNLOCKED',
    hook: 'The cornered accountant gasps: "The Benefactor promised us immunity! Why did he send YOU?!"',
    stages: [
      {
        obj: 'Confront Karim "The Tailor" on Jounieh Strip [E]',
        prompt: 'CONFRONT KARIM',
        lines: [
          { sp: 'BENEFACTOR', text: 'Park by the neon strip, Sami. Karim launders invitations for everyone who matters on this coast.' },
          { sp: 'KARIM', text: 'If the velvet hand sent you, keep your voice down. Press [E] and step into the alley.' },
        ],
      },
      {
        obj: 'Recover the Gold Envelope from Karim’s Cabinet [E]',
        prompt: 'INSPECT CABINET',
        lines: [
          { sp: 'KARIM', text: 'Third drawer — heavy ivory cardstock stamped with a gold cedar crest. Grab it fast!' },
          { sp: 'SAMI', text: '"The Grand Masquerade — Sidon Sea Citadel." Damn — their accountant just bolted north!' },
        ],
      },
      {
        obj: 'Intercept the Fleeing Accountant on the Coastal Highway',
        prompt: '',
        lines: [
          { sp: 'KARIM', text: 'Box him in before Byblos! He has the transfer code for their mountain relay!' },
          { sp: 'SAMI', text: 'Hold it! Wait… you just said The Benefactor promised YOU immunity?!' },
        ],
      },
    ],
  },
  {
    id: 4, act: 'ACT II', title: 'SWITCHBACK FREQUENCY',
    rewardText: '+$1,800 · +250 RESPECT · FRAG GRENADES UNLOCKED',
    hook: 'Nadia calls trembling: "Sami… that cultural trust funding the radio repeater pays my newspaper’s legal defense."',
    stages: [
      {
        obj: 'Drive at Dawn to Byblos Crusader Citadel',
        prompt: '',
        lines: [
          { sp: 'BENEFACTOR', text: 'Ignore a panicked thief’s lies, Sami. Follow the convoy north to Byblos Citadel.' },
          { sp: 'SAMI', text: 'You’ve got eyes on every road from Beirut to Keserwan. Who pays for your relay towers?' },
        ],
      },
      {
        obj: 'Clear the 5 Syndicate Guards at Byblos Courtyard',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Five guards burning shipping ledgers in oil drums! Clear the stone courtyard!' },
          { sp: 'BENEFACTOR', text: 'Clean work, Sami. Now smash the VHF radio box too — leave no loose ends.' },
        ],
      },
      {
        obj: 'Inspect the Encrypted VHF Repeater Instead of Burning It [E]',
        prompt: 'READ VHF LOG',
        lines: [
          { sp: 'SAMI', text: 'Smash it? Not a chance. Let’s see where your signal really bounces, "Benefactor."' },
          { sp: 'SAMI', text: 'Channel 7-Alpha… licensed to a Beirut cultural trust. And they just dispatched trucks east to Baalbek.' },
        ],
      },
    ],
  },
  {
    id: 5, act: 'ACT II', title: 'PILLARS OF JUPITER',
    rewardText: '+$2,100 · +280 RESPECT · SVD SNIPER UNLOCKED',
    hook: 'The Benefactor’s voice turns glacial on the open radio: "Don’t make me close both Khoury files."',
    stages: [
      {
        obj: 'Rendezvous with Nadia at Zahle Cedar Safehouse [E]',
        prompt: 'MEET NADIA',
        lines: [
          { sp: 'NADIA', text: 'Drive up the Mount Lebanon pass to Zahle. The cedar forest hides our safehouse.' },
          { sp: 'NADIA', text: 'Their trucks just unloaded beneath the Roman columns of Baalbek an hour ago.' },
        ],
      },
      {
        obj: 'Infiltrate the Temple of Jupiter Ruins in Baalbek',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Two thousand years of Roman sandstone, and they’re using it as a bond warehouse.' },
          { sp: 'BENEFACTOR', text: 'You took an unscheduled detour east, Sami. I didn’t ask you to visit Baalbek.' },
        ],
      },
      {
        obj: 'Neutralize the 5 Vault Guards Among the Roman Columns',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'Your men opened fire the second they saw my headlights, Benefactor!' },
          { sp: 'NADIA', text: 'Use those colossal travertine pillars as cover! Five shooters around the crates!' },
        ],
      },
      {
        obj: 'Inspect the Container 44-B Shadow Registry [E]',
        prompt: 'INSPECT REGISTRY',
        lines: [
          { sp: 'SAMI', text: 'Eastern Gate owns zero ships. Every shell account merges into… Goldratt Heritage Trust?!' },
          { sp: 'BENEFACTOR', text: 'Leave the ledger in the stones, Sami. I let you live out of fondness for your father.' },
        ],
      },
    ],
  },
  {
    id: 6, act: 'ACT II', title: 'RED DUST RUNWAY',
    rewardText: '+$2,500 · +300 RESPECT · AUTO SHOTGUN UNLOCKED',
    hook: 'Uncle Fadi calls breathless from Sidon: "They cleared out Café Al-Manara. Come south — I dug up the 1998 tape."',
    stages: [
      {
        obj: 'Intercept Container 44-B Crates at Tripoli Port Yard',
        prompt: '',
        lines: [
          { sp: 'NADIA', text: 'Goldratt’s cleanup crew is moving the 44-B crates through Tripoli Port containers right now!' },
          { sp: 'SAMI', text: 'Pinning the throttle! If those bearer bonds leave the port, nobody touches him!' },
        ],
      },
      {
        obj: 'Eliminate the 6 Mercenaries in the Container Yard',
        prompt: '',
        lines: [
          { sp: 'SAMI', text: 'They shipped the main vault south — left a six-man kill team among the steel containers!' },
          { sp: 'NADIA', text: 'Watch the heavy with ballistic plates! Clear the yard and get back to Zahle!' },
        ],
      },
      {
        obj: 'Evacuate Back to Zahle Cedar Forest',
        prompt: '',
        lines: [
          { sp: 'FADI', text: 'Sami… they raided Café Al-Manara. I’m hiding with Tariq at Sidon Sea Castle.' },
          { sp: 'FADI', text: 'Bring the Baalbek ledger before sunset. I finally dug up the magnetic tape from 1998.' },
        ],
      },
    ],
  },
  {
    id: 7, act: 'ACT III', title: 'TAPE NINETY-EIGHT',
    rewardText: '+$2,000 · +320 RESPECT · PKM LMG UNLOCKED · DOSSIER 7/7',
    hook: 'Karim calls whispering in panic: "Goldratt locked me on the Sea Castle barge — and I hold the Vault keycard!"',
    stages: [
      {
        obj: 'Drive South to Sidon Crusader Sea Castle Entrance',
        prompt: '',
        lines: [
          { sp: 'NADIA', text: 'If Goldratt owns Eastern Gate, why did he sit at Fadi’s café buying us coffee two days ago?' },
          { sp: 'SAMI', text: 'Because he wanted to look me in the eye before handing me a leash. And I shook his hand.' },
        ],
      },
      {
        obj: 'Play Uncle Fadi’s 1998 Pier 4 Cassette Tape [E]',
        prompt: 'PLAY 1998 TAPE',
        lines: [
          { sp: 'TARIQ', text: 'The charter bond shipment landed off Sidon an hour ago. Press [E] — play the reel, Fadi.' },
          { sp: 'TAPE', text: 'ELIYA: "Pity, Georges. Honest men are rare. Clear the crane cable."' },
        ],
      },
      {
        obj: 'Scout the Crusader Sea Castle Courtyard [E]',
        prompt: 'SCOUT CAUSEWAY',
        lines: [
          { sp: 'SAMI', text: 'Black yachts under floodlights. Gold masks on the guest list.' },
          { sp: 'KARIM', text: 'Sami! Goldratt knows I leaked the invite! His men are scuttling my barge at midnight — help!' },
        ],
      },
    ],
  },
  {
    id: 8, act: 'ACT III', title: 'CAUSEWAY OF GHOSTS',
    rewardText: '+$3,000 · +360 RESPECT · M79 LAUNCHER UNLOCKED',
    hook: 'Karim hands over the Sovereign Vault keycard. Eliya Goldratt is hosting the gala inside his Beirut Citadel!',
    stages: [
      {
        obj: 'Storm the Moonlit Causeway — Clear 6 Elite Guards',
        prompt: '',
        lines: [
          { sp: 'TARIQ', text: 'My loyal Darak squad sealed the highway, Sami. Get Karim off that Crusader jetty!' },
          { sp: 'KARIM', text: 'Behind the ashlar stone walls! Six guards with carbines!' },
        ],
      },
      {
        obj: 'Free Karim & Take the Sovereign Vault Keycard [E]',
        prompt: 'FREE KARIM',
        lines: [
          { sp: 'KARIM', text: 'You actually came back for a rat in a navy suit. Press [E] — take the Sovereign Vault bypass key!' },
          { sp: 'KARIM', text: 'Goldratt flew back to his obsidian Citadel Tower in Beirut in an ivory tuxedo!' },
        ],
      },
      {
        obj: 'Race Back to Beirut Waterfront — Eliya Citadel Plaza',
        prompt: '',
        lines: [
          { sp: 'TARIQ', text: 'If they drop the hydraulic bollards at the Citadel, the gala seals until sunrise! Move!' },
          { sp: 'SAMI', text: 'Spin up your live uplink, Nadia — tonight all of Lebanon sees behind the mask.' },
        ],
      },
    ],
  },
  {
    id: 9, act: 'ACT III', title: 'THE GRAND MASQUERADE',
    rewardText: '+$10,000 · +600 RESPECT · RPG-7 & CAMPAIGN COMPLETE',
    hook: 'Eliya Goldratt is in Darak custody. Fresh cardamom coffee is waiting at Café Al-Manara. Free Roam unlocked!',
    stages: [
      {
        obj: 'Confront Eliya Goldratt at the Citadel Atrium [E]',
        prompt: 'CONFRONT ELIYA',
        lines: [
          { sp: 'ELIYA', text: 'You shook my hand at Café Al-Manara, Sami. Walk forward and hear me out before you ruin order.' },
          { sp: 'SAMI', text: 'Press [E] to face Eliya Goldratt and end the masquerade.' },
        ],
      },
      {
        obj: 'Defeat Eliya Goldratt & His 6 Elite Citadel Guards',
        prompt: '',
        lines: [
          { sp: 'ELIYA', text: 'Half the men cheering you tonight are on page twelve of my ledger!' },
          { sp: 'SAMI', text: 'Then let them answer for page twelve in daylight!' },
        ],
      },
      {
        obj: 'Upload the Sovereign Archive to Nadia’s Broadcast [E]',
        prompt: 'UPLOAD ARCHIVE',
        lines: [
          { sp: 'SAMI', text: 'Eliya’s down! Press [E] at Container 44-B’s terminal to push the archive live!' },
          { sp: 'NADIA', text: 'Upload at 100%! Every ledger from 1998 is live across Beirut, Jounieh, Baalbek, and Sidon!' },
        ],
      },
      {
        obj: 'Dawn Epilogue — Return to Uncle Fadi at Cafe Al-Manara',
        prompt: '',
        lines: [
          { sp: 'TARIQ', text: 'Goldratt is in cuffs — no diplomatic immunity, no redactions. Drive safe, Sami.' },
          { sp: 'FADI', text: 'Two chairs are waiting at Café Al-Manara, habibi. Fresh cardamom. On the house this time.' },
        ],
      },
    ],
  },
];
