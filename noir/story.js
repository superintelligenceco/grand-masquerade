// THE GRAND MASQUERADE — Mediterranean Noir Interactive Script & Cast (v1.0 Remake)
// 6 tight, choice-driven chapters starring Tony Khoury & Ali Haddad, Eliya Goldratt,
// Nadia Haddad, Uncle Fadi, Capt. Tariq Mansour, and Karim "The Tailor" Nassar.

export const CAST = {
  TONY: {
    id: 'TONY',
    name: 'TONY KHOURY',
    role: 'BEIRUT DRIVER • HALF OF THE DUO',
    color: '#f5c26b',
    accent: '#2a4a6e',
    portrait: 'assets/noir/portrait_tony.webp',
    side: 'left',
    pitch: 0.94,
    rate: 1.02,
    female: false,
  },
  ALI: {
    id: 'ALI',
    name: 'ALI HADDAD',
    role: 'TONY’S PARTNER • SHOTGUN & FIXER',
    color: '#86efac',
    accent: '#24523b',
    portrait: 'assets/noir/portrait_ali.webp',
    side: 'left',
    pitch: 1.04,
    rate: 1.08,
    female: false,
  },
  GOLDRATT: {
    id: 'GOLDRATT',
    name: 'ELIYA GOLDRATT',
    role: 'BEIRUT FINANCIER • CEDAR FOUNDATION',
    color: '#fde68a',
    accent: '#6b4f1d',
    portrait: 'assets/noir/portrait_goldratt.webp',
    side: 'right',
    pitch: 0.80,
    rate: 0.92,
    female: false,
  },
  NADIA: {
    id: 'NADIA',
    name: 'NADIA HADDAD',
    role: 'INVESTIGATIVE JOURNALIST • ALI’S SISTER',
    color: '#fca5a5',
    accent: '#7c2d12',
    portrait: 'assets/noir/portrait_nadia.webp',
    side: 'right',
    pitch: 1.18,
    rate: 1.04,
    female: true,
  },
  FADI: {
    id: 'FADI',
    name: 'UNCLE FADI',
    role: 'OWNER OF CAFÉ AL-MANARA',
    color: '#fdba74',
    accent: '#5c3317',
    portrait: 'assets/noir/portrait_fadi.webp',
    side: 'right',
    pitch: 0.82,
    rate: 0.90,
    female: false,
  },
  TARIQ: {
    id: 'TARIQ',
    name: 'CAPT. TARIQ MANSOUR',
    role: 'PORT SECURITY • BEIRUT PIER 4',
    color: '#93c5fd',
    accent: '#1e3a5f',
    portrait: 'assets/noir/portrait_tariq.webp',
    side: 'right',
    pitch: 0.76,
    rate: 0.96,
    female: false,
  },
  KARIM: {
    id: 'KARIM',
    name: 'KARIM “THE TAILOR” NASSAR',
    role: 'GEMMAYZEH BESPOKE TAILOR & FIXER',
    color: '#d8b4fe',
    accent: '#4c1d95',
    portrait: 'assets/noir/portrait_karim.webp',
    side: 'right',
    pitch: 0.90,
    rate: 0.98,
    female: false,
  },
};

export const CLUES = [
  { id: 1, title: 'Café Al-Manara Lease Stamp', desc: 'Eliya Goldratt personally cleared Uncle Fadi’s heritage lease — signed under “Cedar Heritage Trust.”' },
  { id: 2, title: 'Pier 4 Manifest 44-B', desc: 'A sealed container cleared Beirut Port using customs code 98-KH — retired the night Tony’s father died in 1998.' },
  { id: 3, title: 'Brass Harbor Ledger Seal', desc: 'Tariq’s private dock log shows Container 44-B moved to an unregistered Gemmayzeh shell address.' },
  { id: 4, title: 'Karim’s Silk Lining Receipt', desc: 'The Cedar Foundation’s offshore wire routes directly through Eliya Goldratt’s Geneva holding desk.' },
  { id: 5, title: 'Jounieh Terrace Admission', desc: 'Goldratt knew Tony’s father in 1998 — and quietly threatened Ali if the two of them keep digging.' },
  { id: 6, title: 'Uncle Fadi’s 1998 Cassette', desc: 'A reel-to-reel recording from Pier 4: Goldratt ordering the 1998 customs purge that killed Michel Khoury.' },
  { id: 7, title: 'Live Broadcast Master Key', desc: 'Nadia’s encrypted uplink ready to air the 1998 tape across every screen in Beirut from the Sea Citadel.' },
];

export const CHAPTERS = [
  {
    id: 0,
    num: 'CHAPTER I',
    title: 'Coffee on the Corniche',
    district: 'RAOUCHE • CAFÉ AL-MANARA',
    objective: 'Walk over to Uncle Fadi & Eliya Goldratt on Café Al-Manara’s veranda',
    objectiveStep1: 'Talk to Nadia Haddad by the veranda railing about Pier 4',
    sceneBg: 'assets/noir/scene_cafe.webp',
  },
  {
    id: 1,
    num: 'CHAPTER II',
    title: 'Pier 4 After Dark',
    district: 'BEIRUT PORT • PIER 4',
    objective: 'Hop in your black G-Class [F] and drive north along the Corniche to Port Pier 4',
    objectiveStep1: 'Confront Capt. Tariq Mansour beside Container 44-B',
    sceneBg: 'assets/noir/scene_pier4.webp',
  },
  {
    id: 2,
    num: 'CHAPTER III',
    title: 'The Tailor’s Backroom',
    district: 'GEMMAYZEH ARTISAN ALLEY',
    objective: 'Drive to Gemmayzeh Alley and speak with Karim “The Tailor” Nassar',
    objectiveStep1: 'Review Karim’s ledger findings with Nadia',
    sceneBg: 'assets/noir/scene_cafe.webp',
  },
  {
    id: 3,
    num: 'CHAPTER IV',
    title: 'High Stakes in Jounieh',
    district: 'JOUNIEH CLIFFSIDE TERRACE',
    objective: 'Drive north to Eliya Goldratt’s cliffside villa in Jounieh',
    objectiveStep1: 'Face Eliya Goldratt on the candlelit terrace',
    sceneBg: 'assets/noir/scene_jounieh.webp',
  },
  {
    id: 4,
    num: 'CHAPTER V',
    title: 'The 1998 Cassette',
    district: 'BEIRUT • CAFÉ AL-MANARA',
    objective: 'Race back to Café Al-Manara — shake off any Darak patrols and talk to Uncle Fadi!',
    objectiveStep1: 'Listen to Uncle Fadi’s 1998 tape with Ali & Nadia',
    sceneBg: 'assets/noir/scene_cafe.webp',
  },
  {
    id: 5,
    num: 'CHAPTER VI',
    title: 'The Grand Masquerade',
    district: 'ANCIENT SEA CITADEL',
    objective: 'Drive south across the stone causeway to the moonlit Sea Citadel for the final showdown',
    objectiveStep1: 'Unmask Eliya Goldratt in front of all Beirut',
    sceneBg: 'assets/noir/scene_citadel.webp',
  },
];

// Interactive Multi-Turn Story Dialogues with Real Choices!
// Each scene has: backdrop, leftDefault, rightDefault, nodes: { id: { sp, text, next, choices, effects } }
export const DIALOGUES = {
  intro_opening: {
    chapterTag: 'PROLOGUE • RAOUCHE AT GOLDEN HOUR',
    backdrop: 'assets/noir/scene_cafe.webp',
    left: 'TONY',
    right: 'ALI',
    start: 'n1',
    nodes: {
      n1: {
        sp: 'ALI',
        text: 'Wallah Tony, look at Raouche when the sun hits the rocks like that. Tell me again why we don’t sell the G-Class, buy a fishing boat, and retire at twenty-eight.',
        next: 'n2',
      },
      n2: {
        sp: 'TONY',
        text: 'Because every time we try to take one quiet afternoon, Ali, you double-park our G-Class in front of a Darak patrol and start negotiating coffee prices with the officer.',
        next: 'n3',
      },
      n3: {
        sp: 'ALI',
        text: 'He liked my charm! Besides, you and me — Tony Khoury and Ali Haddad — Beirut would get bored without us. Come on, Uncle Fadi’s waving from the veranda… and some guy in a five-thousand-dollar cream suit is buying him coffee.',
        choices: [
          {
            label: '“Stick close, bro. Whenever a cream suit visits Raouche, somebody wants something.”',
            effects: { bond: +5, heat: +2 },
            next: 'n4a',
          },
          {
            label: '“If he’s paying Fadi’s tab, let’s grab free cardamom coffee before Nadia yells at us.”',
            effects: { bond: +3 },
            next: 'n4b',
          },
        ],
      },
      n4a: {
        sp: 'ALI',
        text: 'Always got your six, habibi. Walk up to the veranda — let’s see who this gentleman is.',
        end: { pause: false },
      },
      n4b: {
        sp: 'ALI',
        text: 'Now you’re talking my language. Let’s walk over to Fadi’s table before it gets cold.',
        end: { pause: false },
      },
    },
  },

  ch1_goldratt_cafe: {
    chapterTag: 'CHAPTER I • CAFÉ AL-MANARA VERANDA',
    backdrop: 'assets/noir/scene_cafe.webp',
    left: 'TONY',
    right: 'GOLDRATT',
    start: 'g1',
    nodes: {
      g1: {
        sp: 'FADI',
        text: 'Ahlan, my boys! Tony, Ali — come meet Mr. Eliya Goldratt. The man just saved Café Al-Manara from the developers without asking for a single lira.',
        next: 'g2',
      },
      g2: {
        sp: 'GOLDRATT',
        text: 'Please, Fadi, Beirut’s soul is worth more than another glass tower. And ah — Tony Khoury and Ali Haddad. Still inseparable, I see. Put their coffees and Nadia’s on my tab.',
        next: 'g3',
      },
      g3: {
        sp: 'ALI',
        text: 'Wait a second — we’ve never met, Mr. Goldratt, and you know both our names and my sister’s coffee order?',
        next: 'g4',
      },
      g4: {
        sp: 'GOLDRATT',
        text: 'In a city this small, Ali, everyone knows the two boys who can cross from Hamra to Jounieh in eleven minutes flat. Your father, Tony… Michel Khoury was a man of rare integrity at the port. Beirut misses men like him.',
        choices: [
          {
            label: '“You knew my father on Pier 4 in ’98, Mr. Goldratt? Funny — he never mentioned you.”',
            effects: { heat: +10, bond: +4, clue: 1 },
            next: 'g5a',
          },
          {
            label: '“Appreciate the coffee and what you did for Uncle Fadi. Enjoy the sunset, sir.”',
            effects: { heat: -2, bond: +2, clue: 1 },
            next: 'g5b',
          },
        ],
      },
      g5a: {
        sp: 'GOLDRATT',
        text: '(Warm smile, eyes cool for half a heartbeat) We were ships passing in the dark, Tony. Keep your partner out of trouble — Beirut rewards patience. Good evening, gentlemen.',
        next: 'g6',
      },
      g5b: {
        sp: 'GOLDRATT',
        text: 'Graceful as ever. Look after each other, boys. I suspect our paths will cross again very soon.',
        next: 'g6',
      },
      g6: {
        sp: 'ALI',
        text: 'Okay… charming guy, terrifying eyes. Did you see how fast he changed the subject when you mentioned ’98? Look — Nadia’s signaling us by the railing. Let’s talk to her.',
        end: { advance: 1, pause: false }, // chapter 0, step 1
      },
    },
  },

  ch1_nadia_manifest: {
    chapterTag: 'CHAPTER I • THE MISSING MANIFEST',
    backdrop: 'assets/noir/scene_cafe.webp',
    left: 'TONY',
    right: 'NADIA',
    start: 'm1',
    nodes: {
      m1: {
        sp: 'NADIA',
        text: 'Finally! Did you two seriously just share espresso with Eliya Goldratt while Beirut Port is burning paper behind your backs?',
        next: 'm2',
      },
      m2: {
        sp: 'ALI',
        text: 'Hey, relax sis — he paid for your coffee too. What’s in the folder?',
        next: 'm3',
      },
      m3: {
        sp: 'NADIA',
        text: 'Container 44-B vanished off Pier 4 two hours ago. No inspection, no manifest — cleared using customs override code 98-KH. Tony… that was your father’s supervisor key. Retired the night he died in 1998.',
        next: 'm4',
      },
      m4: {
        sp: 'TONY',
        text: 'Wait. My father’s badge code? Nobody’s touched 98-KH in twenty-eight years.',
        choices: [
          {
            label: '“Grab your jacket, Ali. We’re taking the G-Class straight to Pier 4 tonight.”',
            effects: { bond: +6, trust: +8, clue: 2 },
            next: 'm5a',
          },
          {
            label: '“Nadia, stay safe here with Uncle Fadi. Ali and I will squeeze Capt. Tariq at the dock.”',
            effects: { trust: +5, bond: +4, clue: 2 },
            next: 'm5b',
          },
        ],
      },
      m5a: {
        sp: 'ALI',
        text: 'Say the word, bro. Tony and Ali on the midnight run — hit [F] by our black G-Class on the Corniche and let’s fly north to Pier 4!',
        end: { advance: 10, pause: false }, // chapter 1, step 0
      },
      m5b: {
        sp: 'NADIA',
        text: 'Don’t leave me out of my own story, Tony — I’ll trace the shell paperwork while you two hit Pier 4. Watch Capt. Tariq, he’s nervous.',
        end: { advance: 10, pause: false }, // chapter 1, step 0
      },
    },
  },

  ch2_tariq_pier4: {
    chapterTag: 'CHAPTER II • BEIRUT PORT PIER 4',
    backdrop: 'assets/noir/scene_pier4.webp',
    left: 'TONY',
    right: 'TARIQ',
    start: 't1',
    nodes: {
      t1: {
        sp: 'TARIQ',
        text: 'Turn off the G-Class headlights, Khoury. Pier 4 is restricted after sunset — and you brought Haddad’s loud-mouthed brother with you?',
        next: 't2',
      },
      t2: {
        sp: 'ALI',
        text: 'Easy, Captain. My mouth stays shut when customs officers stop stamping ghost containers with dead men’s badges.',
        next: 't3',
      },
      t3: {
        sp: 'TONY',
        text: 'Container 44-B, Tariq. Code 98-KH. That belonged to my father. Who ordered you to sign it out?',
        next: 't4',
      },
      t4: {
        sp: 'TARIQ',
        text: '(Lowers his voice, glancing at the harbor cameras) You two don’t know what you’re stepping into. The override didn’t come from port authority — it came sealed in brass wax from a private foundation.',
        choices: [
          {
            label: '“Give us the forwarding stamp, Tariq. My dad trusted you in ’98 — don’t fail him twice.”',
            effects: { trust: +8, bond: +5, clue: 3 },
            next: 't5a',
          },
          {
            label: '“Hand over the ledger before Nadia prints your name on tomorrow’s front page.”',
            effects: { heat: +6, clue: 3 },
            next: 't5b',
          },
        ],
      },
      t5a: {
        sp: 'TARIQ',
        text: '…Take this brass seal. The courier dropped his tailored coat lining off at Karim Nassar’s shop in Gemmayzeh Alley. Go — and if anyone asks, you never saw me.',
        next: 't6',
      },
      t5b: {
        sp: 'TARIQ',
        text: 'Keep your voice down! Here — the forwarding stamp leads to Karim “The Tailor” in Gemmayzeh. Now get your SUV off my pier before the patrol shifts!',
        next: 't6',
      },
      t6: {
        sp: 'ALI',
        text: 'Karim the Tailor in Gemmayzeh! Come on Tony, let’s head south to Gemmayzeh Alley before Tariq changes his mind.',
        end: { advance: 20, pause: false }, // chapter 2, step 0
      },
    },
  },

  ch3_karim_tailor: {
    chapterTag: 'CHAPTER III • GEMMAYZEH BACKROOM',
    backdrop: 'assets/noir/scene_cafe.webp',
    left: 'ALI',
    right: 'KARIM',
    start: 'k1',
    nodes: {
      k1: {
        sp: 'KARIM',
        text: 'Ah, Tony Khoury and Ali Haddad — the only two men in Beirut who walk into a bespoke tailor shop smelling like diesel and sea salt. Nadia already showed me your brass seal.',
        next: 'k2',
      },
      k2: {
        sp: 'TONY',
        text: 'Then skip the measurements, Karim. Whose monogram is stitched inside that Pier 4 shipment?',
        next: 'k3',
      },
      k3: {
        sp: 'KARIM',
        text: 'Careful, boys. I hem suits for ministers and ghosts alike. That brass crest belongs to the Cedar Heritage Trust — a philanthropy front wired straight out of Geneva by… Mr. Eliya Goldratt.',
        next: 'k4',
      },
      k4: {
        sp: 'NADIA',
        text: 'Goldratt?! The charming financier buying Uncle Fadi’s café lease an hour ago?!',
        next: 'k5',
      },
      k5: {
        sp: 'ALI',
        text: 'Wallah I TOLD you that cream linen suit smelled crooked! Tony, he’s hosting a private terrace gala up in Jounieh right now.',
        choices: [
          {
            label: '“We crash his Jounieh terrace face-to-face. Let’s see him smile when we drop Container 44-B.”',
            effects: { bond: +6, heat: +8, clue: 4 },
            next: 'k6a',
          },
          {
            label: '“We play polite, Ali. Walk into Jounieh like invited guests and make him slip up.”',
            effects: { trust: +6, bond: +4, clue: 4 },
            next: 'k6b',
          },
        ],
      },
      k6a: {
        sp: 'KARIM',
        text: 'Bold boys. Here’s the silk invitation receipt to get past his cliffside gate. Watch your backs up in Jounieh — Goldratt never loses his temper, which makes him twice as dangerous.',
        end: { advance: 30, pause: false }, // chapter 3, step 0
      },
      k6b: {
        sp: 'KARIM',
        text: 'Smart. Take this invitation card — smooth talk opens doors faster than tires. Drive north along the coast to his Jounieh villa.',
        end: { advance: 30, pause: false }, // chapter 3, step 0
      },
    },
  },

  ch4_goldratt_jounieh: {
    chapterTag: 'CHAPTER IV • JOUNIEH CLIFFSIDE TERRACE',
    backdrop: 'assets/noir/scene_jounieh.webp',
    left: 'TONY',
    right: 'GOLDRATT',
    start: 'j1',
    nodes: {
      j1: {
        sp: 'GOLDRATT',
        text: 'Look at that bay, Tony. All of Jounieh glowing like a necklace. I had a feeling you and Ali couldn’t resist my little invitation.',
        next: 'j2',
      },
      j2: {
        sp: 'ALI',
        text: 'Nice view, Mr. Goldratt. Almost makes you forget Container 44-B and a dead man’s customs key from 1998.',
        next: 'j3',
      },
      j3: {
        sp: 'GOLDRATT',
        text: '(Sets his glass down with surgical calm) Ah. So Captain Tariq talks when pressed, and Karim sews loose threads. Listen to me very carefully, Tony. Your father was an idealist in a port that eats idealists alive. I tried to save him in ’98. He refused.',
        next: 'j4',
      },
      j4: {
        sp: 'GOLDRATT',
        text: 'You, on the other hand, have something your father never protected: a loyal brother standing right beside you. Ask yourself how much Ali’s safety is worth before you chase ghosts.',
        choices: [
          {
            label: '“Touch one hair on Ali’s head and I’ll burn your whole Geneva foundation to ash.”',
            effects: { bond: +12, heat: +18, clue: 5 },
            next: 'j5a',
          },
          {
            label: '“You’re rattling, Eliya. That means whatever is in 1998 can actually bring you down.”',
            effects: { bond: +8, heat: +14, trust: +6, clue: 5 },
            next: 'j5b',
          },
        ],
      },
      j5a: {
        sp: 'ALI',
        text: 'Heard him, Goldratt? Tony and Ali don’t fold. Wait — my phone’s blowing up — it’s Nadia! Uncle Fadi has a reel-to-reel tape from 1998 at Café Al-Manara, and Goldratt’s Darak contacts are rolling down the Corniche!',
        next: 'j6',
      },
      j5b: {
        sp: 'ALI',
        text: 'Boom! Look at his jaw tighten! Tony, Nadia just texted — Uncle Fadi kept a 1998 cassette hidden behind the espresso bar, and Darak patrols are moving in!',
        next: 'j6',
      },
      j6: {
        sp: 'GOLDRATT',
        text: 'Goodnight, gentlemen. Try not to scratch the G-Class on your way back to Raouche.',
        end: { advance: 40, wanted: 2, pause: false }, // chapter 4, step 0 + Darak chase!
      },
    },
  },

  ch5_fadi_cassette: {
    chapterTag: 'CHAPTER V • THE 1998 CASSETTE',
    backdrop: 'assets/noir/scene_cafe.webp',
    left: 'TONY',
    right: 'FADI',
    start: 'f1',
    nodes: {
      f1: {
        sp: 'FADI',
        text: 'Thank God you both made it! Close the shutters, Ali. Tony… I swore to your father in 1998 I would never play this tape unless the devil came back to Beirut.',
        next: 'f2',
      },
      f2: {
        sp: 'NADIA',
        text: '(Presses PLAY — magnetic tape hiss fills the café) Listen… that’s Eliya Goldratt’s voice on Pier 4, November 1998: “Clear the ledger under Michel Khoury’s badge, sink the manifest, and make sure he never leaves the dock.”',
        next: 'f3',
      },
      f3: {
        sp: 'TONY',
        text: '…He didn’t try to save my father. He bought the pier over his grave, then smiled in our faces and paid for our coffee.',
        next: 'f4',
      },
      f4: {
        sp: 'ALI',
        text: '(Hand steady on Tony’s shoulder) Look at me, bro. Breathe. We’ve got the tape, Nadia’s got a live broadcast uplink, and Tariq just tipped us off — Goldratt’s waiting at the ancient Sea Citadel to board his private launch.',
        choices: [
          {
            label: '“We’re ending this tonight, Ali. Just you, me, and the truth at the Sea Citadel.”',
            effects: { bond: +10, trust: +10, clue: 6 },
            next: 'f5',
          },
          {
            label: '“Nadia, rig the live stream for every TV in Beirut. Let’s take off Goldratt’s mask.”',
            effects: { trust: +12, bond: +8, clue: 6 },
            next: 'f5',
          },
        ],
      },
      f5: {
        sp: 'NADIA',
        text: 'Uplink armed. Drive south down the Corniche and cross the stone causeway into the Sea Citadel. We finish The Grand Masquerade tonight!',
        end: { advance: 50, wanted: 0, pause: false }, // chapter 5, step 0
      },
    },
  },

  ch6_citadel_finale: {
    chapterTag: 'CHAPTER VI • THE GRAND MASQUERADE',
    backdrop: 'assets/noir/scene_citadel.webp',
    left: 'TONY',
    right: 'GOLDRATT',
    start: 'c1',
    nodes: {
      c1: {
        sp: 'GOLDRATT',
        text: 'Moonlight on Crusader stone, the Mediterranean behind us, and the inseparable Tony Khoury & Ali Haddad standing at the gate. Tell me — did old Fadi really keep that dusty cassette all these years?',
        next: 'c2',
      },
      c2: {
        sp: 'TONY',
        text: 'Every word of it, Eliya. Your voice ordering my father’s badge forged on Pier 4. Every shell wire through Geneva. And Nadia’s finger is one second away from broadcasting it to every screen in Lebanon.',
        next: 'c3',
      },
      c3: {
        sp: 'GOLDRATT',
        text: 'Beirut runs on masks, Tony. Tear mine off and half the ministries fall with me — chaos by sunrise. Or hand me that tape right now, and you, Ali, and Uncle Fadi never worry about money for three lifetimes.',
        next: 'c4',
      },
      c4: {
        sp: 'ALI',
        text: 'Your call, bro. Whatever you say — I’m standing right beside you.',
        choices: [
          {
            label: '“AIR THE TAPE, NADIA! Let all of Beirut hear Eliya Goldratt without his mask!”',
            effects: { bond: +10, trust: +15, clue: 7 },
            next: 'c5_expose',
          },
          {
            label: '“Keep your dirty money, Eliya. Capt. Tariq already sealed the jetty — it’s over.”',
            effects: { bond: +12, trust: +10, clue: 7 },
            next: 'c5_arrest',
          },
        ],
      },
      c5_expose: {
        sp: 'NADIA',
        text: 'BROADCASTING LIVE! Phones are lighting up from Raouche to Jounieh — Eliya Goldratt’s empire just shattered in thirty seconds flat!',
        next: 'c6',
      },
      c5_arrest: {
        sp: 'TARIQ',
        text: '(Stepping out from the archway with harbor spotlights) Hands clear, Mr. Goldratt. Michel Khoury’s debt is finally paid in full.',
        next: 'c6',
      },
      c6: {
        sp: 'GOLDRATT',
        text: '(A slow, stunned exhalation as blue harbor lights sweep the sandstone) …Well played, Tony Khoury. Your father would be proud of the brother you chose.',
        next: 'c7',
      },
      c7: {
        sp: 'ALI',
        text: 'Yalla Tony! Sun’s almost up — coffee at Café Al-Manara is finally on the house. Free Roam unlocked across all of Beirut!',
        end: { advance: 60, wanted: 0, pause: false, victory: true },
      },
    },
  },
};

// Live World Banter Bubbles (Tony <-> Ali chemistry while exploring & driving!)
export const SWAP_BANTER = [
  [
    { sp: 'TONY', text: 'You take the lead, Ali — don’t scratch the G-Class!' },
    { sp: 'ALI', text: 'Relax habibi, I drive smoother than you with one hand on a manousheh.' },
  ],
  [
    { sp: 'ALI', text: 'Your turn at the wheel, Tony — show Beirut how it’s done.' },
    { sp: 'TONY', text: 'Hold onto your espresso, bro. We’re moving.' },
  ],
  [
    { sp: 'TONY', text: 'Swap with me, Ali — keep an eye on the mirrors.' },
    { sp: 'ALI', text: 'Always got your six, Tony. Tony & Ali, never solo.' },
  ],
];

export const CRASH_BANTER = [
  [
    { sp: 'ALI', text: 'WALLAH TONY! That limestone wall didn’t jump in front of us!' },
    { sp: 'TONY', text: 'It’s Beirut parking, bro — just a love tap!' },
  ],
  [
    { sp: 'TONY', text: 'Hold on! Tight corner!' },
    { sp: 'ALI', text: 'My coffee just hit the windshield, habibi!' },
  ],
];

export const AMBIENT_BANTER = [
  [
    { sp: 'ALI', text: 'Tell me Eliya Goldratt doesn’t look like a guy who owns three passports.' },
    { sp: 'TONY', text: 'One for Beirut, one for Geneva, and one nobody’s supposed to see.' },
  ],
  [
    { sp: 'TONY', text: 'Corniche breeze hits different at golden hour.' },
    { sp: 'ALI', text: 'Still the best city on earth, even when half of it’s chasing us.' },
  ],
  [
    { sp: 'ALI', text: 'After this case, Fadi owes us ten plates of knefeh.' },
    { sp: 'TONY', text: 'Deal — right after we clear my dad’s name.' },
  ],
];
