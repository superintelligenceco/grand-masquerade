# THE GRAND MASQUERADE — MISSIONS SCRIPT & BLOOD WASM SPEC

> **Design Standard:** Every stage uses exact world `(x, z)` coordinates, explicit Time-of-Day (`0=Golden`, `1=Noon`, `2=Dawn`, `3=Night`), a trigger radius in meters, an engine `ObjKind` (`DRIVE_TO`, `TALK`, `INVESTIGATE`, `TAIL`, `INTERCEPT`, `COMBAT_CLEAR`, `ESCAPE`), an objective banner (`<= 48` chars), and crisp in-world/radio subtitle lines (`<= 140` chars each).

---

## Quick Master Index (10 Story Missions + 4 Side Quests)

| ID | Act | Mission Title | Region | ToD | Stages | Clue Unlocked | Key Unlock / Reward |
| :-: | :-: | :--- | :---: | :---: | :-: | :--- | :--- |
| **M01** | I | Cardamom & Salt | 0 (Beirut) | `0` Golden | 4 | **Clue 1 (`0x01`)** Torn Manifest (`E.G.`) | Beirut Safehouse Sedan, +100 Respect |
| **M02** | I | Ghost Ledger | 0 (Beirut) | `1` Noon | 4 | **Clue 2 (`0x02`)** Cracked Cedar Seal | 9mm Service Pistol, +150 Respect |
| **M03** | I | Checkpoint 98 | 0→1 (Beirut→Jounieh) | `3` Night | 4 | **Clue 3 (`0x04`)** Darak File #98-04 | Jounieh Highway Access, +200 Respect |
| **M04** | II | The Tailor of Jounieh | 1 (Jounieh) | `3` Night | 4 | **Clue 4 (`0x08`)** Gold Gala Invite | Compact SMG, +220 Respect |
| **M05** | II | Switchback Frequency | 1 (Jounieh) | `2` Dawn | 4 | **Clue 5 (`0x10`)** VHF Relay Log | Bekaa Mountain Pass Access, +250 Respect |
| **M06** | II | Pillars of Jupiter | 2 (Baalbek) | `0` Golden | 4 | **Clue 6 (`0x20`)** Baalbek Registry | Tactical Carbine, +280 Respect |
| **M07** | II | Red Dust Runway | 2 (Baalbek) | `1` Noon | 3 | *Story Escalation (Betrayal Crack)* | Heavy Armor Plate, +300 Respect |
| **M08** | III | Tape Ninety-Eight | 3 (Sidon) | `0` Golden | 4 | **Clue 7 (`0x40`)** 1998 Voice Reel *(REVEAL!)* | Sidon Causeway Recon, +320 Respect |
| **M09** | III | Causeway of Ghosts | 3 (Sidon) | `3` Night | 4 | *Masquerade Keycard & Vault Code* | Citadel Vault Access, +360 Respect |
| **M10** | III | The Grand Masquerade | 3 (Sidon) | `3` Night | 5 | *Sovereign Archive Broadcast (Finale)* | Sovereign Free Roam + Ivory GT, +600 Respect |

---

# ACT I — THE MISSING MANIFEST (BEIRUT)
> *Mood: Warm Mediterranean noir. Zero early spoilers. Eliya Goldratt appears briefly in M01 as an unassuming café patron paying for Uncle Fadi's coffee.*

---

## MISSION 01 — "Cardamom & Salt"
- **Region:** `0` (Beirut Corniche, Raouche & Zaitunay Bay) | **Time of Day:** `0` (Golden Hour)
- **Combat:** Zero gunfire — pure atmosphere, driving feel, cast introduction, and hook.
- **Clue Unlocked:** **Clue 1 (`0x01`) — Torn Carbon Manifest (`E.G. — Pier 4`)**
- **Rewards:** `$500` · `+100 Respect` · Beirut Touring Sedan unlocked

### Stage 1.1 — Morning Qahwa at the Corniche
- **Type:** `TALK` | **Waypoint:** `(8.0, 22.0)` *(Café Al-Manara)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Meet Uncle Fadi & Nadia at Cafe Al-Manara`
- **Live Subtitles (`<= 140` chars):**
  - `[FADI]` "Sit down, Sami. Two minutes with Nadia and you already look like you swallowed a customs audit."
  - `[NADIA]` "Container 44-B vanished off Pier 4 without a broken padlock. Someone used a clearance stamp from 1998."
  - `[ELIYA]` *(passing the table in cream linen)* "Fadi, put their coffee on my tab. Your lease renewal cleared this morning."
  - `[FADI]` "God bless you, Mr. Goldratt. Sami, say hello—without his heritage foundation, this café would be a parking lot."
  - `[ELIYA]` "Sami Khoury. Fadi says you still read manifests better than machines. Enjoy the afternoon, both of you."
  - `[SAMI]` "Polite guy. Now show me the manifest, Nadia—let's drive out past Raouche before the traffic locks."

### Stage 1.2 — Golden Hour Corniche Cruise
- **Type:** `DRIVE_TO` | **Waypoint:** `(-58.0, 12.0)` *(Raouche Pigeon Rocks Overlook)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Drive Nadia to Raouche Overlook`
- **Live Subtitles (play while driving):**
  - `[NADIA]` "Easy on the clutch, Sami. My source at the port swore 44-B held antiquities bonds—not ordinary freight."
  - `[SAMI]` "A 1998 override code? The port retired those dies the same winter my father died on Pier 4."
  - `[NADIA]` "Wait—Georges Khoury worked Pier 4? Sami, I didn't know. We can drop this right now."
  - `[SAMI]` "No. Pull up by Pigeon Rocks—I want to see who's still watching the marina from the ridge."

### Stage 1.3 — The View from Pigeon Rocks
- **Type:** `INVESTIGATE` | **Waypoint:** `(-58.0, 12.0)` *(Raouche Pigeon Rocks Overlook)* | **Radius:** `7.0m`
- **Objective (`<= 48`):** `Scan Zaitunay Marina from the overlook`
- **Live Subtitles:**
  - `[SAMI]` "White cabin cruiser on Slip 9—no transponder, tinted bridge. That's where Pier 4's overflow goes."
  - `[NADIA]` "The dockhand left the carbon slip inside Locker 14 on the promenade. Grab it before shift change."

### Stage 1.4 — Pier 4 Carbon Slip
- **Type:** `INVESTIGATE` | **Waypoint:** `(-18.0, 45.0)` *(Zaitunay Marina Promenade)* | **Radius:** `6.5m`
- **Objective (`<= 48`):** `Search Locker 14 at Zaitunay Marina`
- **Live Subtitles:**
  - `[SAMI]` "Got it. Salt-stained customs carbon for Container 44-B. Only signature on the waiver is two initials: E.G."
  - `[NADIA]` "E.G.? Could be Eastern Gate Shipping—they broker half the private cargo out of Beirut."
  - `[NADIA]` *(tense)* "Sami… two unmarked black sedans just killed their headlights at the marina entrance. Drive. Now."
- **Clue Pop-up:** `CLUE 1/7: TORN CARBON MANIFEST (E.G.)`
- **Cliffhanger Hook → M02:** *A courier van just pulled out from Slip 9 carrying a sealed wooden crate toward Downtown.*

---

## MISSION 02 — "Ghost Ledger"
- **Region:** `0` (Beirut) | **Time of Day:** `1` (Noon)
- **Combat:** Surgical 4-man townhouse courtyard ambush (introduces cover & gunplay cleanly).
- **Clue Unlocked:** **Clue 2 (`0x02`) — Cracked Cedar Wax Seal**
- **Rewards:** `$850` · `+150 Respect` · 9mm Service Pistol unlocked

### Stage 2.1 — Quiet Shadow
- **Type:** `TAIL` | **Waypoint:** `(28.0, 60.0)` *(Starts at `-18, 45`, tails van to Downtown Martyrs Square)* | **Radius:** `16.0m` *(keep distance `15m..65m`)*
- **Objective (`<= 48`):** `Tail the marina van to Martyrs Square`
- **Live Subtitles (play while tailing):**
  - `[NADIA]` *(on phone)* "Stay two car lengths back, Sami. If he spots a tail, he'll dump the ledger in the storm drain."
  - `[SAMI]` "He's turning off the promenade toward Martyrs Square. Arched limestone townhouses—old notary district."
  - `[NADIA]` "That building was condemned after the harbor blast. Nobody signs real papers in there."

### Stage 2.2 — The Condemned Notary
- **Type:** `INVESTIGATE` | **Waypoint:** `(28.0, 60.0)` *(Downtown Martyrs Square Townhouses)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Inspect the notary desk in the townhouse`
- **Live Subtitles:**
  - `[SAMI]` "Fresh sealing wax—still warm. And a brass customs die stamped with the state cedar emblem."
  - `[SAMI]` "Wait… the left cedar branch has a hairline crack. This isn't a forgery. Someone owns an original die."
  - `[RADIO — ENFORCER]` *(outside courtyard)* "Front door's cracked. Check the ground floor—nobody leaves with the stamp."
- **Clue Pop-up:** `CLUE 2/7: CRACKED CEDAR WAX SEAL`

### Stage 2.3 — Courtyard Ambush
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(28.0, 60.0)` *(Martyrs Square Arched Courtyard)* | **Radius:** `28.0m` *(4 syndicate enforcers)*
- **Objective (`<= 48`):** `Clear the 4 gunmen in the courtyard`
- **Live Subtitles:**
  - `[SAMI]` "Four armed men over a brass stamp? Nadia, stay off the street—they're shooting to bury this!"
  - `[NADIA]` *(on phone)* "Take the stone arches for cover, Sami! I'm pulling your car into the side alley!"

### Stage 2.4 — Return to Shelter
- **Type:** `DRIVE_TO` | **Waypoint:** `(8.0, 22.0)` *(Café Al-Manara)* | **Radius:** `10.0m`
- **Objective (`<= 48`):** `Bring the brass seal to Uncle Fadi`
- **Live Subtitles:**
  - `[FADI]` *(staring at the cracked seal, hands trembling)* "Where did you find this, habibi? Tell me you didn't touch the vault."
  - `[SAMI]` "Downtown notary. Why are you pale, Uncle Fadi? It's just a broken customs stamp."
  - `[FADI]` "Your father chipped that branch fighting two men on Pier 4 in '98. Lock the shutters. Call Tariq at the checkpoint."
- **Cliffhanger Hook → M03:** *Captain Tariq Mansour texts from the northern Darak Checkpoint: "Come alone after dark. Bring the stamp."*

---

## MISSION 03 — "Checkpoint 98"
- **Region:** `0 → 1` (Beirut North Gate to Jounieh Bay) | **Time of Day:** `3` (Night)
- **Combat:** 6-man nighttime hit squad attacking the Darak checkpoint + coastal getaway.
- **Clue Unlocked:** **Clue 3 (`0x04`) — Darak Redacted Incident File #98-04**
- **Rewards:** `$1,200` · `+200 Respect` · Jounieh Coastal Highway unlocked

### Stage 3.1 — Night Run North
- **Type:** `DRIVE_TO` | **Waypoint:** `(10.0, 105.0)` *(Darak Checkpoint)* | **Radius:** `12.0m`
- **Objective (`<= 48`):** `Meet Captain Tariq at Darak Checkpoint`
- **Live Subtitles (driving):**
  - `[SAMI]` "Sodium streetlights, empty highway. Tariq never asks for midnight favors unless someone above him is dirty."
  - `[TARIQ]` *(on radio)* "Kill your high beams before the cones, Khoury. My deputy thinks you're a towed-car dispute."

### Stage 3.2 — The 1998 File
- **Type:** `TALK` | **Waypoint:** `(10.0, 105.0)` *(Darak Checkpoint Booth)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Speak with Captain Tariq Mansour`
- **Live Subtitles:**
  - `[TARIQ]` "That cracked cedar die matches Exhibit 4 from File 98-04—your father's 'crane accident.' Every signature was redacted."
  - `[SAMI]` "Who had the rank to bury a chief customs inspector's murder inside Military Intelligence?"
  - `[TARIQ]` "Not a general—a civilian patron with sovereign clearance. Take the copy. If anyone asks, you stole it off my hood."
  - `[TARIQ]` *(cocking pistol)* "Headlights! Two SUVs jumping the median—no plates! Down, Sami!"
- **Clue Pop-up:** `CLUE 3/7: DARAK INCIDENT FILE #98-04`

### Stage 3.3 — Hold the Barrier
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(10.0, 105.0)` *(Darak Checkpoint)* | **Radius:** `32.0m` *(6 hitmen in two sedans)*
- **Objective (`<= 48`):** `Defend Tariq and eliminate the hit squad`
- **Live Subtitles:**
  - `[TARIQ]` "Use the concrete jersey barriers! They're trying to burn the booth with us inside!"
  - `[SAMI]` "Last one's down! Tariq, you're bleeding—get into the guardhouse, I'll draw their backup north!"

### Stage 3.4 — Break North to Jounieh
- **Type:** `ESCAPE` | **Waypoint:** `(-15.0, 185.0)` *(Coastal Bay Overlook, Jounieh)* | **Radius:** `16.0m`
- **Objective (`<= 48`):** `Escape north to Jounieh Bay Overlook`
- **Live Subtitles (during getaway & aftermath):**
  - `[TARIQ]` *(on radio)* "Stay off Beirut streets tonight! The whole northern sector just got a fake APB on your plates!"
  - `[BENEFACTOR]` *(suddenly cutting cleanly onto Sami's car VHF radio — calm, velvet, refined)* "Sami Khoury. Breathe. Your road ahead is clear."
  - `[SAMI]` "Who the hell is on my dash frequency? How did you bypass Darak encryption?"
  - `[BENEFACTOR]` "Call me a friend of order. Those men at the barrier belong to greedy brokers who stole Container 44-B."
  - `[BENEFACTOR]` "Find Karim 'The Tailor' on the Jounieh strip. Tell him the velvet hand sent you. I'll keep the sirens off your back."
- **Cliffhanger Hook → M04:** *The police sirens miraculously fade behind Sami as Jounieh's neon bay glows ahead. Who is "The Benefactor"?*

---

# ACT II — THE VELVET HAND (JOUNIEH & BAALBEK)
> *Mood: High-glamour espionage turning into creeping paranoia. The Benefactor seems genuinely helpful—until Baalbek exposes the puppet strings.*

---

## MISSION 04 — "The Tailor of Jounieh"
- **Region:** `1` (Jounieh Coastal Highway & Casino du Liban Strip) | **Time of Day:** `3` (Night)
- **Combat:** Minimal/precision — undercover meeting, backroom heist, high-speed coastal intercept.
- **Clue Unlocked:** **Clue 4 (`0x08`) — Gold Filigree Gala Invitation ("The Masquerade")**
- **Rewards:** `$1,500` · `+220 Respect` · Compact SMG unlocked

### Stage 4.1 — Neon Humidity
- **Type:** `DRIVE_TO` | **Waypoint:** `(24.0, 220.0)` *(Neon Casino Strip)* | **Radius:** `12.0m`
- **Objective (`<= 48`):** `Drive to Karim's atelier on Casino Strip`
- **Live Subtitles:**
  - `[BENEFACTOR]` *(radio)* "Park by the valet awning, Sami. Karim Nassar launders invitations for everyone who matters on this coast."
  - `[SAMI]` "Why help me, Benefactor? Nobody in Lebanon gives away clean intel for free."
  - `[BENEFACTOR]` "Because amateurs stole something meant for adults. And unlike them, you don't sell out."

### Stage 4.2 — Measurements in the Backroom
- **Type:** `TALK` | **Waypoint:** `(24.0, 220.0)` *(Neon Casino Strip Alley)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Confront Karim "The Tailor" Nassar`
- **Live Subtitles:**
  - `[KARIM]` "You're either very brave or terribly dressed, Sami Khoury. If the Benefactor sent you, keep your voice down."
  - `[SAMI]` "Container 44-B. Eastern Gate Shipping. Who's moving the bonds off the coast, Karim?"
  - `[KARIM]` "Look in my cedar cabinet—gold envelope, third drawer. Take it and pray their accountant didn't just spot you."

### Stage 4.3 — The Gold Filigree Crest
- **Type:** `INVESTIGATE` | **Waypoint:** `(24.0, 220.0)` *(Atelier Backroom)* | **Radius:** `5.5m`
- **Objective (`<= 48`):** `Recover the gold envelope from the cabinet`
- **Live Subtitles:**
  - `[SAMI]` "Heavy ivory cardstock. 'The Grand Masquerade — Sidon Sea Citadel.' Same cracked cedar crest pressed in gold foil."
  - `[KARIM]` "That's the syndicate's annual debt gala! Damn—their accountant just bolted out the valet lot in a black coupe!"
- **Clue Pop-up:** `CLUE 4/7: GOLD FILIGREE GALA INVITE`

### Stage 4.4 — Coastal Strip Intercept
- **Type:** `INTERCEPT` | **Waypoint:** `(-15.0, 185.0)` *(Chases accountant coupe south along Jounieh highway toward Bay Overlook)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Intercept the fleeing syndicate accountant`
- **Live Subtitles:**
  - `[KARIM]` *(on radio)* "Box him in before the Bay Overlook! He has the transfer code for the mountain villa!"
  - `[ACCOUNTANT]` *(cornered, shaken)* "Wait—don't shoot! The Benefactor promised us immunity if we moved 44-B! Why did he send YOU?!"
  - `[SAMI]` *(pausing cold)* "…What did you just say about the Benefactor?"
- **Cliffhanger Hook → M05:** *Before the accountant can explain, the car radio crackles back to life—the Benefactor already knows the villa location.*

---

## MISSION 05 — "Switchback Frequency"
- **Region:** `1` (Jounieh Mountain Switchbacks) | **Time of Day:** `2` (Dawn)
- **Combat:** Tactical 6-guard dawn terrace raid + patrol escape.
- **Clue Unlocked:** **Clue 5 (`0x10`) — Encrypted Radio Frequency Log**
- **Rewards:** `$1,800` · `+250 Respect` · Bekaa Mountain Pass Access unlocked

### Stage 5.1 — Climbing Above the Fog
- **Type:** `TAIL` | **Waypoint:** `(42.0, 265.0)` *(Starts at `24, 220`, tails armored SUV up to Mountain Switchback Villa)* | **Radius:** `16.0m`
- **Objective (`<= 48`):** `Tail the escort SUV to Switchback Villa`
- **Live Subtitles:**
  - `[BENEFACTOR]` *(radio)* "Ignore the accountant's lies, Sami. Panicked thieves blame ghosts. Follow his SUV up the switchbacks."
  - `[SAMI]` "You've got eyes on every hairpin road in Keserwan. Who's paying for your relay towers?"
  - `[BENEFACTOR]` "Public heritage grants have wonderfully tall antennas. Focus on the gate."

### Stage 5.2 — Dawn on the Terrace
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(42.0, 265.0)` *(Mountain Switchback Villa)* | **Radius:** `28.0m` *(6 syndicate guards)*
- **Objective (`<= 48`):** `Clear the 6 guards at the villa terrace`
- **Live Subtitles:**
  - `[SAMI]` "Six guards burning paper in steel drums. No warning—clear the courtyard before the shipping ledgers turn to ash!"
  - `[BENEFACTOR]` *(radio)* "Clean shooting, Sami. Now burn the radio box on the roof too—we don't leave loose ends."

### Stage 5.3 — Reading the Relay Instead of Burning It
- **Type:** `INVESTIGATE` | **Waypoint:** `(42.0, 265.0)` *(Villa Roof Repeater)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Inspect the encrypted VHF repeater box`
- **Live Subtitles:**
  - `[SAMI]` "Burn it? Not a chance. Let's see where your frequency actually bounces, friend."
  - `[SAMI]` "Channel 7-Alpha… licensed to a Beirut cultural trust, not the army. And it just sent a dispatch east to Baalbek."
- **Clue Pop-up:** `CLUE 5/7: ENCRYPTED RADIO FREQUENCY LOG`

### Stage 5.4 — Outrunning the Dawn Sirens
- **Type:** `ESCAPE` | **Waypoint:** `(-15.0, 185.0)` *(Coastal Bay Overlook)* | **Radius:** `16.0m`
- **Objective (`<= 48`):** `Evade patrols back to Jounieh Overlook`
- **Live Subtitles:**
  - `[NADIA]` *(phone ringing)* "Sami! I cross-checked that cultural trust! Their trucks just crossed the mountain pass toward Baalbek!"
  - `[SAMI]` "Then meet me at the Cedar Grove safehouse in the Bekaa. And Nadia—don't tell anyone at your paper where you're going."
- **Cliffhanger Hook → M06:** *Nadia replies nervously: "Sami… that cultural trust is the one paying my newspaper's legal defense."*

---

## MISSION 06 — "Pillars of Jupiter"
- **Region:** `2` (Baalbek Bekaa Valley & Temple of Jupiter Ruins) | **Time of Day:** `0` (Golden Hour)
- **Combat:** Focused 5-man ruin infiltration beneath the Roman Colonnade.
- **Clue Unlocked:** **Clue 6 (`0x20`) — Baalbek Phantom Registry Ledger**
- **Rewards:** `$2,100` · `+280 Respect` · Tactical Carbine unlocked

### Stage 6.1 — Cedar Shadows in the Bekaa
- **Type:** `TALK` | **Waypoint:** `(-35.0, 395.0)` *(Bekaa Cedar Grove Safehouse)* | **Radius:** `7.0m`
- **Objective (`<= 48`):** `Rendezvous with Nadia at Cedar Safehouse`
- **Live Subtitles:**
  - `[NADIA]` "Tell me I'm paranoid, Sami. The heritage foundation funding Beirut's arts is moving stolen port cargo through Baalbek?"
  - `[SAMI]` "I'm done guessing. Their trucks unloaded under the Temple of Jupiter colonnade an hour ago. Stay by the radio."
  - `[NADIA]` "Be careful in those stones. Golden hour makes every shadow look ten feet tall."

### Stage 6.2 — Into the Roman Colonnade
- **Type:** `DRIVE_TO` | **Waypoint:** `(0.0, 365.0)` *(Ancient Roman Colonnade)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Infiltrate the Temple of Jupiter ruins`
- **Live Subtitles:**
  - `[SAMI]` "Two thousand years of Roman sandstone, and they're using the cellar as a bond warehouse."
  - `[BENEFACTOR]` *(radio — slightly cooler now)* "You took a detour east, Sami. I didn't ask you to visit Baalbek."

### Stage 6.3 — Vault Detail Among the Columns
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(0.0, 365.0)` *(Ancient Roman Colonnade)* | **Radius:** `30.0m` *(5 vault guards)*
- **Objective (`<= 48`):** `Neutralize the 5 guards in the colonnade`
- **Live Subtitles:**
  - `[SAMI]` "Your boys opened fire the second they saw my headlights, Benefactor. Funny way of welcoming an ally."
  - `[NADIA]` *(on radio)* "Use the massive stone columns as cover! Five shooters around the wooden crates!"

### Stage 6.4 — The Phantom Registry
- **Type:** `INVESTIGATE` | **Waypoint:** `(0.0, 365.0)` *(Colonnade Stone Cellar)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Inspect the Container 44-B shadow ledger`
- **Live Subtitles:**
  - `[SAMI]` "Eastern Gate Shipping owns zero vessels. Every single account funnels into one parent entity: Goldratt Heritage Trust."
  - `[NADIA]` *(gasping over radio)* "Goldratt?! The philanthropist from Uncle Fadi's café?! Wait—Sami, the radio line is still open!"
  - `[BENEFACTOR]` *(voice dropping ten degrees, glacial poise)* "Leave the ledger in the stones, Sami. I let you live out of fondness for your father."
  - `[BENEFACTOR]` "Don't make me close both Khoury files."
- **Clue Pop-up:** `CLUE 6/7: BAALBEK PHANTOM REGISTRY`
- **Cliffhanger Hook → M07:** *Engines roar on the eastern ridge—the clean-up crew is lifting Container 44-B's bonds off the Smuggler Airstrip right now!*

---

## MISSION 07 — "Red Dust Runway"
- **Region:** `2` (Baalbek Bekaa Valley) | **Time of Day:** `1` (Noon)
- **Combat:** High-intensity tactical set-piece (8 enforcers + armored convoy) & rescue escape.
- **Clue Unlocked:** *Story Escalation — The Benefactor drops the mask of allyship; Uncle Fadi flees Beirut.*
- **Rewards:** `$2,500` · `+300 Respect` · Heavy Kevlar Armor Plate unlocked

### Stage 7.1 — Race to the Ridge
- **Type:** `INTERCEPT` | **Waypoint:** `(36.0, 420.0)` *(Smuggler Airstrip Ridge)* | **Radius:** `16.0m`
- **Objective (`<= 48`):** `Intercept the bond convoy at Airstrip Ridge`
- **Live Subtitles:**
  - `[NADIA]` *(on radio)* "Sami! My Bekaa contact says two trucks are loading the 44-B crates onto a charter plane on the ridge!"
  - `[SAMI]` "Pinning the throttle! If those bearer bonds fly south, half the cabinet stays on their leash forever!"

### Stage 7.2 — High-Noon Airstrip Showdown
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(36.0, 420.0)` *(Smuggler Airstrip Ridge)* | **Radius:** `35.0m` *(8 syndicate enforcers including 1 armored heavy)*
- **Objective (`<= 48`):** `Eliminate the 8 airstrip mercenaries`
- **Live Subtitles:**
  - `[SAMI]` "They're already airborne with the main vault box—left a kill team behind to finish me!"
  - `[NADIA]` *(radio)* "Watch the hangar flank—one of them's wearing ballistic plates! Clear the ridge and get back here, fast!"

### Stage 7.3 — Evacuate the Cedar Grove
- **Type:** `ESCAPE` | **Waypoint:** `(-35.0, 395.0)` *(Bekaa Cedar Grove Safehouse)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Escape to Cedar Grove and extract Nadia`
- **Live Subtitles:**
  - `[NADIA]` *(jumping into the car)* "They burned my press office in Hamra ten minutes ago! Where do we even go?"
  - `[FADI]` *(incoming burner call, breathless)* "Sami… they cleared out Café Al-Manara. I'm hiding in Sidon Old Souk. Tariq is with me."
  - `[FADI]` "Bring the Baalbek ledger before sunset. I finally dug up the magnetic tape from 1998."
- **Cliffhanger Hook → M08:** *South to Sidon. The last piece of the 1998 puzzle is waiting inside Uncle Fadi's brass tin.*

---

# ACT III — THE UNMASKING (SIDON & THE SOVEREIGN VAULT)
> *Mood: Devastating truth at sunset, moonlit Crusader sea siege, and an unforgettable velvet-glove confrontation at the Grand Masquerade.*

---

## MISSION 08 — "Tape Ninety-Eight"
- **Region:** `3` (Sidon Sea Castle & Southern Citadel) | **Time of Day:** `0` (Golden Hour)
- **Combat:** Zero gunfire — pure emotional gut-punch, **THE BIG REVEAL**, and twilight castle recon.
- **Clue Unlocked:** **Clue 7 (`0x40`) — Fadi's 1998 Dockyard Tape *(ALL 7 CLUES COMPLETE)***
- **Rewards:** `$2,000` · `+320 Respect` · Full Masquerade Dossier Completed

### Stage 8.1 — Limestone Alleys of Sidon
- **Type:** `DRIVE_TO` | **Waypoint:** `(18.0, -115.0)` *(Old Souk Courtyard, Sidon)* | **Radius:** `12.0m`
- **Objective (`<= 48`):** `Drive south to Sidon Old Souk Courtyard`
- **Live Subtitles:**
  - `[NADIA]` "Wait—if Goldratt Heritage Trust owns Eastern Gate, why did Eliya sit at Fadi's café buying us coffee two days ago?"
  - `[SAMI]` "Because he wanted to look me in the eye before handing me a leash. And I shook his hand."

### Stage 8.2 — The Survivors in the Souk
- **Type:** `TALK` | **Waypoint:** `(18.0, -115.0)` *(Old Souk Courtyard)* | **Radius:** `6.5m`
- **Objective (`<= 48`):** `Meet Uncle Fadi & Tariq in the courtyard`
- **Live Subtitles:**
  - `[FADI]` "Forgive me, Sami. I kept this brass box buried for twenty-eight years because I thought silence would keep you alive."
  - `[TARIQ]` *(arm bandaged)* "I traced the charter plane from Baalbek—it landed off Sidon's offshore citadel an hour ago. Play the tape, Fadi."

### Stage 8.3 — The Reveal (1998 Dockyard Reel)
- **Type:** `INVESTIGATE` | **Waypoint:** `(18.0, -115.0)` *(Fadi's Brass Tin)* | **Radius:** `5.5m`
- **Objective (`<= 48`):** `Play Uncle Fadi's 1998 Pier 4 tape`
- **Live Subtitles:**
  - `[TAPE — GEORGES KHOURY]` *"Put the wax die down, Eliya! I won't stamp sovereign debt waivers for a private cartel!"*
  - `[TAPE — ELIYA GOLDRATT]` *(exact calm, velvet cadence of The Benefactor)* *"Pity, Georges. Honest men are rare. Clear the crane cable."*
  - `[SAMI]` *(dead quiet)* "The same voice. Every word on my car radio… 'E.G.'… 'The Benefactor'… it was Eliya Goldratt the entire time."
  - `[NADIA]` "He didn't just steal 44-B, Sami. He used you to wipe out his disloyal brokers—and tonight he's hosting the Masquerade Ball."
- **Clue Pop-up:** `CLUE 7/7: 1998 DOCKYARD TAPE — CONSPIRACY SOLVED`

### Stage 8.4 — Dusk Over the Sea Castle
- **Type:** `INVESTIGATE` | **Waypoint:** `(-28.0, -165.0)` *(Crusader Sea Castle Causeway)* | **Radius:** `12.0m`
- **Objective (`<= 48`):** `Scout the Crusader Sea Castle Causeway`
- **Live Subtitles:**
  - `[SAMI]` "Black yachts docking under floodlights. Gold masks on the guest list. The Sovereign Vault is just beyond the causeway."
  - `[KARIM]` *(desperate whispered burner call)* "Sami! Goldratt knows I gave you the invite! His men locked me on the causeway barge—please!"
- **Cliffhanger Hook → M09:** *Eliya's enforcers are preparing to scuttle Karim's barge at midnight—and Karim holds the only Sovereign Vault keycard.*

---

## MISSION 09 — "Causeway of Ghosts"
- **Region:** `3` (Sidon) | **Time of Day:** `3` (Night)
- **Combat:** Moonlit causeway assault (8 guards) + armored convoy intercept on the sea wall.
- **Clue Unlocked:** *Vault Bypass Keycard & Sovereign Gala Access*
- **Rewards:** `$3,000` · `+360 Respect` · Citadel Assault Loadout unlocked

### Stage 9.1 — Midnight Breach
- **Type:** `DRIVE_TO` | **Waypoint:** `(-28.0, -165.0)` *(Crusader Sea Castle Causeway)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Storm the Sea Castle Causeway`
- **Live Subtitles:**
  - `[TARIQ]` *(on radio)* "My loyal internal squad is sealing the coastal highway, Sami. Get Karim off that stone jetty before midnight."
  - `[SAMI]` "Headlights off. Sea spray hides the engine noise. Let's ruin a party."

### Stage 9.2 — Crusader Stone Firefight
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(-28.0, -165.0)` *(Crusader Sea Castle Causeway)* | **Radius:** `32.0m` *(8 syndicate guards)*
- **Objective (`<= 48`):** `Eliminate the 8 guards holding the barge`
- **Live Subtitles:**
  - `[KARIM]` *(shouting from the barge)* "Behind the stone parapets! Watch the tower spotlight—they've got carbines!"
  - `[SAMI]` "Stay flat, Tailor! Clearing the causeway arch now!"

### Stage 9.3 — The Tailor Pays His Debt
- **Type:** `TALK` | **Waypoint:** `(-28.0, -165.0)` *(Causeway Pier)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Free Karim and grab the Vault keycard`
- **Live Subtitles:**
  - `[KARIM]` "You actually came back for a rat in a navy suit. Here—my sister's safe with Nadia. Take the Sovereign Vault bypass key."
  - `[SAMI]` "Where is Goldratt right now?"
  - `[KARIM]` "Inside the Citadel atrium—wearing an ivory tuxedo and a gold domino mask. His armored escort just rolled onto the bridge!"

### Stage 9.4 — Stop the Bridge Seal
- **Type:** `INTERCEPT` | **Waypoint:** `(0.0, -210.0)` *(Approaching Sovereign Vault Gate)* | **Radius:** `16.0m`
- **Objective (`<= 48`):** `Intercept Eliya's armored gate convoy`
- **Live Subtitles:**
  - `[TARIQ]` *(radio)* "If that convoy drops the hydraulic bollard, nobody gets inside the Sovereign Vault until sunrise! Ram them off the approach!"
  - `[SAMI]` "Gate's jammed open! Nadia, spin up your live uplink—tonight the whole country sees behind the mask."
- **Cliffhanger Hook → M10:** *The floodlit doors of The Sovereign Vault stand open. Eliya Goldratt is waiting inside.*

---

## MISSION 10 — "The Grand Masquerade" (FINALE)
- **Region:** `3` (Sidon — The Sovereign Vault / Grand Masquerade Citadel) | **Time of Day:** `3` (Night)
- **Combat:** Climax face-to-face unmasking + multi-stage Citadel courtyard/vault showdown (10 elite guards + Eliya's command unit) + triumphant dawn-edge escape.
- **Rewards:** `$10,000` · `+600 Respect` · **Ivory Masquerade GT** unlocked · Story Mode Complete + Free Roam unlocked

### Stage 10.1 — Stepping Into the Gala
- **Type:** `DRIVE_TO` | **Waypoint:** `(0.0, -210.0)` *(The Sovereign Vault / Grand Masquerade Citadel)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Enter the Grand Masquerade Citadel`
- **Live Subtitles:**
  - `[NADIA]` *(on earpiece)* "Signal's hot. The second you plug my drive into Container 44-B's terminal, every ledger hits every newsroom in Beirut."
  - `[SAMI]` "No backing out now. One last audit, Dad."

### Stage 10.2 — The Mask Drops
- **Type:** `TALK` | **Waypoint:** `(0.0, -210.0)` *(Sovereign Vault Atrium)* | **Radius:** `7.0m`
- **Objective (`<= 48`):** `Confront Eliya Goldratt in the atrium`
- **Live Subtitles:**
  - `[ELIYA]` *(stepping forward in an ivory tuxedo, slowly removing his gold filigree mask)* "Ah. Sami. You kept the appointment."
  - `[SAMI]` "Café Al-Manara. The radio. Pier 4 in '98. You shook my hand over my father's grave, Eliya."
  - `[ELIYA]` "Georges lacked vision. Nations don't survive on honesty—they survive on leverage. I cleared the board so YOU could run the ports."
  - `[SAMI]` "You groomed the wrong Khoury. Tariq's Darak units are on the causeway—and I brought the 1998 tape."
  - `[ELIYA]` *(quiet sigh, adjusting his cufflinks)* "A genuine tragedy. Gentlemen—escort Mr. Khoury into the Mediterranean."

### Stage 10.3 — Fall of the Masquerade
- **Type:** `COMBAT_CLEAR` | **Waypoint:** `(0.0, -210.0)` *(Citadel Atrium & Sovereign Vault)* | **Radius:** `40.0m` *(10 elite guards + Eliya's armored command detail / boss phase)*
- **Objective (`<= 48`):** `Defeat Eliya Goldratt and his elite guard`
- **Live Subtitles:**
  - `[ELIYA]` *(during phase 1)* "You think exposing my ledger saves this country? Half the people cheering you tonight are on page twelve!"
  - `[SAMI]` "Then let them answer for page twelve in daylight!"
  - `[TARIQ]` *(radio — phase 2)* "Goldratt's breaking for the sea-wall hydrofoil! Cut him off at the vault pillars, Sami!"
  - `[ELIYA]` *(defeated, kneeling beside the shattered vault glass)* "So much work… undone for one stubborn inspector's coffee shop…"

### Stage 10.4 — Broadcast the Sovereign Archive
- **Type:** `INVESTIGATE` | **Waypoint:** `(0.0, -210.0)` *(Container 44-B Vault Terminal)* | **Radius:** `6.0m`
- **Objective (`<= 48`):** `Upload the Sovereign Archive to Nadia`
- **Live Subtitles:**
  - `[SAMI]` "Drive plugged in. Container 44-B unlocked—every bond, every customs waiver, every name since 1998."
  - `[NADIA]` *(triumphant over earpiece)* "Upload at 100%! It's live across Beirut, Jounieh, Baalbek, and Sidon! Get out before the vault locks down!"

### Stage 10.5 — Dawn Along the Sea Wall (Epilogue)
- **Type:** `ESCAPE` | **Waypoint:** `(18.0, -115.0)` *(Old Souk Courtyard, Sidon)* | **Radius:** `14.0m`
- **Objective (`<= 48`):** `Extract to Sidon Souk as Darak arrives`
- **Live Subtitles:**
  - `[TARIQ]` *(radio — sirens wailing)* "Goldratt is in Darak custody—no diplomatic immunity, no redactions. Drive safe, Sami."
  - `[FADI]` *(morning calm)* "Two chairs are waiting back at Café Al-Manara, habibi. Fresh cardamom. On the house this time."
  - `[SAMI]` "Tell Nadia to bring the morning paper. I think we finally finished the manifest."
- **End-of-Campaign Banner:** `THE GRAND MASQUERADE — COMPLETE · FREE ROAM & SIDE QUESTS UNLOCKED`

---

# 4 OPTIONAL SIDE QUESTS (ONE PER REGION)

Each side quest is triggered at a silver-amber secondary beacon after unlocking its region, deepening cast bonds and unlocking signature garage vehicles & tactical upgrades.

### SQ1 (Region 0 — Beirut): "Uncle Fadi's Coffee Run"
- **ToD:** `0` (Golden) | **Available:** After M01
- **Flow:**
  1. `TALK` at Café Al-Manara `(8, 22)` (`r=6m`): Fadi's cardamom roaster in Downtown is being shaken down by petty thugs.
  2. `DRIVE_TO` → `COMBAT_CLEAR` at Downtown Martyrs Square `(28, 60)` (`r=22m`, 3 unarmed/pistol thugs): Clear the alley cleanly.
  3. `DRIVE_TO` at Raouche Overlook `(-58, 12)` (`r=12m`) → return to Café Al-Manara `(8, 22)`: Quiet sunset loop with Fadi reminiscing about Sami's father.
- **Sample Subtitle:** `[FADI]` "Your father used to park his old olive G-Class right by Pigeon Rocks. Keep the keys—it hates sitting idle."
- **Reward:** **Fadi's 1986 Olive Mercedes G-Class ("Cedar Classic")** + `$750` + `+120 Respect`

### SQ2 (Region 1 — Jounieh): "Tailor-Made Alibi"
- **ToD:** `3` (Night) | **Available:** After M04
- **Flow:**
  1. `TALK` at Neon Casino Strip `(24, 220)` (`r=6m`): Karim begs Sami to retrieve blackmail negatives held over a Jounieh lounge singer.
  2. `INVESTIGATE` at Mountain Switchback Villa `(42, 265)` (`r=8m`): Slip past 2 rooftop lookouts and grab the film canister.
  3. `ESCAPE` to Coastal Bay Overlook `(-15, 185)` (`r=14m`): Outrun a casino enforcer sedan along the wet switchback.
- **Sample Subtitle:** `[KARIM]` "You saved an innocent kid's career tonight, Sami. Take my midnight Crimson GT—and the quiet pistol in the glovebox."
- **Reward:** **Crimson GT ("Jounieh Midnight" Spec)** + **Suppressed 9mm Upgrade** + `$1,100`

### SQ3 (Region 2 — Baalbek): "Nadia's Off-the-Record Source"
- **ToD:** `2` (Dawn) | **Available:** After M06
- **Flow:**
  1. `TALK` at Bekaa Cedar Grove Safehouse `(-35, 395)` (`r=7m`): A frightened port clerk wants to hand Nadia a backup drive at sunrise.
  2. `DRIVE_TO` → `COMBAT_CLEAR` at Ancient Roman Colonnade `(0, 365)` (`r=28m`, 4 scouts): Protect the handoff among the sandstone pillars.
  3. `INTERCEPT` near Smuggler Airstrip Ridge `(36, 420)` (`r=16m`): Stop the fleeing spotter jeep before it calls in reinforcements.
- **Sample Subtitle:** `[NADIA]` "That clerk just gave us three customs judges on a silver platter. Grab the marksman rifle from his trunk."
- **Reward:** **Armored Bekaa 4x4 Technical** + **Tactical Marksman Rifle** + `$1,400`

### SQ4 (Region 3 — Sidon): "Tariq's Unfinished Badge"
- **ToD:** `1` (Noon) | **Available:** After M08
- **Flow:**
  1. `TALK` at Old Souk Courtyard `(18, -115)` (`r=6m`): Tariq asks Sami to help neutralize 3 dirty Darak lieutenants skimming Sidon fishermen.
  2. `TAIL` → `COMBAT_CLEAR` at Crusader Sea Castle Causeway `(-28, -165)` (`r=26m`, 4 corrupt enforcers): Corner the payoff boat without harming civilians.
  3. `TALK` back at Old Souk Courtyard `(18, -115)` (`r=6m`): Tariq hands over his unmarked cruiser keys.
- **Sample Subtitle:** `[TARIQ]` "First clean arrest I've signed in six years, Khoury. Take the interceptor—silent siren toggle's under the dash."
- **Reward:** **Unmarked Darak Interceptor Cruiser** + **Kevlar Vest Upgrade** + `$1,600`

---

# PURE BLOOD WASM IMPLEMENTATION SPEC

Designed directly for `src/engine3d.blood`, `platforms/web/frame.blood`, and `platforms/web/webgpu/gpu_host.js` with **zero per-frame heap allocation** (`@derive(Copy)` fixed structs + integer string IDs resolved in the thin JS HUD layer).

## 1. Core Enums & Bitmasks (`src/story.blood` or `src/engine3d.blood`)

```blood
namespace grand_masquerade

// Time-of-Day presets (matched to mission script & WGSL atmosphere uniforms)
pub const TOD_GOLDEN: u32 = 0u32
pub const TOD_NOON: u32   = 1u32
pub const TOD_DAWN: u32   = 2u32
pub const TOD_NIGHT: u32  = 3u32

// Objective Types
pub const OBJ_DRIVE_TO: u32     = 0u32
pub const OBJ_TALK: u32         = 1u32
pub const OBJ_INVESTIGATE: u32  = 2u32
pub const OBJ_TAIL: u32         = 3u32
pub const OBJ_INTERCEPT: u32    = 4u32
pub const OBJ_COMBAT_CLEAR: u32 = 5u32
pub const OBJ_ESCAPE: u32       = 6u32

// 7-Clue Slow-Burn Conspiracy Bitmask (`ClueBitmask`)
pub const CLUE_MANIFEST_EG: u32   = 1u32 << 0u32 // 0x01 (M01)
pub const CLUE_CEDAR_SEAL: u32    = 1u32 << 1u32 // 0x02 (M02)
pub const CLUE_FILE_98_04: u32    = 1u32 << 2u32 // 0x04 (M03)
pub const CLUE_GALA_INVITE: u32   = 1u32 << 3u32 // 0x08 (M04)
pub const CLUE_VHF_RELAY: u32     = 1u32 << 4u32 // 0x10 (M05)
pub const CLUE_BAALBEK_REG: u32   = 1u32 << 5u32 // 0x20 (M06)
pub const CLUE_TAPE_98: u32       = 1u32 << 6u32 // 0x40 (M08 — THE REVEAL)
pub const CLUE_ALL_MASK: u32      = 0x7Fu32      // 7/7 Clues Solved

// Speaker IDs (for HUD color-coded nameplates & subtle radio filter SFX)
pub const SPK_SAMI: u32       = 0u32
pub const SPK_NADIA: u32      = 1u32
pub const SPK_FADI: u32       = 2u32
pub const SPK_TARIQ: u32      = 3u32
pub const SPK_KARIM: u32      = 4u32
pub const SPK_ELIYA: u32      = 5u32 // Shown as "MR. GOLDRATT" in M01, "ELIYA GOLDRATT" in M08+
pub const SPK_BENEFACTOR: u32 = 6u32 // Shown as "ENCRYPTED RADIO" in M03-M07 (radio filter)
pub const SPK_TAPE: u32       = 7u32 // Shown as "1998 REEL" in M08
```

## 2. Engine Structs (`MissionStage`, `SubtitleBeat`, `StoryState`)

```blood
@derive(Copy)
pub struct MissionStage {
    pub mission_id: u32    // 1..10 (Story) or 11..14 (Side Quests SQ1..SQ4)
    pub stage_idx: u32     // 0..4 within mission
    pub region_id: u32     // 0=Beirut, 1=Jounieh, 2=Baalbek, 3=Sidon
    pub tod: u32           // 0=Golden, 1=Noon, 2=Dawn, 3=Night
    pub obj_kind: u32      // OBJ_DRIVE_TO .. OBJ_ESCAPE
    pub wx: f32            // 3D golden waypoint X
    pub wz: f32            // 3D golden waypoint Z
    pub radius: f32        // Trigger / completion radius in meters
    pub enemy_count: u32   // 0 for calm stages; exact squad size for COMBAT_CLEAR
    pub obj_text_id: u32   // Lookup key in JS localization table (<= 48 chars)
    pub sub_start: u32     // First SubtitleBeat index for this stage
    pub sub_count: u32     // Number of SubtitleBeat lines queued on entry
    pub clue_bit: u32      // 0u32 or CLUE_* mask awarded on stage completion
    pub next_stage: u32    // Flat table index of next stage (0xFFFF = mission end)
}

@derive(Copy)
pub struct SubtitleBeat {
    pub speaker_id: u32    // SPK_* constant
    pub text_id: u32       // Lookup key in JS subtitle table (<= 140 chars)
    pub duration_s: f32    // On-screen display duration (3.8..5.5s)
    pub delay_s: f32       // Delay after previous beat (0.4..1.5s)
    pub is_radio: bool     // Triggers subtle VHF static filter & radio icon
}

@derive(Copy)
pub struct StoryState {
    pub active: bool            // true = Story Mode; false = Free Roam
    pub mission_id: u32         // 1..10 (or 11..14 active side quest)
    pub stage_flat_idx: u32     // Index into static stage table (0..39)
    pub completed_mask: u32     // Bitmask of finished missions (bits 0..9) & SQs (10..13)
    pub clue_mask: u32          // ClueBitmask (0x00..0x7F)
    pub stage_enemies_left: u32 // Live counter for OBJ_COMBAT_CLEAR
    pub tail_warn_t: f32        // Accumulator if player gets too close/far during OBJ_TAIL
    pub sub_cursor: u32         // Active SubtitleBeat index
    pub sub_remaining: u32      // Beats left in current stage queue
    pub sub_timer_s: f32        // Time remaining on current subtitle beat
    pub pass_banner_t: f32      // >0.0 displays 3.5s "MISSION PASSED" + hook card
    pub pass_mission_id: u32    // Mission ID shown on pass banner
}
```

## 3. World3D Integration & Zero-Chaos Spawning Rules

Embed `pub story: StoryState` directly inside `World3D` (`src/engine3d.blood`):

1. **Ambient Calm Guarantee:** When `w.story.active == true`, disable random ambient enemy respawns (`respawn_t`). Spawn **only** `stage.enemy_count` enemies inside `(stage.wx, stage.wz, stage.radius)` when entering an `OBJ_COMBAT_CLEAR` or `OBJ_INTERCEPT` stage.
2. **Smooth Time-of-Day Transitions:** On mission start (`stage_idx == 0u32`), set `w.time_preset = stage.tod` so Beirut Golden Hour, Jounieh Neon Night, Dawn Switchbacks, and Sidon Midnight shift seamlessly.
3. **3D Diegetic Golden Waypoint Beacon:** Emit 1 emissive vertical light-column instance (`MAT_EMISSIVE`, warm gold `RGB(1.0, 0.78, 0.28)`, pulsing gently with `sin(w.time_s * 3.0)`) at `(stage.wx, terrain_h_3d(stage.wx, stage.wz), stage.wz)` whenever `w.story.active == true`.
4. **Stage Completion Triggers (`step_story_3d`):**
   - `OBJ_DRIVE_TO` / `OBJ_ESCAPE`: Player distance to `(wx, wz) <= radius` (and for `ESCAPE`, `wanted == 0` or distance from pursuers `> 45m`).
   - `OBJ_TALK` / `OBJ_INVESTIGATE`: Player within `radius` (and speed `< 4.0 m/s` or presses `E` interact key).
   - `OBJ_TAIL`: Target sedan drives along path to `(wx, wz)`; player maintains `12m <= dist <= 70m` until target reaches destination.
   - `OBJ_INTERCEPT`: Target vehicle HP hits `0` or stops within `12m` of player.
   - `OBJ_COMBAT_CLEAR`: All `stage_enemies_left == 0u32` (enemies spawned exclusively for this stage).

## 4. WASM Bridge (`platforms/web/frame.blood`) & `gpu_host.js` HUD Hookup

Add 2 tiny zero-alloc exports in `platforms/web/frame.blood` (filling a `Float32Array(12)` telemetry packet once per frame):

```blood
@export("gm3d_copy_story")
pub fn gm3d_copy_story(handle: u64, mut out: [f32]) -> u32 {
    // out[0] = active (0/1)        out[6] = waypoint_x
    // out[1] = mission_id          out[7] = waypoint_z
    // out[2] = obj_kind            out[8] = distance_m
    // out[3] = obj_text_id         out[9] = clue_mask (0..127)
    // out[4] = sub_speaker_id     out[10] = pass_banner_t
    // out[5] = sub_text_id        out[11] = stage_enemies_left
    let .Some(w) = std.hot.try_box_take<grand_masquerade.World3D>(handle) else { return 0u32 }
    defer { std.hot.box_put<grand_masquerade.World3D>(handle, move w) }
    grand_masquerade.pack_story_hud(w, mut out)
}

@export("gm3d_story_interact")
pub fn gm3d_story_interact(handle: u64, action: u32) -> u32 {
    // action: 0 = Interact (E key), 1 = Start/Advance Next Mission, 2 = Start Side Quest (arg)
    let .Some(w) = std.hot.try_box_take<grand_masquerade.World3D>(handle) else { return 0u32 }
    defer { std.hot.box_put<grand_masquerade.World3D>(handle, move w) }
    grand_masquerade.story_interact(mut w, action)
}
```

### Thin HUD Layer (`platforms/web/webgpu/gpu_host.js` + `index.html`)
Keep the screen **90%+ unobstructed 3D Lebanon** with four razor-clean prestige elements driven purely by `gm3d_copy_story`:
1. **Top-Center Compass & Objective Pill:** `[ N · 185m ]  Meet Uncle Fadi & Nadia at Cafe Al-Manara` (amber dot shifts dynamically along compass ribbon toward `(waypoint_x, waypoint_z)`).
2. **Top-Right Clue Pips:** Seven tiny brass diamond pips (`◆◆◆◇◇◇◇ 3/7`) — clicking/pressing `Tab` opens a sleek 1-line-per-clue Evidence Dossier overlay (never blocking gameplay).
3. **Bottom-Center Cinema Subtitle Strip:** Translucent dark gradient pill (`max-width: 680px`), uppercase color-coded speaker tag (`NADIA`, `ENCRYPTED RADIO`, `UNCLE FADI`), crisp `<= 140`-char line, fades out automatically when `sub_text_id == 0`.
4. **3.5s "MISSION PASSED" Stinger:** Centered gold typography (`CARDAMOM & SALT — PASSED`), Cash/Respect/Clue delta, and 1-line **NEXT HOOK** ticker at the bottom that pulls the player immediately toward the next golden beacon.
