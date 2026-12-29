// THE GRAND MASQUERADE — Narrative Director Script, 7-Clue Evidence Dossier,
// Multi-Turn Live 2.39:1 In-Engine Conversations & Tony + Ali Dynamic Banter.
// ZERO EARLY SPOILERS: Eliya Goldratt greets Tony & Ali warmly at Cafe Al-Manara in M01,
// operates anonymously as "ENCRYPTED RADIO" in Act II, and is unmasked ONLY via
// Clue 7 (Uncle Fadi's 1998 Pier 4 tape) in Mission 08!

export const SPEAKERS = {
  TONY:       { label: 'TONY KHOURY',        role: 'BEIRUT DRIVER',      init: 'TK', img: './assets/noir/portrait_tony.webp?v=37',     color: '#f8fafc', bg: '#1e3a5f', pitch: 0.94, rate: 1.03, female: false },
  ALI:        { label: 'ALI HADDAD',         role: 'TONY’S PARTNER',     init: 'AH', img: './assets/noir/portrait_ali.webp?v=37',      color: '#4ade80', bg: '#14532d', pitch: 1.08, rate: 1.10, female: false },
  NADIA:      { label: 'NADIA HADDAD',       role: 'PORT JOURNALIST',    init: 'NH', img: './assets/noir/portrait_nadia.webp?v=37',    color: '#fb7185', bg: '#881337', pitch: 1.24, rate: 1.03, female: true  },
  FADI:       { label: 'UNCLE FADI',         role: 'CAFÉ AL-MANARA',     init: 'UF', img: './assets/noir/portrait_fadi.webp?v=37',     color: '#fbbf24', bg: '#78350f', pitch: 0.80, rate: 0.94, female: false },
  GOLDRATT:   { label: 'ELIYA GOLDRATT',     role: 'BEIRUT FINANCIER',   init: 'EG', img: './assets/noir/portrait_goldratt.webp?v=37', color: '#fde68a', bg: '#713f12', pitch: 0.82, rate: 0.92, female: false },
  ELIYA:      { label: 'ELIYA GOLDRATT',     role: 'THE ARCHITECT',      init: 'EG', img: './assets/noir/portrait_goldratt.webp?v=37', color: '#f43f5e', bg: '#881337', pitch: 0.82, rate: 0.92, female: false },
  TARIQ:      { label: 'CAPT. TARIQ',        role: 'LEBANESE DARAK',     init: 'TM', img: './assets/noir/portrait_tariq.webp?v=37',    color: '#60a5fa', bg: '#1e3a8a', pitch: 0.86, rate: 0.99, female: false },
  KARIM:      { label: 'KARIM "THE TAILOR"', role: 'JOUNIEH FIXER',      init: 'KN', img: './assets/noir/portrait_karim.webp?v=37',    color: '#c084fc', bg: '#581c87', pitch: 1.02, rate: 1.05, female: false },
  BENEFACTOR: { label: 'ENCRYPTED RADIO',    role: 'VHF CH. 7-ALPHA',    init: '??', img: '', color: '#2dd4bf', bg: '#134e4a', pitch: 0.82, rate: 0.92, female: false },
  TAPE:       { label: '1998 CASSETTE TAPE', role: 'PIER 4 RECORDING',   init: '98', img: '', color: '#f97316', bg: '#7c2d12', pitch: 0.84, rate: 0.94, female: false },
  LOCAL_M:    { label: 'BEIRUT LOCAL',       role: 'CORNICHE RESIDENT',  init: 'LB', img: './assets/noir/portrait_fadi.webp?v=37',     color: '#38bdf8', bg: '#0c4a6e', pitch: 0.96, rate: 1.04, female: false },
  LOCAL_F:    { label: 'MAYA • RAOUCHE',     role: 'BEIRUT RESIDENT',    init: 'MY', img: './assets/noir/portrait_nadia.webp?v=37',    color: '#f472b6', bg: '#831843', pitch: 1.18, rate: 1.04, female: true  },
};

// Live Tony <-> Ali reactive banter when switching operators ([Tab])!
export const DUO_SWITCH_BANTER = [
  [
    { sp: 'TONY', text: 'You’re up, Ali — try not to scratch the G-Class this time.' },
    { sp: 'ALI',  text: 'Relax habibi, I drive smoother than you with one hand on a manousheh.' },
  ],
  [
    { sp: 'ALI',  text: 'Take the lead, Tony — you’ve got the cooler head when bullets fly.' },
    { sp: 'TONY', text: 'Stay on my right shoulder, bro. Same as Hamra.' },
  ],
  [
    { sp: 'TONY', text: 'Ali, eyes on the rooftops — Beirut likes surprises.' },
    { sp: 'ALI',  text: 'Always got your back, Tony. Since day one.' },
  ],
];

// Live Tony <-> Ali reactions when slamming a vehicle into walls or cars!
export const CRASH_BANTER = [
  [
    { sp: 'ALI',  text: 'WALLAH TONY! Watch the limestone, bro — my ribs!' },
    { sp: 'TONY', text: 'Tires broke loose on the salt! Hang on, Ali!' },
  ],
  [
    { sp: 'TONY', text: 'Whoa — solid wall! You alright, Ali?' },
    { sp: 'ALI',  text: 'I’m fine, I’m fine — tell Uncle Fadi we need a mechanic!' },
  ],
  [
    { sp: 'ALI',  text: 'Ya zalameh, is this a shortcut or a demolition derby?!' },
    { sp: 'TONY', text: 'Hey, we’re still moving, aren’t we?' },
  ],
];

// Living-world Tony <-> Ali cruise banter while exploring Lebanon!
export const CRUISE_BANTER = [
  [
    { sp: 'ALI',  text: 'Tony, be honest — did Eliya Goldratt seem too polite back at Fadi’s café?' },
    { sp: 'TONY', text: 'Guys with ten-story towers in Solidere don’t remember your coffee order for free, Ali.' },
  ],
  [
    { sp: 'TONY', text: 'Smell that sea breeze off Raouche. Nowhere on earth like Beirut at sunset.' },
    { sp: 'ALI',  text: 'Yeah, well, when we finish this job, you’re buying knefeh for the whole street.' },
  ],
  [
    { sp: 'ALI',  text: 'Remember when Nadia used to yell at us for racing up the Jounieh highway?' },
    { sp: 'TONY', text: 'She’s your cousin, Ali — she’s still yelling at us, just with better journalism.' },
  ],
  [
    { sp: 'TONY', text: 'Stick close, Ali. Whoever cleared Container 44-B owns half the checkpoints on this coast.' },
    { sp: 'ALI',  text: 'Good. Then it’s Tony and Ali against the whole syndicate. Just how we like it.' },
  ],
];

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
    truth: 'Tony’s father, Georges Khoury, chipped this exact die struggling against two enforcers on Pier 4 in 1998.',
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
    surface: 'Channel 7-Alpha — the encrypted radio frequency guiding Tony & Ali — bounces off a Beirut cultural foundation repeater.',
    truth: 'The repeater is licensed directly to Goldratt Heritage Trust, Eliya’s public philanthropic front.',
  },
  {
    bit: 6,
    code: 'EXHIBIT 06',
    name: 'Baalbek Phantom Registry',
    mission: 'M06 · Pillars of Jupiter',
    surface: 'Eastern Gate Shipping owns zero vessels. Every shell account merges into one parent entity: Goldratt Heritage Trust.',
    truth: 'The Benefactor was never helping Tony & Ali dismantle the cartel — he was using them to prune disloyal brokers.',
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

// 4 Multi-Shot Live 2.39:1 In-Engine Cinematics — REAL BACK-AND-FORTH CONVERSATIONS!
export const STORY_CINEMATICS = {
  0: [
    {
      act: 'ACT I · BEIRUT CORNICHE',
      title: 'TONY & ALI AT SUNSET',
      dialogue: [
        { sp: 'ALI',  text: 'Wallah Tony, look at Raouche at golden hour. Tell me again why we don’t just buy a fishing boat and disappear.' },
        { sp: 'TONY', text: 'Because every time we try to take a quiet afternoon, Ali, you double-park our G-Class in front of the Darak.' },
        { sp: 'FADI', text: 'Yalla shabeb, enough arguing! Cardamom coffee’s on the table — and Nadia brought something from Pier 4.' },
      ],
    },
    {
      act: 'ACT I · CAFÉ AL-MANARA',
      title: 'MR. ELIYA GOLDRATT',
      dialogue: [
        { sp: 'GOLDRATT', text: 'Ahlan Tony, Ali — still inseparable, I see. Fadi, put their coffees and Nadia’s on my tab. Your heritage lease cleared today.' },
        { sp: 'TONY',     text: 'Appreciate it, Mr. Goldratt. Half of Beirut runs on your foundation checks these days.' },
        { sp: 'ALI',      text: 'Five-thousand-dollar cream linen suit at a seaside café, Tony… and the guy still knows both our names.' },
      ],
    },
    {
      act: 'ACT I · MISSION 01',
      title: 'THE MISSING MANIFEST',
      dialogue: [
        { sp: 'NADIA', text: 'Guys, focus. Container 44-B vanished off Pier 4 using a customs override retired in 1998 — your dad’s old dock, Tony.' },
        { sp: 'TONY',  text: 'Hold on. My father died on Pier 4 in ’98. Let’s check Nadia’s file with Uncle Fadi right now.' },
        { sp: 'ALI',   text: 'Say the word, bro. Tony and Ali — wherever this leads, I’m riding shotgun.' },
      ],
    },
  ],
  1: [
    {
      act: 'ACT II · JOUNIEH NEON BAY',
      title: 'THE VOICE ON CHANNEL 7',
      dialogue: [
        { sp: 'BENEFACTOR', text: 'Your coastal road is clear, Tony and Ali. Find Karim “The Tailor” under the Jounieh casino strip.' },
        { sp: 'ALI',        text: 'Yo Tony, how does a stranger on encrypted VHF know both our names and clear Darak checkpoints for us?' },
        { sp: 'TONY',       text: 'I don’t trust him, Ali — but right now he’s the only one pointing us toward who owns Container 44-B.' },
      ],
    },
    {
      act: 'ACT II · MISSION 04',
      title: 'THE TAILOR OF JOUNIEH',
      dialogue: [
        { sp: 'KARIM', text: 'Tony Khoury and Ali Haddad. Either you two are very brave or terribly dressed for a syndicate gala.' },
        { sp: 'ALI',   text: 'Easy on the jacket, Karim — we came for the invitation list, not fashion advice.' },
        { sp: 'TONY',  text: 'Keep your voice down, Ali. Talk to Karim — let’s see who’s hosting this Masquerade.' },
      ],
    },
  ],
  2: [
    {
      act: 'ACT III · SIDON SEA CASTLE',
      title: 'TAPE NINETY-EIGHT',
      dialogue: [
        { sp: 'FADI',  text: 'Forgive me, Tony… Ali. I hid this brass tin under Café Al-Manara for 28 years because I thought silence would keep you boys alive.' },
        { sp: 'TONY',  text: 'Uncle Fadi, what’s on that cassette? Is that my father’s voice from Pier 4?' },
        { sp: 'TARIQ', text: 'Press play, Tony. Every redacted page in File 98-04 leads straight to this tape.' },
      ],
    },
    {
      act: 'ACT III · PIER 4 REEL (1998)',
      title: 'THE VOICE ON THE RADIO',
      dialogue: [
        { sp: 'TAPE', text: 'GEORGES KHOURY: "Put the wax die down, Eliya! The port isn’t yours to sell!"' },
        { sp: 'TAPE', text: 'ELIYA GOLDRATT: "Pity, Georges. Honest men are rare. Clear the crane cable."' },
        { sp: 'ALI',  text: '…Wallah, freeze that tape! Tony — THAT’S THE EXACT VOICE FROM OUR CAR RADIO!!' },
      ],
    },
    {
      act: 'ACT III · CONSPIRACY SOLVED',
      title: 'ELIYA GOLDRATT UNMASKED',
      dialogue: [
        { sp: 'TONY',  text: '"E.G." on the manifest… the philanthropist buying our coffee at Fadi’s… the Benefactor on Channel 7. It was Eliya Goldratt.' },
        { sp: 'ALI',   text: 'He played us to wipe out his rival brokers, Tony! And he’s holding Karim at the Sea Castle!' },
        { sp: 'TARIQ', text: 'Then we end Eliya’s masquerade tonight, boys. Free Karim — then we hit his Beirut Citadel.' },
      ],
    },
  ],
  3: [
    {
      act: 'ACT III · GRAND FINALE',
      title: 'THE GRAND MASQUERADE',
      dialogue: [
        { sp: 'NADIA', text: 'Signal’s hot, Tony and Ali! Plug my drive into Eliya’s atrium terminal and every ledger hits every newsroom in Lebanon!' },
        { sp: 'ALI',   text: 'Look up at that obsidian tower, Tony. Remember when he paid for our cardamom coffee?' },
        { sp: 'TONY',  text: 'Tonight we settle the tab, Ali. Together.' },
      ],
    },
    {
      act: 'ACT III · CITADEL ATRIUM',
      title: 'THE MASK DROPS',
      dialogue: [
        { sp: 'ELIYA', text: 'Ah. Tony and Ali. Always together, just like at Fadi’s café. Nations don’t survive on honesty — they survive on leverage.' },
        { sp: 'TONY',  text: 'You murdered my father on Pier 4 and dressed it up as charity, Goldratt. We brought the 1998 tape.' },
        { sp: 'ALI',   text: 'Your masquerade’s over, Eliya — Tariq’s Darak units already sealed every street around this tower!' },
      ],
    },
    {
      act: 'ACT III · FINAL RECKONING',
      title: 'TONY & ALI VS. THE SYNDICATE',
      dialogue: [
        { sp: 'ELIYA', text: 'Then let’s see how far brotherhood gets you against my private guard. Finish them!' },
        { sp: 'ALI',   text: 'Take cover behind the marble pillars, Tony — I’ve got the left flank!' },
        { sp: 'TONY',  text: 'Just like old times, Ali. Let’s bring him down!' },
      ],
    },
  ],
};

// All 10 Story Missions + Back-and-Forth Tony & Ali Conversations + Cliffhanger Hooks
export const STORY_MISSIONS = [
  {
    id: 0, act: 'ACT I', title: 'CARDAMOM & SALT',
    rewardText: '+$500 · +100 RESPECT · 9MM PISTOL UNLOCKED',
    hook: 'A courier van just pulled out of Zaitunay Marina carrying a sealed crate toward Downtown Beirut.',
    stages: [
      {
        obj: 'Talk to Uncle Fadi & Nadia at Café Al-Manara',
        prompt: 'TALK TO FADI & NADIA',
        lines: [
          { sp: 'FADI',  text: 'Come over here, Tony and Ali — Nadia’s been pacing my veranda for an hour.' },
          { sp: 'ALI',   text: 'She only paces like that when she found a story that’ll get us all arrested, Tony.' },
          { sp: 'NADIA', text: 'Walk up and press [E] — I want you both to see this Pier 4 customs slip.' },
        ],
      },
      {
        obj: 'Drive along the Corniche to Raouche Overlook',
        prompt: '',
        lines: [
          { sp: 'NADIA', text: 'Container 44-B cleared Beirut Port with a 1998 override code — right where your father worked, Tony.' },
          { sp: 'TONY',  text: 'Hop in our G-Class beside the café ([E]), Ali. Let’s roll down the Corniche to Raouche Overlook.' },
          { sp: 'ALI',   text: 'Right behind you, bro. And remember — real solid walls out here, don’t clip the limestone!' },
        ],
      },
      {
        obj: 'Inspect Locker 14 at Zaitunay Marina Promenade',
        prompt: 'SEARCH LOCKER 14',
        lines: [
          { sp: 'ALI',   text: 'There’s the white yacht Nadia texted about — Slip 9, transponder off.' },
          { sp: 'TONY',  text: 'Nadia says the carbon manifest is stashed inside Locker 14. Cover me while I check it ([E]).' },
          { sp: 'NADIA', text: 'Check the initials at the bottom of that slip — "E.G." Who still uses a 1998 seal?' },
        ],
      },
    ],
  },
  {
    id: 1, act: 'ACT I', title: 'GHOST LEDGER',
    rewardText: '+$850 · +150 RESPECT · MP5 SMG UNLOCKED',
    hook: 'Capt. Tariq Mansour texts Tony & Ali from the Darak Checkpoint: "Come after dark. Bring that wax stamp."',
    stages: [
      {
        obj: 'Drive to Downtown Beirut Courthouse Plaza',
        prompt: '',
        lines: [
          { sp: 'ALI',   text: '"E.G." on Container 44-B’s slip… Eastern Gate Shipping, right Tony?' },
          { sp: 'TONY',  text: 'Maybe. Nadia tracked their courier van straight to the old Courthouse notary downtown.' },
          { sp: 'NADIA', text: 'Be careful, you two — press [Tab] anytime if you want Ali taking point.' },
        ],
      },
      {
        obj: 'Inspect the Notary Wax Seal on the Courthouse Steps',
        prompt: 'INSPECT WAX SEAL',
        lines: [
          { sp: 'TONY', text: 'Wax is still warm, Ali. A brass state customs die with a hairline crack across the cedar.' },
          { sp: 'ALI',  text: 'Wait… Tony, black sedans just blocked the plaza exit! Grab the seal ([E])!' },
        ],
      },
      {
        obj: 'Clear the 4 Syndicate Enforcers (Use Cover!)',
        prompt: '',
        lines: [
          { sp: 'ALI',  text: 'Four armed gunmen over a brass stamp! Get behind the stone pillars, Tony!' },
          { sp: 'TONY', text: 'Covering you, Ali! Take them down cleanly — watch the crossfire!' },
        ],
      },
      {
        obj: 'Return the Cracked Seal to Uncle Fadi at Café Al-Manara',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'Plaza’s clear. You hit, Ali?' },
          { sp: 'ALI',  text: 'Not a scratch, bro. Let’s drive this cracked brass seal back to Uncle Fadi — he’ll recognize it.' },
          { sp: 'FADI', text: 'Ya Allah… your father chipped that exact cedar branch fighting two men on Pier 4 in ’98.' },
        ],
      },
    ],
  },
  {
    id: 2, act: 'ACT I', title: 'CHECKPOINT 98',
    rewardText: '+$1,200 · +200 RESPECT · PUMP SHOTGUN UNLOCKED',
    hook: 'As Tony & Ali race north out of Beirut, a calm velvet voice hijacks their car radio on Channel 7…',
    stages: [
      {
        obj: 'Drive north to the Darak Corniche Checkpoint',
        prompt: '',
        lines: [
          { sp: 'TONY',  text: 'Midnight on the Corniche. Uncle Fadi said Captain Tariq hid the original 1998 file.' },
          { sp: 'ALI',   text: 'Tariq used to bust us for street-racing in Gemmayzeh — weird seeing him on our side.' },
          { sp: 'TARIQ', text: 'Kill your high beams before the barriers, Tony and Ali. Meet me by the Darak cruiser.' },
        ],
      },
      {
        obj: 'Speak with Captain Tariq Mansour [E]',
        prompt: 'TALK TO CAPT. TARIQ',
        lines: [
          { sp: 'TARIQ', text: 'File 98-04 — your father’s "crane accident." Every signature was wiped by a high-level civilian patron.' },
          { sp: 'ALI',   text: 'Wait — headlights jumping the median! Hit squad, Tony!' },
        ],
      },
      {
        obj: 'Repel the 5-Man Syndicate Hit Squad',
        prompt: '',
        lines: [
          { sp: 'TARIQ', text: 'Take the Jersey barriers for cover, boys! Don’t let them burn File 98-04!' },
          { sp: 'TONY',  text: 'Ali, flush them on the right! Five hostiles — clear the checkpoint!' },
        ],
      },
      {
        obj: 'Escape north along the coastal highway to Jounieh Bay',
        prompt: '',
        lines: [
          { sp: 'ALI',        text: 'Checkpoint’s clear! Punch the nitro north toward Jounieh before backup shows up!' },
          { sp: 'BENEFACTOR', text: 'Impressive work, Tony and Ali. I’ve cleared the road to Jounieh. Meet Karim "The Tailor" under the neon strip.' },
          { sp: 'TONY',       text: '…Who the hell just hacked our VHF radio?! And how does he know our names, Ali?' },
        ],
      },
    ],
  },
  {
    id: 3, act: 'ACT II', title: 'THE TAILOR OF JOUNIEH',
    rewardText: '+$1,500 · +220 RESPECT · AK-47 UNLOCKED',
    hook: 'The gold gala invite points to an encrypted VHF tower high above Byblos Crusader Citadel.',
    stages: [
      {
        obj: 'Talk to Karim "The Tailor" Nassar under the Jounieh Strip',
        prompt: 'TALK TO KARIM',
        lines: [
          { sp: 'KARIM', text: 'Tony and Ali — if the Benefactor sent you, step out of the headlights and talk ([E]).' },
          { sp: 'ALI',   text: 'Guy talks like he’s selling bespoke tuxedos to the CIA, Tony.' },
        ],
      },
      {
        obj: 'Inspect the Gold Gala Invite inside Karim’s Atelier',
        prompt: 'INSPECT GALA INVITE',
        lines: [
          { sp: 'KARIM', text: 'Look at the wax crest on this invite: "The Grand Masquerade — Sidon Sea Citadel."' },
          { sp: 'TONY',  text: 'Same cracked cedar seal as my father’s die, Ali! Press [E] to log it in our dossier.' },
        ],
      },
      {
        obj: 'Intercept the Syndicate Accountant on the Coastal Highway',
        prompt: '',
        lines: [
          { sp: 'ALI',  text: 'Karim says the syndicate accountant just bolted north toward Byblos in a dark sedan!' },
          { sp: 'TONY', text: 'Get in the Ferrari or G-Class — let’s chase him down before he crosses the coastal tunnel!' },
        ],
      },
    ],
  },
  {
    id: 4, act: 'ACT II', title: 'SWITCHBACK FREQUENCY',
    rewardText: '+$1,800 · +250 RESPECT · FRAG GRENADES UNLOCKED',
    hook: 'The VHF repeater log traces straight to a Beirut philanthropic trust — Nadia wants Tony & Ali in Zahle.',
    stages: [
      {
        obj: 'Drive at dawn to Byblos Crusader Citadel',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'Dawn over Byblos. The accountant dropped a radio key pointing to a relay dish at the Crusader Citadel.' },
          { sp: 'ALI',  text: 'We crack that frequency, Tony, we finally learn who this "Benefactor" actually is.' },
        ],
      },
      {
        obj: 'Clear the 5 Relay Guards at Byblos Citadel',
        prompt: '',
        lines: [
          { sp: 'ALI',  text: 'Five mercenaries guarding the stone walls — use the ancient arches for cover, Tony!' },
          { sp: 'TONY', text: 'Moving up on your mark, Ali!' },
        ],
      },
      {
        obj: 'Inspect the Encrypted VHF Repeater [E]',
        prompt: 'DECODE VHF LOG',
        lines: [
          { sp: 'TONY', text: 'Channel 7-Alpha bounces straight through a Beirut cultural foundation repeater.' },
          { sp: 'ALI',  text: 'Wait… a charity foundation? Grab that frequency log ([E]) and let’s call Nadia!' },
        ],
      },
    ],
  },
  {
    id: 5, act: 'ACT II', title: 'PILLARS OF JUPITER',
    rewardText: '+$2,100 · +280 RESPECT · SVD SNIPER UNLOCKED',
    hook: 'Every shell company merges into Goldratt Heritage Trust — and Container 44-B just arrived in Tripoli Port.',
    stages: [
      {
        obj: 'Meet Nadia at the Zahle Cedar Safehouse',
        prompt: 'TALK TO NADIA',
        lines: [
          { sp: 'NADIA', text: 'Tony! Ali! Thank God you made it up Mount Lebanon — look at the shell registry I pulled.' },
          { sp: 'ALI',   text: 'She’s got three laptops open and six cups of coffee, Tony. This is big.' },
        ],
      },
      {
        obj: 'Drive into the Bekaa Valley to Baalbek Temple of Jupiter',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'The syndicate’s physical ledger is stored beneath the Roman columns at Baalbek.' },
          { sp: 'ALI',  text: 'Highway’s wide open through the Bekaa Valley — let’s fly, Tony!' },
        ],
      },
      {
        obj: 'Neutralize the 5 Bekaa Syndicate Guards',
        prompt: '',
        lines: [
          { sp: 'ALI',  text: 'Syndicate shooters between the Roman pillars! Watch those sightlines, Tony!' },
          { sp: 'TONY', text: 'Use the limestone columns as cover — clear all five!' },
        ],
      },
      {
        obj: 'Inspect the Shadow Registry beneath the Temple [E]',
        prompt: 'INSPECT LEDGER',
        lines: [
          { sp: 'TONY',  text: 'Eastern Gate Shipping doesn’t own a single boat, Ali. Every shell leads to one name…' },
          { sp: 'NADIA', text: 'Goldratt Heritage Trust?! Wait — Eliya Goldratt from Uncle Fadi’s café?!' },
        ],
      },
    ],
  },
  {
    id: 6, act: 'ACT II', title: 'RED DUST RUNWAY',
    rewardText: '+$2,500 · +300 RESPECT · AUTO SHOTGUN UNLOCKED',
    hook: 'Uncle Fadi calls in tears: "Bring Ali and meet Tariq at Sidon Sea Castle. I have a tape from 1998."',
    stages: [
      {
        obj: 'Intercept Container 44-B at Tripoli Port Container Yard',
        prompt: '',
        lines: [
          { sp: 'BENEFACTOR', text: 'Well done clearing Baalbek, Tony and Ali. Now finish the brokers at Tripoli Port.' },
          { sp: 'ALI',        text: 'He’s using us like his personal clean-up crew, Tony! Let’s hit Tripoli and take 44-B ourselves!' },
        ],
      },
      {
        obj: 'Clear the 6 Port Mercenaries among the Shipping Containers',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'Six mercenaries around Container 44-B! Use the steel containers for hard cover, Ali!' },
          { sp: 'ALI',  text: 'Watch the heavy gunner by the blue stack — I’m flanking!' },
        ],
      },
      {
        obj: 'Evacuate back to Nadia’s Zahle Safehouse',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'Container 44-B is empty — just shredded archive servers. Let’s get back to Zahle fast.' },
          { sp: 'FADI', text: 'Tony, Ali — come straight to Sidon Sea Castle after Zahle. It’s time you heard the 1998 tape.' },
        ],
      },
    ],
  },
  {
    id: 7, act: 'ACT III', title: 'TAPE NINETY-EIGHT',
    rewardText: '+$2,000 · +320 RESPECT · PKM LMG UNLOCKED',
    hook: 'Eliya Goldratt’s private guards have seized Karim Nassar inside Sidon’s offshore Crusader Sea Castle!',
    stages: [
      {
        obj: 'Drive south to Sidon Sea Castle Causeway',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'Uncle Fadi and Captain Tariq are waiting on the stone causeway in Sidon.' },
          { sp: 'ALI',  text: 'Whatever’s on that 1998 tape, bro… you’re not listening to it alone.' },
        ],
      },
      {
        obj: 'Listen to Uncle Fadi’s 1998 Pier 4 Tape [E]',
        prompt: 'PLAY 1998 TAPE',
        lines: [
          { sp: 'FADI', text: 'Press [E], Tony. Hear the man who smiled at you over coffee at Café Al-Manara.' },
          { sp: 'ALI',  text: 'Eliya Goldratt… the Benefactor… the man who killed your father. Wallah, he’s finished.' },
        ],
      },
      {
        obj: 'Scout the Offshore Sea Castle Jetty [E]',
        prompt: 'SCOUT CASTLE JETTY',
        lines: [
          { sp: 'TARIQ', text: 'Goldratt’s men grabbed Karim "The Tailor" before he could testify. He’s inside the Sea Castle.' },
          { sp: 'TONY',  text: 'Walk down the causeway and check the gate ([E]) — tonight we take Karim back.' },
        ],
      },
    ],
  },
  {
    id: 8, act: 'ACT III', title: 'CAUSEWAY OF GHOSTS',
    rewardText: '+$3,000 · +360 RESPECT · M79 LAUNCHER UNLOCKED',
    hook: 'Karim hands Tony & Ali the Citadel keycard: "Eliya’s waiting in his ivory tuxedo at the Beirut Waterfront."',
    stages: [
      {
        obj: 'Assault Sidon Sea Castle & Clear 6 Elite Guards',
        prompt: '',
        lines: [
          { sp: 'ALI',  text: 'Six of Goldratt’s elite guards holding the moonlit causeway! Ready, Tony?!' },
          { sp: 'TONY', text: 'Always ready, Ali. Push up the stone bridge and clear them out!' },
        ],
      },
      {
        obj: 'Free Karim "The Tailor" inside the Sea Castle [E]',
        prompt: 'FREE KARIM',
        lines: [
          { sp: 'KARIM', text: 'Tony! Ali! Never been happier to see two badly dressed Beirut boys! Press [E]!' },
          { sp: 'ALI',   text: 'Saved your life and you’re still roasting our jackets, Karim!' },
        ],
      },
      {
        obj: 'Race north to the 135m Eliya Citadel in Beirut!',
        prompt: '',
        lines: [
          { sp: 'KARIM', text: 'Eliya’s preparing to wipe the master ledger at his Beirut Citadel penthouse!' },
          { sp: 'TONY',  text: 'Floor it back to Beirut, Ali — the Grand Masquerade ends tonight!' },
        ],
      },
    ],
  },
  {
    id: 9, act: 'ACT III', title: 'THE GRAND MASQUERADE',
    rewardText: '+$10,000 · +600 RESPECT · RPG-7 + IVORY GT UNLOCKED',
    hook: 'CAMPAIGN COMPLETE — Lebanon is free. Enjoy Free Roam with Tony & Ali!',
    stages: [
      {
        obj: 'Confront Eliya Goldratt at the Citadel Atrium [E]',
        prompt: 'CONFRONT ELIYA',
        lines: [
          { sp: 'ELIYA', text: 'Step forward, Tony and Ali. Let’s speak like civilized Beirut gentlemen before the music stops.' },
          { sp: 'TONY',  text: 'Walk up to him ([E]), Ali. Let him hear the 1998 tape face-to-face.' },
        ],
      },
      {
        obj: 'Defeat Eliya Goldratt & His 6 Citadel Guards!',
        prompt: '',
        lines: [
          { sp: 'ELIYA', text: 'You think one cassette tape topples an empire?! Kill them both!' },
          { sp: 'ALI',   text: 'Tony, watch Eliya’s heavy fire! Keep moving and drop his guards!' },
          { sp: 'TONY',  text: 'For Pier 4, for my father, and for Beirut — let’s finish this, Ali!' },
        ],
      },
      {
        obj: 'Upload Nadia’s Ledger Archive at the Terminal [E]',
        prompt: 'UPLOAD ARCHIVE',
        lines: [
          { sp: 'NADIA', text: 'Eliya’s down! Plug my drive into the atrium terminal ([E]) — every newsroom in Lebanon is live!' },
          { sp: 'ALI',   text: 'Do it, Tony! Burn the whole masquerade to the ground!' },
        ],
      },
      {
        obj: 'Drive back to Uncle Fadi’s Café Al-Manara at Dawn',
        prompt: '',
        lines: [
          { sp: 'TONY', text: 'Dawn over Beirut, Ali. Tariq’s got Goldratt in cuffs and Nadia’s headline just broke.' },
          { sp: 'ALI',  text: 'Drive us back to Café Al-Manara, bro. Uncle Fadi owes us the strongest cardamom coffee in Lebanon.' },
          { sp: 'FADI', text: 'Welcome home, Tony and Ali. Your father would be proud of you both.' },
        ],
      },
    ],
  },
];


// Interactive Open-World NPC Conversations (Named Cast + Living Beirut Street Locals via [E] TALK!)
export const NPC_INTERACT_LINES = {
  1: { // Uncle Fadi
    name: 'UNCLE FADI',
    sets: [
      [
        { sp: 'FADI', text: 'Ahlan ya shabeb! Fresh cardamom ahweh is hot — Tony, stop letting Ali drift in front of my terrace!' },
        { sp: 'ALI',  text: 'Amo Fadi, it was a controlled powerslide! Barely touched the curb!' },
      ],
      [
        { sp: 'FADI', text: 'Keep your heads low around Pier 4, Tony. Your father trusted the wrong men in ’98… don’t make his mistake.' },
        { sp: 'TONY', text: 'We’ve got each other’s backs, Amo Fadi. Nobody touches Tony and Ali.' },
      ],
    ],
  },
  2: { // Nadia Haddad
    name: 'NADIA HADDAD',
    sets: [
      [
        { sp: 'NADIA', text: 'Tony, Ali — every customs paper from Container 44-B has the same gold filigree watermark. Follow the beacon.' },
        { sp: 'TONY',  text: 'Stay safe at the café, Nadia. We’ll bring you the names.' },
      ],
      [
        { sp: 'NADIA', text: 'Ali, if you wreck another car on the Jounieh highway I’m putting your mugshot on the front page.' },
        { sp: 'ALI',   text: 'Make sure you use my good side, cousin!' },
      ],
    ],
  },
  3: { // Eliya Goldratt
    name: 'ELIYA GOLDRATT',
    sets: [
      [
        { sp: 'GOLDRATT', text: 'Beirut rewards men who understand leverage, Tony. Enjoy the G-Class — and tell Ali his coffee is on my tab.' },
        { sp: 'ALI',      text: 'Wallah Tony, this guy smiles like he owns the Mediterranean Sea.' },
      ],
    ],
  },
  4: { // Capt. Tariq
    name: 'CAPT. TARIQ',
    sets: [
      [
        { sp: 'TARIQ', text: 'Khoury. Haddad. Keep the street racing off the Corniche — unless you’re chasing the syndicate out of my port.' },
        { sp: 'TONY',  text: 'We’re on the same side tonight, Captain.' },
      ],
    ],
  },
  5: { // Karim "The Tailor"
    name: 'KARIM "THE TAILOR"',
    sets: [
      [
        { sp: 'KARIM', text: 'Jounieh Bay belongs to whoever holds the golden invitation, habibi. Want tailored armor or the guest list?' },
        { sp: 'ALI',   text: 'Both, Karim. And make sure Tony’s jacket fits over a 9mm.' },
      ],
    ],
  },
};

export const STREET_CIVILIAN_CHATS = [
  [
    { sp: 'LOCAL_M', text: 'Yalla ya shabeb! Nice ride on the Corniche — just watch the Darak radar past Raouche!' },
    { sp: 'ALI',     text: 'Shukran habibi! Nobody catches us on this highway!' },
  ],
  [
    { sp: 'LOCAL_F', text: 'Did you hear the sirens near Pier 4? Half of Beirut is talking about that missing container.' },
    { sp: 'TONY',    text: 'Stay clear of the docks tonight, sister. We’re handling it.' },
  ],
  [
    { sp: 'LOCAL_M', text: 'Wallah, Eliya Goldratt’s tower lights up the whole waterfront — they say he’s throwing a masquerade in Sidon.' },
    { sp: 'ALI',     text: 'Tony, even the guys drinking coffee on the Corniche know about Goldratt’s gala.' },
  ],
  [
    { sp: 'LOCAL_F', text: 'Beirut at golden hour never loses its magic… drive safe, boys!' },
    { sp: 'TONY',    text: 'Always, habibti. Take care!' },
  ],
  [
    { sp: 'LOCAL_M', text: 'If you’re heading up to Jounieh or Baalbek, take the red Ferrari — that G-Class eats hills for breakfast too!' },
    { sp: 'ALI',     text: 'Hear that, Tony? Man of culture right here.' },
  ],
];
