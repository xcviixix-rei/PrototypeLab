# 003 · Stay or Switch

**Status:** exploring · **Author:** xcviixix-rei · **Started:** 2026-12-10

A three-door game show roguelite. Each round you pick a door, the host opens a door with a goat behind it, and
you press **Stay** or **Switch**. Between episodes you buy charms that bend the famous 2-in-3 odds in ways you can
see. The winnings target climbs faster each episode, and the host of the last episode plays tricks. The show is
**Goat or Glory!**, a made-up 1970s Saturday-night game show.

Prior art: we found no Monty Hall roguelite. Loosely related itch.io games: *Mondee's Gamble* (jam game, a game show
with Monty Hall variants, not checked), *Monty Hall - The Goat's Journey* (bullet-hell, uses only the theme),
*MontyWolf* (genre unknown), *Viginti* (a "door-opening roguelite", link to Monty Hall unclear). We did not check
Steam. Two things look new here: charms that change the **conditional** odds of Stay and Switch, and a host whose
behaviour you learn to read. For feel and simplicity, the references are Clover Pit, Buckshot Roulette, Balatro and
001 One More Pump.

**Version 3 (this brief): no text on screen.** v1 (rules) and v2 (PC-only CSS 3D stage, minimal HUD, hover
tooltips) are built and reviewed (see Build notes). v3 changes **only the words on screen**: every caption, card,
label and speech line becomes an object, an icon, a number, a single letter or a hover tooltip.

Every rule, number, host, charm and odds figure below is unchanged from v1. Where the rules mention something on
screen, **Presentation (v3)** decides how it looks; **Presentation (v2)** still holds wherever v3 does not change it.

## Question

1. **(v1, unchanged)** Do **Stay or Switch**, plus charms and a host that bend the odds in ways you can see, give
   **readable, tense decisions**? Does the player feel they are **learning and beating the odds**, not guessing?
2. **(v2)** Does a **minimal 3D stage**, with details **on hover** instead of on-screen panels, keep every decision
   as readable as v1? Do players find the hover info on their own?
3. **(v3)** With **no words on screen at rest**, can a first-time player still tell Stay from Switch, follow the
   run (target, result) and read every signal?

**Yes** if:
- testers can give an on-screen reason for most of their calls (criteria 1 and 3),
- testers who did not know the puzzle work out that Switch wins about twice as often against the honest host
  (criterion 2),
- testers find the rounds where Stay is the better call and stay in them (criteria 3 and 4),
- testers say they were reading the odds rather than guessing, and that they got better at it (criterion 6),
- **(v2)** testers find the hover info without being told (criterion 12), the screen stays minimal with every
  decision signal still visible (criterion 13), and testers prefer the v2 look while criteria 1 and 3 still pass
  (criterion 14),
- **(v3)** first-time testers find Stay and Switch without labels (criterion 15), the stage shows no words at rest
  (criterion 16), and criteria 1, 3 and 4 still pass.

**No** if testers press a button without a reason, never find out that switching pays, or always press the same
button whatever the screen shows. For v2, also no if testers miss a signal they needed, or never discover the
tooltips. For v3, also no if testers press the wrong button by mistake, or cannot tell whether they passed an
episode.

## The design problem: Switch is the dominant move

An honest classic host always opens a goat door and always offers the switch. Against him, Switch wins 2 in 3
every time, so there is no decision. The game removes that dominance in three ways. Each one can be seen on screen:

1. **Payoffs on the buttons.** A multiplier on the Stay button (the host's *sweetener*) or on the Switch button
   (*Hot Streak*), or on one door (*Gold Star*), changes which call is worth more. The lesson behind every payoff
   call: **with three doors, Switch is twice as likely to win.** A Stay bonus is only worth taking when it is
   bigger than ×2.
2. **A host whose behaviour carries information.** Celeste, the episode 3 host, always teases you when your door
   has the prize, and only sometimes when it does not. When she teases you, the classic odds flip: **Stay** now wins
   2 in 3.
3. **Information charms.** *Peephole* and *Plant in the Audience* tell you something about where the prize is.
   Some of their outcomes make Stay certain or more likely.

**Numbers policy: the screen shows money and multipliers, never odds.**
- **Shown as numbers:** prize, target, winnings, and the ×N tags on buttons and doors.
- **Never shown:** win chances. No percentages, no "2 in 3", no meter.
- **Rules in words:** only in tooltips (host, charms, doors, buttons, poster), in plain words ("always", "usually",
  "sometimes"). v3 removes the episode intro card.
- **Results:** after each round every door opens, and the **tally board** records whether Stay or Switch would
  have won.

Why: the question asks whether players feel they are learning. Live odds would make the game play itself, and
hidden rules would turn it into guessing. Rules in words plus visible results let players work out the odds, and
let us watch whether they do. The exact numbers live in this README, for the builder and QA.

## What it does

### A run

Three episodes of 8 rounds each. Before each episode, an **episode opening** in the scene shows the host, the prize
per round and the target; after it, an **episode ending** shows the winnings against the target, with the tally
board still on screen (v3: no cards; see Presentation (v3), Run flow).

- **Winnings reach the target:** go to the Shop. After episode 3, you see the **Champion** ending instead.
- **Winnings miss the target:** the run ends **Cancelled**.

All 8 rounds are always played. There is no early loss.

| Episode | Host | Prize per round | Target (this episode's winnings) | Sweeteners |
|---|---|---|---|---|
| 1 | Buddy Brightwell | $10 | $40 | one ×1.5 and one ×4 |
| 2 | Buddy Brightwell | $20 | $100 | one ×1.5 and one ×4 |
| 3 | Celeste Vane | $50 | $300 | none |

Targets are 4, 5 and 6 plain wins out of 8. They grow ×2.5 and then ×3, so the climb speeds up.
- **Cash** is everything you have won in the run, minus what you spent in the shop. It is only used in the shop.
  You start with $0.
- **The target** counts only the winnings of the current episode, so spending never makes a target harder.
- **Score** is total winnings across the run, before spending.
- **Save:** the best result is stored as `{ episodes, total }` under `prototype-lab:003-stay-or-switch:best`. A run
  in progress saves itself too (see Auto-save).

Expected results with no charms, as the balance target:
- **Episode 1:** always switching passes about 9 in 10 times. Treating every call as 50/50 passes about 6 in 10.
- **Episode 2:** always switching passes about 3 in 4.
- **Episode 3:** reading Celeste's tease passes about 85% of the time. Always switching passes about 47%.
- Charms raise all of these.

### A round (per-turn input: one door click, then Stay or Switch)

v3: the captions, speech lines and STAY / SWITCH words named in these steps are gone; the step order, timing and
inputs are unchanged. See the text table in Presentation (v3).

1. **Pick.** The doors are closed. The round sign shows "Round 5/8", and a small caption under the doors says
   "Pick a door." Click a door, or press 1 to 3 (1 to 4 with Extra Door). If you own Gold Star, its star appears on
   one door before you pick.
2. **Peek** (Peephole only). If you did not pick the Red door, a keyhole inset on it shows a goat or the prize for
   about 1 s. It then stays as a small icon on the door.
3. **Host opens a goat door** (two with Extra Door). The host moves to the door and it swings open (about 1 s).
4. **Host's line and signals.** A speech bubble appears. Any active signals show up in the scene: a sweetener tag
   hung on your door, Celeste's tease, the audience sign.
5. **Decide.** The two podium buttons light up: **STAY** on the left, **SWITCH** on the right. A button with a
   multiplier shows it lit next to its label ("×4", "×1.5" with a flame). A button with no modifier has no tag.
6. **Reveal.** Your final door opens slowly (about 0.8 s, with a drum-tick), then the other closed door opens.
   - **Win:** the prize × multipliers flies to the podium display.
   - **Loss:** a goat. With Petting Zoo, a small coin flies over.

   A caption shows "Switch would have won" or "Stay would have won" for 1.5 s, and the tally board gets a tick.
7. **Next round:** click, Enter or Space.

**Tally board:** a chalkboard prop on the left wing of the stage, with two columns, STAY and SWITCH. Each round
puts a chalk tick in the column that would have won, circled if you won that round. It shows tick marks only, no
numbers. Hover over it for the counts. It is wiped each episode.

### Odds model (no hidden weighting)

- At round start, the prize goes behind a uniformly random door. The Gold Star door is a separate uniform roll.
- Sweetener rounds are scheduled when the episode starts: two different random rounds from 2 to 8. The schedule
  does not depend on where the prize is.
- When the host could open either of two goat doors, he picks one uniformly at random.
- **No leaks.** The host's walk, timing, line and door animation **must be identical** wherever the prize is. The
  only prize-dependent signal anywhere is Celeste's tease, which is meant to be read. Build the round's outcome
  first, then animate it from the public state only.
- **v2 adds:** the camera, lighting and tooltips also use public state only. The camera never drifts toward the
  prize door. A door's tooltip never hints at what is behind it. The contents of a door are not put into the DOM
  until its leaf starts to open.

### Hosts

| Host | Look | Rule text (intro card and host tooltip) | Exact rule | Stay vs Switch |
|---|---|---|---|---|
| **Buddy Brightwell**, the honest host (episodes 1–2) | Tall, sandy quiff, mustard plaid jacket, oversized red bow tie, long thin microphone | "Buddy knows where the prize is. He always opens a goat door you didn't pick. Sometimes he'll pay you extra to stay put." | Always opens a goat and always offers the switch. Line: "Stay or switch?" In two rounds per episode he hangs a sweetener tag on your door: **×1.5** in one round, **×4** in the other. The tag multiplies the prize if you Stay and win. | Plain round: Stay 1 in 3, **Switch 2 in 3**. With ×1.5: Stay 0.50P against Switch 0.67P, so **Switch**. With ×4: Stay 1.33P against Switch 0.67P, so **Stay**. (P is the round prize; values are expected winnings.) |
| **Celeste Vane**, "the Fox" (episode 3) | Silver bob, cat-eye glasses, emerald sequinned gown, a fox-fur stole | "Celeste knows where the prize is and always opens a goat. She can't resist teasing a contestant who is standing on the prize... but she sometimes bluffs." | Always opens a goat and always offers the switch. If your door has the prize, she **always** leans in to your door: "Are you sure?" If it has a goat, she does the same thing 1 time in 4 (a bluff). Otherwise her line is "Stay or switch?". She teases in half of all rounds. | **She teases you:** **Stay 2 in 3**, Switch 1 in 3 (the classic odds flipped). **No tease:** **Switch always wins**. |

### Charms (6, all passive)

Charms are passive, so the turn stays one door click plus Stay or Switch. There are no active items. Each charm is
a small object standing on your podium (see Presentation). Hover over it or focus it to read its line and its
current state. There is no slot limit, because money already limits buying.

The odds below are for each charm on its own against Buddy, unless noted. They are exact under the odds model.
Combinations follow from the same model, and the `?dev` simulator (see Stack) is the reference for them.

| Charm | Price | Card text (tooltip) | On the stage (visible without hovering) | Effect on Stay vs Switch |
|---|---|---|---|---|
| **Peephole** | $45 | "A peephole in the Red door. If you didn't pick it, you get a look inside." | Keyhole inset on the Red (leftmost) door, then a goat or trophy icon on it | **You see the prize:** Switch always wins (the host can't open it). This happens in 1/3 of the rounds where you didn't pick Red. **You see a goat and the host opens Red:** no news, Switch 2 in 3 (1/2 of those rounds). **You see a goat and the host leaves Red shut:** the other closed door is that goat, so **Stay always wins** (1/6 of those rounds). Picking Red turns the peek off, so the charm also gives your first click a reason. |
| **Extra Door** | $35 | "A fourth door. Still one prize, and the host opens two goats." | A Violet door at the right; the host opens two goats | Stay 1 in 4, **Switch 3 in 4**. A sweetener now has to beat ×3, not ×2. ×4 is still Stay (1.0P against 0.75P), and ×1.5 is Switch. With Celeste, a tease gives Stay 4 in 7 (closer); no tease means Switch always wins. |
| **Hot Streak** | $30 | "Win with a Switch and your next Switch win pays ×1.5. Keep winning to climb to ×2. A losing Switch resets it. Staying doesn't." | Flame and multiplier on the SWITCH button | Odds unchanged; Switch pays ×1.5 or ×2. **Plain rounds:** Switch. **×1.5 sweetener:** Switch. **×4 sweetener:** **Stay** (1.33P against 1.0P at ×1.5; at ×2 they are equal, but switching risks the streak). **Celeste's tease:** **Stay** (switching is never better, and a losing Switch resets the streak). **Close call:** Extra Door with the streak at ×1.5, against ×4, is 1.125P for Switch against 1.0P for Stay; either call is fine. Extra Door at ×2 is a clear Switch. |
| **Petting Zoo** | $20 | "Goats pay too: a quarter of the prize." | A small coin on each goat you get | Odds unchanged. Stay gains more from it because Stay loses more often. **Never flips a call in this build:** plain round, Stay 0.50P against Switch 0.75P; ×1.5 sweetener, 0.67P against 0.75P; ×4 sweetener, 1.5P against 0.75P; Celeste's tease, 0.75P against 0.5P. It is a safety net for the target. |
| **Plant in the Audience** | $35 | "Cousin Dot sits in the front row with a sign. She's usually right." | After the host opens a door, Dot (front-row silhouette, beehive hair) raises **STAY** or **SWITCH** | Dot shows the winning choice 3 times in 4, independent of everything else. **Against Buddy:** a **STAY** sign gives **Stay 3 in 5**, so the sign beats the doors; a SWITCH sign gives Switch 6 in 7. A ×4 sweetener with a SWITCH sign gives Switch (0.86P against 0.57P). ×1.5 with a STAY sign gives Stay (0.9P against 0.4P). **Against Celeste:** tease + STAY gives Stay 6 in 7; tease + SWITCH gives Switch 3 in 5; no tease means Switch always. With Extra Door, a STAY sign makes it an even call. |
| **Gold Star** | $25 | "Before you pick, one door gets a gold star. A prize behind it pays ×3." | A gold star with "×3" on one door | Odds unchanged; the payoff depends on the door. **You picked the star:** **Stay** (1.0P against 0.67P). **The star is the other closed door:** **Switch** (2.0P against 0.33P). **The host opened the star:** a plain round. Best play is to pick a non-star door and let the host show you the star (1.33P on average, against 1.0P for picking the star and staying). **Against Celeste:** tease + you are on the star gives Stay; tease + star on the other door gives **Switch** (1.0P against 0.67P). |

All multipliers multiply each other: sweetener × Gold Star on Stay, and Hot Streak × Gold Star on Switch.

**Left out on purpose:**
- **Lock a door for later.** It needs a third button, or state that carries between rounds.
- **A host who opens a door at random.** This only moves the odds toward 50/50 and never makes Stay better, so it
  adds noise without adding a decision.

Both can wait for a later version.

### Shop (after episodes 1 and 2)

The shop is a backstage prop table. See **Shop scene** under Presentation (v2) for how it looks. Its rules are
unchanged from v1:
- **Offers:** 3 charms, drawn at random from the charms you don't own (all of them if fewer than 3 are left).
- **Next episode:** a poster shows the next host, prize and target. Before episode 3, this is where you first meet
  Celeste.
- **Buy:** click a charm (keys 1 to 3). If you can't afford it, it is dimmed and its price tag turns dim red; the
  amount missing is in its tooltip (v3).
- **Leave:** a single action (Enter or L). There is no reroll, no selling and no amount to choose.
- **Typical cash:** about $50–70 after episode 1 (one charm, or two cheap ones), and about $120 more after
  episode 2. A typical player holds about 3 charms in episode 3.

### Auto-save

The run saves itself in this browser (key `prototype-lab:003-stay-or-switch:save-v1`), so a reload or a closed tab
does not lose it. On the title, a saved run shows the ▶ lamp as Continue and a ↻ New run button. A finished or new run
clears the save; the best score has its own key. Saving is off in `?dev`, `?seed=` and `?capture`.

### Settings

The gear icon (top right) opens a small panel with the **Sound** toggle and **Delete save**. Delete save asks
"Delete save?" first, with Cancel focused. Delete removes every `prototype-lab:003-stay-or-switch:` key (saved run
and best score) and returns to a fresh title. It is off in `?dev`, `?seed=` and `?capture`.

### Controls (desktop only)

| Input | Action |
|---|---|
| Mouse | Click a door, then the Stay or Switch podium button. Click to continue. In the shop, click a charm to buy, and click the stage door (red lamp) to leave. Hover any object for its tooltip. |
| 1 to 4 | Pick a door |
| ← or A | Stay |
| → or D | Switch |
| Enter or Space | Continue: title, episode opening and ending, after a reveal, end of run |
| 1 to 3 (shop) | Buy a charm |
| Enter or L (shop) | Leave the shop |
| Tab / Shift+Tab | Move focus; the focused object shows its tooltip (see Presentation) |
| I / Shift+I | Show the next / previous info tooltip |
| Esc | Hide the tooltip, or close a panel (How to play, Round log, Settings; the delete question closes first) |
| H or ? | How to play |

The STAY and SWITCH keys match the button positions. Stay and Switch do nothing until the host has opened his door.

The **How to play** panel is one picture strip plus a key legend (v3; see Help and log). It gives no odds.

## Presentation (v3): no text on screen

v3 overrides v2 where they differ. The stage, camera, lighting, HUD positions, tooltips (content and timing),
keyboard access and no-leak rules of v2 are unchanged.

### The rule

- **At rest** (mouse off the stage, nothing focused, no panel open) the stage shows **no words**. Allowed: HUD
  numbers (`$60 / $100`, `5/8`), prices, multipliers (`×4`), single keycap characters (`1`–`4`, `A`, `D`) and
  icons.
- **Moving text:** floaters are one word or one amount and fade within 2 s.
- **On demand:** tooltips, the How to play and Settings panels and the Round log may hold words; they open only when asked.
- **One prompt line in the whole game:** the first-round hover hint (below). Every other input must be obvious from
  the scene.
- **Exempt (not part of the game stage):** the lab chip, the `?dev` panel, the "Best on a PC" note, and
  screen-reader text (`aria-label`, the hidden `#sr` live line), which keeps its full sentences.

### Every v2 text, and what v3 does with it

| v2 text | v3 |
|---|---|
| Marquee "Goat or Glory!" | **Replace:** a bulb-lit emblem (goat head inside a star of bulbs). Name on hover and in the page title. |
| Round sign "Round 5/8" | **Reduce:** `5/8` plus 3 small episode bulbs (passed: gold, current: lit, ahead: dark). In the shop, bulbs only (was "Backstage"). Details stay in its tooltip. |
| Podium display "$60 / $100", shop "Cash $55" | **Keep** `$60 / $100`. In the shop show `$55` (the word "Cash" goes; one amount with no target reads as cash). |
| Door keycaps 1–4, tags ×4 / ×1.5 / ×3, flame, peek icon | **Keep.** |
| "Your pick" brass plate | **Remove the words:** a blank brass plate plus the warm key light. |
| STAY / SWITCH button labels | **Replace** with glyphs and keycaps (see Buttons). |
| Captions "Pick a door.", "Your pick is the Gold door.", "Buddy opens a door...", the peephole line, "She leans in. Stay or Switch?", "You chose Stay. Opening your door...", "Switch would have won.", "Click or press Enter to continue." | **Remove** the caption line. "Pick a door" becomes breathing door outlines; "would have won" becomes the chalk tick drawing itself; "continue" becomes a pulsing ▶ lamp on the podium. The `#sr` line keeps the full sentences. |
| First-round hint "Hover anything for details (keyboard: Tab or I)" | **Reduce** to a pointer icon plus "Hover for details". Same timing: round 1 of the first run, gone at the first tooltip or after 10 s. The only prompt line. |
| Host bubble "Stay or switch?" | **Remove:** no bubble when the host is neutral. The lit buttons are the prompt. |
| Celeste's "Are you sure?" bubble | **Replace** with a **"?"** bubble, same magenta, bold, shaking style, plus her lean-in pose. See Signals. |
| Result bubbles "We have a winner!" / "Oh, a goat!" | **Remove:** the open door, the floater and the sound carry the result. |
| Dot's placard STAY / SWITCH | **Replace** with the glyph of the button she backs, in that button's colour. See Signals. |
| Tally headers STAY / SWITCH | **Replace** with the two button glyphs in amber and teal chalk. |
| Title, episode intro, recap and Champion / Cancelled cards | **Replace** with in-scene moments (see Run flow). |
| "Best: …" and "New best!" | **Reduce** to a small star plus amount beside the display; a "Best!" floater when it is new. |
| Shop price tags `$35`, stand keys 1–3 | **Keep.** |
| "Need $X more", "Sold" | **Reduce:** unaffordable = object dimmed, tag dim red (amount missing in the tooltip). Sold = empty stand. |
| Poster "COMING UP / Episode 3 / $50 a round / Target $300" | **Reduce:** host portrait, trophy icon `$50`, bullseye icon `$300`, the 3 episode bulbs. Name and rule on hover (unchanged). |
| "ON AIR" exit sign | **Replace** with a red lamp over the stage door and a ▶ glyph on the door. |
| Shop caption "Click a charm to buy it…" | **Remove.** Stands glow on hover; price tags say what clicking costs. |
| How to play card (5 paragraphs, "Got it") | **Reduce** (see Help and log). |
| Round log | **Keep as on-demand text** (see Help and log). |

### Buttons

- **Stay:** the left, amber button with a **"stay put" glyph** (a down arrow onto a bar). **Switch:** the right,
  teal button with a **swap glyph** (two opposed arrows, ⇄). Glyph and colour are fixed for the whole game, so
  they can be learned once and reused on Dot's placard and the tally.
- **Door-colour rim:** when the buttons light, each button's bezel ring takes the colour of the door it would give
  you (Stay: your pick; Switch: the other closed door). Public state only.
- **Hover or focus a button:** the door it gives you gets the warm hover outline, plus the existing tooltip
  ("Keep the Gold door. A win pays …"). Nothing is highlighted without hover or focus, so the call is not nudged.
- **Keycaps:** a small `A` under Stay and `D` under Switch on the podium lip, dim at rest and lit with the
  buttons (arrow keys still work). Not `S` and `W`: both words start with S, so a single letter from the words
  cannot tell them apart.
- Multiplier windows (×4, flame ×1.5) are unchanged.

### Signals (visible without hover; odds meaning unchanged)

| Signal | v3 look |
|---|---|
| Celeste's tease | Lean-in pose toward your door plus a magenta **"?"** bubble (bold, slight shake, ✦). When she does not tease she shows **no bubble** and stands upright. Present or absent: readable at a glance. The tease still means exactly what it meant (always when you are on the prize, 1 in 4 otherwise). |
| Dot's sign | She raises a white placard showing the **Stay glyph on amber** or the **Swap glyph on teal**, the same as the button she backs. Accuracy still 3 in 4. |
| Others | Unchanged from v2 (your pick light and blank plate, opened goat doors, sweetener tag, flame, gold star ×3, peek icon). |

### Run flow (no cards)

- **Title:** dark stage, emblem unlit, a pulsing ▶ lamp on the podium (click, Enter or Space). If a best result
  exists, the display shows `★ $420` and the episode bulbs show how far it got. The `?` icon opens How to play.
- **Episode opening** (replaces the intro card, about 3 s, a click or Enter skips it): lights come up, this
  episode's bulb lights, the host walks on to centre stage beside a trophy on a lit plinth with a price tag
  (prize per round, e.g. `$20`), and the display flips to `$0 / $100` (the target). The plinth sinks straight down
  at centre stage (it never moves toward a door), the host goes to his mark, round 1 starts. Rule text stays in
  the host tooltip.
- **Episode ending** (replaces the recap card): the doors close, the display holds `$120 / $100`. **Passed:** the
  digits turn green, the marquee bulbs chase, a "Renewed!" floater. **Missed:** the digits turn red, the bulbs go
  out one by one, a "Cancelled" floater. The tally board keeps its ticks (counts on hover). The ▶ lamp continues.
- **Run end:** **Champion:** the trophy rises on its plinth, confetti, a "Champion!" floater, all bulbs gold.
  **Cancelled:** the stage stays dark. Both: the display shows the run total, the best star appears (with "Best!"
  if new), and the podium shows two icon buttons, ↻ (play again; Enter) and a clipboard (Round log).

### Shop

Three charm objects on velvet stands, each with only a price tag and its keycap 1–3. Hover or focus shows name,
card text, live state and "Click to buy" (unchanged). Buying slides the object to your podium with a `−$35`
floater into the display; the stand stays empty. Poster and exit as in the table above.

### Help and log (on-demand text)

- **How to play** (`?` icon, H or ?): a panel with a **three-picture strip** (pointer on a door → host beside an
  open goat door → the two lit buttons with their glyphs) and a **key legend** as keycaps next to icons (`1`–`4`: door;
  `A` or `←`: Stay glyph; `D` or `→`: Swap glyph; `Enter`: ▶; `Tab` or `I`: pointer). One line of words: "Hover anything for
  details." At most 12 words. No odds. Esc or ✕ closes it.
- **Round log** (end of run): behind the clipboard button, closed by default. It opens the existing list unchanged
  (it is an observer tool). Also reachable from `?dev`.

### Floaters and results

- **Win:** `+$60` flies from the door to the display (unchanged). **Goat:** no floater; the goat and the bleat
  say it. With Petting Zoo: `+$5` with the coin.
- **Shop:** `−$35` on a purchase.
- **Words, one at a time, under 2 s:** "Renewed!", "Cancelled", "Champion!", "Best!". Nothing else.

### How a first-time player learns without text

1. **Pick:** pickable doors breathe with a warm outline and their keycaps light; the hovered door brightens.
2. **Decide:** after the host opens a goat, the two buttons light with a click; their rims carry the colours of
   the two closed doors, and hovering one outlines its door. This is the mapping "left keeps mine, right takes
   the other" with no label.
3. **Results:** both doors open, then a chalk tick draws itself under the Stay or Swap glyph. The tally teaches
   that Switch wins more often. **New in v3:** in episode 3, a tick from a round where Celeste teased gets a small
   chalk "?" beside it, so "tease, then Stay wins" shows up in the results (presentation only; no rule changes).
4. **Rules:** in tooltips, unchanged; the one prompt line points to them in round 1.
5. **Fallback if criterion 4 fails in playtest:** Celeste's host tooltip opens by itself once during her first
   episode opening (never during a decision).

### No-leak additions

The button rims and the button-to-door hover outline use only the pick and the other closed door. The episode
opening trophy appears and sinks at centre stage and is never animated toward a door.

## Presentation (v2)

### Platform and window

- **PC only, landscape, mouse and keyboard.** The game draws a fixed **1280×720 logical stage**. It is scaled
  uniformly to fit the window, with dark letterbox bars, the same way 001 One More Pump does it. All sizes below
  are in stage pixels.
- **Supported windows:** 1024×576 and up, from 16:10 to 21:9, up to 4K.
- **Small or tall windows:** if the window is under 1024 px wide, or taller than it is wide, a card says "Stay or
  Switch is made for a PC window, 1024 px wide or more." It has one button, **Play anyway**, which keeps the scaled
  stage.
- **No phone or touch layout.** The v1 44 px phone rule is dropped. Click targets are at least 32 px; the doors and
  podium buttons are much bigger.
- **Lab chip:** the full-width lab-bar becomes 001's compact lab chip, top-left: a "← Lab" back link plus the
  `lab-status` badge, still in sync with the registry. `tools/check-lab.mjs` only needs the status badge.

### The screen

```
+----------------------------------------------------------------------------------+
| [← Lab · exploring]         ✦ GOAT OR GLORY! ✦ (marquee)        Round 5/8  [♪][?] |
|                                                                                  |
|  ┌tally┐     ┌─────┐   ┌─────┐   ┌─────┐                  (host billboard)       |
|  │ST│SW│     │ Red │   │Gold │   │Teal │                       Buddy             |
|  └──────┘     │  1  │   │ ×4  │   │goat │                                         |
|              ~~~~~ dark stage floor, pools of spotlight ~~~~~                    |
|   ◖ ◗  ◖ ◗  (Dot)  ◖ ◗   front-row audience silhouettes   ◖ ◗  ◖ ◗               |
|         ┌──────────────────── your podium ────────────────────┐                  |
|         │ [charm][charm]   (STAY ×4)  $60 / $100  (SWITCH 🔥×1.5) │              |
+----------------------------------------------------------------------------------+
```

#### Always visible: 3 HUD items (plus the lab chip)

1. **Winnings / target:** a flip-digit display on the front of the podium, "$60 / $100". In the shop it shows
   "Cash $55" instead.
2. **Round:** a small lit sign at the top right, "Round 5/8".
3. **Menu:** two small icons in the top-right corner, Settings (a gear; holds the Sound toggle) and ?.

Everything else that is always there belongs to the **scene**, not the HUD:
- the marquee sign,
- the doors, each with its colour and a small keycap number on its frame,
- the host,
- the podium with its charm objects,
- the tally board (tick marks only),
- the audience silhouettes.

#### Appears only during a phase

| Phase | Appears | Gone when |
|---|---|---|
| Episode intro | Card: host portrait, rule text, prize per round, target | Continue |
| Round 1 of the first run | One-time hint under the doors: "Hover anything for details (keyboard: Tab or I)" | The first tooltip is shown, or after 10 s |
| Pick | Caption "Pick a door"; Gold Star on its door; a warm outline on the hovered or focused door | A door is picked |
| After the pick | "Your pick": a warm key light on your door plus a small brass plate; the Peephole inset on Red | End of round |
| Host opens | The opened door with its goat, lit cold | End of round |
| **Decision** | The host's speech bubble (neutral line or Celeste's tease); the sweetener tag on your door; Dot's sign; the **STAY and SWITCH buttons lit**, with their multipliers. Outside this phase the buttons are dark, flush with the podium and do nothing. | Stay or Switch is chosen |
| Reveal | Money flying to the podium display; the Petting Zoo coin; the caption "Switch would have won" / "Stay would have won" | After 1.5 s, or Continue |
| Recap / Champion / Cancelled | Cards, as in v1. The end screen keeps the Round log (collapsed). | Continue |
| Shop | The prop table scene (see Shop scene) | Leave |

#### Behind hover or focus (tooltips)

| Object | Tooltip |
|---|---|
| Each door | Its colour and key, plus every tag on it explained: "Your pick"; "Sweetener: if you stay and win, the prize pays ×4 ($80)"; "Gold Star: a prize behind this door pays ×3"; "Peephole: you saw a goat in here". Never a hint about hidden contents. |
| Host | Name and rule text (as in the Hosts table) |
| Each charm on the podium | Name, card text and live state, for example "Streak: your next Switch win pays ×1.5" |
| Dot (with Plant in the Audience) | "Cousin Dot. She's usually right." |
| STAY / SWITCH buttons | What the button does and what it pays now, in money, never in odds: "Keep the Gold door. A win pays $20 × 4 = $80." |
| Podium display | "This episode: $60 of $100. Cash to spend: $85. Run total: $95." |
| Round sign | "Episode 2 of 3 · Host: Buddy Brightwell · Prize $20 a round · Target $100" |
| Tally board | "This episode: Stay would have won 2, Switch 5. You won 4 of 7." |

Tooltip rules:
- **Timing:** a tooltip appears 150 ms after hover starts and hides when the pointer leaves.
- **Placement:** beside the object. It never covers the decision signals listed below or the two podium buttons.
- **Content:** text only, built from public state with `textContent`. It never shows odds.
- **Nothing needed for a decision exists only in a tooltip.**

#### Signals stay visible without hovering

The player decides from these, so in the decision phase they are **drawn in the scene**, with the mouse off the
stage and nothing focused. Only their **explanations** move to hover.

| Signal | How it shows in the scene |
|---|---|
| Your pick | Warm key light and brass plate on your door |
| Opened goat doors | Open leaf, goat lit cold |
| Sweetener | "×4" or "×1.5" tag hung on your door, **and** the same multiplier on the STAY button |
| Hot Streak | Flame plus "×1.5" or "×2" on the SWITCH button |
| Gold Star | Star with "×3" on its door |
| Peephole result | Goat or trophy icon in the keyhole inset on the Red door |
| Celeste's tease | Her lean-in pose toward your door, plus an "Are you sure?" bubble in its own style (magenta, bold, slight shake). Her neutral bubble is plain cream. The two are distinguishable at a glance. |
| Dot's sign | A white placard reading **STAY** or **SWITCH**, raised above the front row |

The text in these signals is at least 20 px at 1280×720.

### Keyboard access to info

- **Tab / Shift+Tab** move focus in this order: doors (left to right), STAY, SWITCH (only while lit), charms, host,
  Dot, tally board, round sign, podium display, Settings, ?. Every focusable object has a visible focus ring. Focus
  shows the same tooltip as hover.
- **I / Shift+I** move the tooltip to the next or previous object in the same order without picking anything.
  **Esc** hides it.
- Game keys are unchanged (see Controls). Each object has an `aria-label`, and its tooltip is linked with
  `aria-describedby`.

### 3D approach: CSS 3D transforms (recommended)

There are two options. Recommendation: **CSS 3D transforms on the existing DOM and SVG.**

| | CSS 3D on the DOM (**recommended**) | three.js, vendored (MIT, no CDN) |
|---|---|---|
| Runs from `file://` | Yes | No. ES modules need the local server, and the lab home page opened from disk can't launch it. |
| Hover and focus | Native DOM events, `tabindex` and focus rings; tooltips anchored with `getBoundingClientRect` | Raycasting, plus a parallel invisible DOM layer for keyboard focus and screen readers |
| Reuse of the v1 build | Keeps `resolvePick()`, `DATA`, `?dev`, the Round log and the SVG figures; only the render layer and CSS change | New render layer and scene graph; the SVG art has to become textures |
| Weight | 0 KB added | About 0.7 MB of vendored module for the core alone |
| Thumbnail capture (headless Chrome/Edge) | Renders like any page | Needs WebGL in headless mode (software GL); a risk to check |
| Look | Flat planes in perspective; light is painted with gradients | Real lights and shadows; closer to Buckshot Roulette |

**Why CSS 3D:** the user asked for **simpler and readable**, and the question is about reading decisions. The mood
that defines Buckshot Roulette and Clover Pit comes from three things: darkness, pools of light, and a fixed
first-person camera on a small set. CSS planes in perspective with painted light deliver all three. Real shading
and meshes add little here, and they cost a rewrite, a server requirement and a harder tooltip and focus story.
If playtests say the look is what holds the game back, three.js is the v3 step, and the logic carries over
unchanged.

#### The set

- **Camera.** You are the contestant, standing at your podium and looking slightly up at the stage. The camera is
  fixed: `perspective` about 1100 px on the scene root, with the perspective origin at about 50% 35%. Camera
  movement is applied as a transform on a single "camera" wrapper, in three cases only:
  - **Idle sway:** ±0.5° over 10 s, a slow sine.
  - **Reveal push-in:** a 6% dolly toward your final door over 0.8 s, easing back at the next round.
  - **Shop:** a slow pan to the prop table.

  The camera never moves on its own toward any door before the decision. Under `prefers-reduced-motion`, there is
  no sway and no dolly.
- **Lighting mood.** A dim studio:
  - **Palette:** near-black plum `#120a14` and dark boards; a warm tungsten key `#f2b35a` on your door and on the
    podium; a cold cyan `#5ad1d1` rim on opened doors.
  - **Lights:** soft spotlight cones and floor pools made with radial gradients (`mix-blend-mode: screen`), and a
    heavy vignette.
  - **Marquee:** bulbs glow, with a slow chase only between rounds.
  - **Grain:** optional low-opacity film grain, as one static SVG noise layer that never animates.
  - **Door colours:** desaturated (brick red, old gold, dusty teal, plum violet), so the lit signals pop.
- **Stage.** A floor plane (`rotateX` about 70°) with dark glossy boards. The back wall is dim plum with a faint
  sunburst. The doors stand at the back of the floor in a row. The tally chalkboard stands on the left wing.
- **Doors.** Each door is a box:
  - a front frame, with the keycap number on the header;
  - a door **leaf** hinged on its left edge (`transform-origin: left`), with a thin side face for thickness;
  - a shallow recessed room behind it, holding the goat or trophy.

  To open, the leaf turns to `rotateY(-105deg)` in 0.9 s, ease-out, with a 3° overshoot. The same timing is used for
  the host's door and the reveal. Under reduced motion, the door snaps open.
- **Host, goats, trophy, Dot.** These are **billboard sprites**: the existing flat SVG figures, standing upright on
  the floor and always facing the camera, each with a soft shadow ellipse. The host slides along the floor with a
  small walk bob. Celeste's tease is a separate lean-in pose. Billboards keep the v1 art, stay crisp and stay
  readable. Meshes are not needed.
- **Audience.** About 8 dark head-and-shoulders silhouettes along the bottom edge, between the stage and the podium,
  slightly out of focus. Dot is one of them and raises her placard into the light.
- **Podium.** The foreground at the bottom centre: a wooden lectern with a brass trim, with its top seen at an
  angle. On it:
  - **Charms** as small objects: a brass keyhole plate (Peephole), a tiny violet door model (Extra Door), a
    matchbox with a flame (Hot Streak), a goat bell (Petting Zoo), a front-row ticket stub (Plant in the Audience)
    and a gold star pin (Gold Star).
  - **Two big round push buttons**, STAY (left, warm) and SWITCH (right, teal), each with a lit multiplier window.
  - The flip-digit **display** on the front edge.

#### Shop scene

Between episodes the camera pans to a **backstage prop table**:
- **Offers:** three charm objects on small velvet stands, each with a paper price tag that shows the price.
  - **Hover:** name, card text and "Click to buy".
  - **Can't afford:** the object is dimmed and its tag reads "Need $X more".
  - **Buy:** click it (or press 1 to 3) and it slides onto your podium.
- **Next episode:** a poster on the wall shows the host portrait and "Episode 3 · $50 a round · Target $300".
  Hover over it for the rule text.
- **Leave:** a stage door with a lit **ON AIR** sign. Click it, or press Enter or L.
- **Cash:** the podium display shows your cash.

No cards are laid flat over the scene.

#### Originality (unchanged rules)

- Nothing from the real TV show the puzzle comes from: no curtains, no numbered stage curtains, no costumed trading
  floor.
- None of its names, branding or catchphrases: no "Monty", "Zonk", "Let's make a deal", or "Door number ..."
  lines. Doors are named by colour.
- No Asian settings, names or motifs.
- Buckshot Roulette and Clover Pit are references for **mood only**. Copy none of their assets, characters,
  layouts or UI.

### What changes from the v1 build

- **Page:** the flowing page becomes the fixed 1280×720 scaled stage. The phone media queries go, and the lab-bar
  becomes the lab chip.
- **Scene:** the flat set becomes the CSS 3D stage, with the doors as boxes and the SVG figures as billboards.
- **HUD:**
  - The banner and scoreboard become the round sign and the podium display.
  - The charm row becomes podium objects.
  - The tally chips become the chalkboard prop.
  - The bottom buttons become the podium push buttons.
- **Shop:** the overlay card becomes the backstage prop table.
- **Info:** charm and host text moves from always-on cards into tooltips, with hover, focus and the I key.
- **Thumbnail:** a new scene (below).
- **Unchanged:** `resolvePick()`, `DATA`, all odds, `?dev` with its simulator, `?seed`, the Round log, the save
  key, the sound toggle, and How to play (its text gains the hover line).

## What we fake

- **3D:** there is no 3D engine. The depth is CSS `perspective` and `preserve-3d` planes. The doors are boxes made
  of a few planes. Light, shadow and fog are painted gradients and a vignette.
- **Figures:** hosts, goats, trophy and Dot are flat SVG billboards, 8–12 shapes each, reused from v1. They have no
  walk cycles beyond a bob and one alternate pose for Celeste.
- **Art:** everything is drawn in code. No image files, no web fonts, no network requests, no vendored library.
- **Sound:** optional tiny WebAudio ticks (door creak, drum-tick, ding, bleat) behind the Sound toggle in Settings. Off is fine.
- **Hosts:** no AI. Each host is a fixed rule plus one or two lines.
- **Audience:** static silhouettes. Only Dot moves, and only with her charm.
- **Balance:** first pass, kept in one `DATA` object (episodes, prizes, targets, sweeteners, charm prices,
  Celeste's bluff rate, Dot's accuracy).
- **Save:** local to one browser (the run in progress and the best result). No accounts, no sync.

## Success criteria

Observers log each decision from the **Round log** on the end screen (behind the clipboard button in v3; see
Stack): the signals shown, the choice, and the result. Playtests are run on a PC. For v3, at least 5 testers must
be new to the game (they have not seen v1 or v2) and get no explanation before playing.

1. **Reasons, not guesses:** asked "why?" right after a call (spot-checked 3 times per episode), at least 4 of 5
   testers name something on screen (a tag, Celeste's tease, the peek, Dot's sign, the star, the tally) in most of
   their answers.
2. **Learning the core:** at the end of episode 1, at least 3 of 5 testers who did not know the puzzle say that
   switching wins more often against Buddy. In episode 2, in plain rounds (no sweetener and no information charm
   signal), testers Switch at least 80% of the time (from the Round log).
3. **Finding Stay:** after episode 1, testers Stay in at least 60% of ×4-sweetener rounds and Celeste-tease
   rounds. They Switch in at least 60% of ×1.5-sweetener rounds and no-tease Celeste rounds (from the Round log,
   across all testers).
4. **Reading the tricky host:** by round 4 of episode 3, at least 3 of 5 testers can explain Celeste's tease in
   their own words ("when she asks if I'm sure, I'm probably on the prize").
5. **Readable charms:** after buying a charm, at least 4 of 5 testers can say, before their next call, whether it
   makes Stay or Switch more attractive in the round in front of them.
6. **Beating the odds:** asked after the run "Were you reading the odds or guessing?", at least 3 of 5 answer
   reading (mostly or fully). At least 3 of 5 say they got better at it during the run.
7. **Tension:** asked after the run, at least 4 of 5 testers name a specific round they remember (for example
   staying on ×4, a tease they didn't trust, or a Hot Streak they risked).
8. **Stakes and length:** across 5 or more first-time runs, at least one is cancelled and at least one reaches
   Champion! A full run takes 8–12 minutes.
9. **Simplicity (v2: desktop):** every round is exactly one door click (or key 1–4), then Stay or Switch, and
   nothing else. There is no slider, number entry or "choose an amount" anywhere, including the shop. The game is
   fully playable with the **mouse alone** and with the **keyboard alone**, in desktop Chrome, Edge and Firefox,
   in windows from 1024×576 to 1920×1080 (4 doors included). Below 1024 px wide, the "Best on a PC" note appears.
10. **Odds are honest (QA):** the `?dev` simulator, run with 3,000 rounds per configuration, matches every Stay and
    Switch rate in the Hosts and Charms tables within ±3 percentage points. Buddy's door choice, timing and
    animation do not depend on where the prize is, and neither do the camera, lighting or tooltips. The sweetener
    schedule does not depend on the prize. No percentages or "N in M" odds appear anywhere in the player UI,
    including tooltips.
11. **Original and clean (QA):** none of the banned names, catchphrases or set pieces appear (see Originality).
    The page makes no network requests and loads no image files. The only `localStorage` keys are
    `prototype-lab:003-stay-or-switch:best` and `prototype-lab:003-stay-or-switch:save-v1`. No console errors in light or dark scheme.
12. **Hover found unaided (v2):** without the observer mentioning it, at least 4 of 5 testers open a tooltip (by
    hover, Tab or I) during episode 1. At least 3 of 5 open a host or charm tooltip before their first call against
    Celeste.
13. **Minimal screen (v2, v3, QA):** during a round, at most **3 HUD items** are always visible (the `$60 / $100`
    display, the `5/8` round sign with its episode bulbs, the Settings and ? icons), plus the lab chip. Everything else
    is part of the stage scene or appears only in its phase. In every decision phase, with the mouse off the stage
    and nothing focused, every signal in "Signals stay visible without hovering" (as restyled in v3) is on screen.
14. **Look (v2, v3):** shown the v1 and v2 thumbnails side by side, at least 4 of 5 testers say v2 is easier or
    more fun to read. Shown v2 and v3 side by side, at least 3 of 5 say v3 is as easy or easier to read. Criteria 1
    and 3 still pass on v3.
15. **Stay and Switch without labels (v3):** in their first round, at least 4 of 5 new testers make a call within
    30 s of the buttons lighting without asking what the buttons do. Asked right after that first reveal "What did
    the button you pressed do?", at least 4 of 5 answer correctly (kept my door / took the other door). Across
    episode 1, no tester says they pressed the wrong button by mistake more than once.
16. **No words at rest (v3, QA):** in every phase (title, episode opening and ending, pick, decide, reveal, shop,
    run end), with the mouse off the stage, nothing focused and no panel open, the game stage shows **0 words**
    (a word = 2 or more letters in a row). Only numbers with `$`, `×`, `/`, single keycap characters and icons
    appear. Allowed exceptions: the lab chip, the `?dev` panel, the "Best on a PC" note, the first-round "Hover for
    details" hint, and the one-word floaters, each gone within 2 s. The How to play panel has at most 12 words.
17. **Episode result read without words (v3):** right after each episode ending, at least 4 of 5 testers can say
    whether they passed the target, before they see the shop or the run end.

## Out of scope

- Active items, a third button, "lock a door for later", choosing amounts, sliders, number entry.
- More than 2 hosts or 6 charms, charm rarities, synergies designed on purpose, reroll, selling, slot limits.
- Endless mode, meta-progression, unlocks, several save slots, difficulty settings, a tutorial beyond the How to play
  picture strip and the one-time hover hint.
- **(v3)** Any words on the stage at rest: story or recap cards, captions, labelled signs or buttons, spoken lines
  in bubbles. Also out: charm rarities shown in the shop, and new rules text anywhere except tooltips.
- Showing odds or percentages to the player, or any odds meter.
- Any hold, charge, timing or "stop it" input, and anything like 001's hold-until-it-pops loop.
- **(v2)** A phone, tablet or portrait layout, touch controls, and v1's 375 px target. Small windows get only the
  "Best on a PC" note.
- **(v2)** Real 3D: WebGL, three.js or any 3D library, 3D models, real-time lights and shadows, and camera control
  by the player. Depth is faked with CSS 3D transforms.
- Image files, web fonts, music, voice, localisation, accounts, leaderboards, multiplayer.
- Balance beyond a first pass.
- Anything from the real TV show the puzzle comes from (name, host, catchphrases, set), and any Asian setting,
  names or motifs.

## Stack

Plain HTML/CSS/JS in the existing files, with no build step and no libraries. v2 changes only the render layer and
CSS:
- a fixed 1280×720 stage, scaled to the window;
- the scene built with CSS `perspective` / `transform-style: preserve-3d`;
- doors as plane boxes;
- the v1 inline **SVG** figures reused as billboards;
- tooltips as one DOM element, positioned from `getBoundingClientRect()` of the hovered or focused object.

Swap the lab-bar for 001's compact lab chip (back link plus `lab-status` badge). Include `../../assets/lab-capture.js`
last.

Playtest and QA helpers (unchanged; needed for criteria 3 and 10):
- `?seed=N` gives a seeded random number generator.
- `?dev` adds a panel:
  - jump to an episode,
  - grant cash or any charm,
  - force the prize door, a sweetener, Celeste's tease or Dot's sign,
  - **simulate**: pick a host and a set of charms, run N rounds with "always Stay" and "always Switch", and show
    the win rates split by signal (tease or no tease, sign, peek outcome, star position).
- **v2:** the dev panel opens over the stage and is not counted in the HUD limit.
- **v3:** only the render layer, CSS and on-screen strings change. Tooltip strings, `aria-label`s and the `#sr`
  line keep their full sentences. No new files, libraries or image files; glyphs and emblem are inline SVG.
- **Round log** on the end screen (collapsed by default): one line per round with the episode and round, the
  signals shown, the choice, the result and the amount won.

Questions for `prototype-builder`:
- Does `getBoundingClientRect()` on objects inside the scaled, `preserve-3d` stage place tooltips correctly in
  Chrome, Edge and Firefox? Firefox has had `preserve-3d` quirks. If one breaks, flatten that branch.
- Do the door leaves open inside the scaled stage without flicker or z-fighting against the recessed room?
- Does `node tools/capture-thumbnail.mjs 003-stay-or-switch` render the 3D stage correctly in headless mode?
- Can Celeste's lean-in pose be a second version of her existing SVG figure, rather than new art?
- Does the stage hold 60 fps on a mid-range laptop with the vignette, light gradients and static grain layer? If
  not, drop the grain first.
- **(v3)** Do the four door colours stay distinguishable as thin button rims on the dim podium, including under
  red-green colour blindness? The glyph is the primary cue; if a rim is unreadable, widen it rather than add text.
- **(v3)** Can the stay and swap glyphs be one SVG `<symbol>` each, reused on the buttons, Dot's placard, the
  tally headers and the help strip?
- **(v3)** Can the episode opening and ending run on the existing card timing and input guards (250 ms click
  guard, no Enter auto-repeat), so a held key cannot skip them?

## Proposed registry entry

```js
{
  id: "003-stay-or-switch",
  title: "Stay or Switch",
  description: "Three-door game show roguelite: can Stay or Switch, plus charms and hosts that bend the famous 2-in-3 odds, give readable, tense calls?",
  status: "exploring",
  tags: ["game", "roguelite", "luck-manipulation", "two-button", "probability"],
  author: "xcviixix-rei",
  created: "2026-12-10",
}
```

Add `thumbnail: "thumbnail.webp"` once the thumbnail is captured. Optional v2 tag: `"pc"`.

## Thumbnail

Run `node tools/capture-thumbnail.mjs 003-stay-or-switch`, or open the page with `?capture`. Then add
`thumbnail: "thumbnail.webp"` to the registry entry.

`window.labCapture.prepare()` in `main.js` sets up a fixed scene with no randomness: **Episode 2, Round 5/8, Buddy
hosting, prize $20**, in the **3D stage**.
- **Camera:** at rest, with no sway.
- **Doors:** you picked the Gold (middle) door. It is under the warm key light, with its "Your pick" plate and a
  hanging **×4** sweetener tag. Buddy has just opened the Teal (right) door: the leaf is swung open and a goat
  stands in the cold light. The Red door is still closed.
- **Host:** Buddy's billboard stands beside the open Teal door. **v3:** no speech bubble.
- **Podium (foreground):**
  - Stay (×4) and Switch (flame ×1.5) are both lit. **v3:** glyphs instead of words; Stay's rim is gold (your
    door), Switch's rim is brick red (the Red door); `A` and `D` keycaps lit.
  - The matchbox (Hot Streak) and goat bell (Petting Zoo) stand on the podium.
  - The display reads **$60 / $100**.
- **Around the set:** the round sign reads "Round 5/8" (**v3:** `5/8` with bulb 1 gold, bulb 2 lit), and the tally
  chalkboard has a few ticks (**v3:** glyph headers).
- **Must be visible:** the marquee (**v3:** the emblem), the vignette and the spotlight pools. **v3:** no words on
  the stage.
- **Not visible:** no tooltip is open, and no animation is in flight.

## Build notes

Choices made while building where the brief left room:

- **Hot Streak:** the first Switch win pays normally and starts the streak. The Switch button shows the multiplier
  (x1.5, then x2) only while a streak is running. The streak carries across episodes and resets only on a losing Switch.
- **Sweetener schedule:** two different rounds from 2 to 8, one x1.5 and one x4, drawn when the episode starts.
  Round 1 never has one.
- **Gold Star:** x3 applies to whichever door wins if it is the star door. A star on a door the host opens never pays.
- **Petting Zoo:** pays a quarter of the prize, so amounts like $2.50 appear.
- **Resolve first, animate later:** `resolvePick()` decides the host's doors, the tease, Dot's sign and the peek once,
  right after the pick. The animation code only reads that public state. The prize is never written into the DOM
  before its door opens.
- **CSS 3D stage:** a fixed 1280x720 stage scaled to fit. Layers sit at different depths under one perspective;
  doors are hinged leaves, people are flat SVG billboards, lighting is painted gradients. No WebGL, no images.
- **Tooltips:** one tooltip element, shown after 150 ms of hover or at once on keyboard focus. Tab order is doors,
  STAY, SWITCH (while lit), charms, host, Dot, tally, round sign, scoreboard, Settings, ?. I / Shift+I step through
  them, Esc hides one. Tooltips never show odds or prize-dependent info and avoid covering lit signals.
- **No bias at decision time:** focus stays on the stage, not on STAY or SWITCH. Both podium buttons light together.
- **PC note:** narrower than 1024 px or portrait windows get a "Best on a PC" card with "Play anyway".
- **Dev panel extras:** a collapsed panel at the bottom right (`?dev` only) with "Fast animations" and
  `window.labDev` (simulate, state, forces). The simulator picks a random door each round.
- **Tally board:** chalk ticks only, one per round; circled if you won it. Counts are in its tooltip.
- **Thumbnail:** `?capture` builds the scene from fixed state (Episode 2, round 5, Buddy, Hot Streak and Petting
  Zoo owned); no tooltip or animation in flight.

**v3 build notes (no text on screen):**

- **Words:** the only words on the stage are the first-round "Hover for details" hint (with a pointer icon) and the
  one-word floaters ("Renewed!", "Cancelled", "Champion!", "Best!"), each removed after 1.8 s. The caption line, the
  title, intro, recap and end cards are gone; the `#sr` live line keeps every full sentence, and tooltips and
  `aria-label`s are unchanged or longer.
- **Glyphs:** Stay (down arrow onto a bar) and Switch (two opposed arrows) are one inline `<symbol>` each in
  `index.html`, reused by the buttons, Dot's placard, the tally headers and the How to play strip. The show emblem
  (goat head in a star of 12 bulbs) is built in `main.js`; its bulbs drive the chase, go-out and gold states.
- **Buttons:** the rim is the colour of the door the button gives you (public state only, set when they light). Hover
  or focus outlines that door. `A` and `D` keycaps sit under the buttons.
- **Run flow:** phases `title`, `intro`, `ending` and `end` are in-scene (no cards). They continue by the pulsing
  play lamp, a click on the stage, or Enter or Space. The same guards apply as before: held-key repeat is blocked, and
  a gate ignores Continue for 250 ms after each phase starts (700 ms for the episode ending, so its result is seen).
  The shop keeps its 1200 ms guard. Focus stays on the stage and never lands on Stay or Switch at the decision.
- **Run end:** the play-again and round-log icon buttons take the place of Stay and Switch. The round log, How to
  play and Settings are the only `openCard` panels (all on demand, closed by Esc, the backdrop or the close button).
- **Tally "?":** in episode 3, a tick from a round where Celeste teased gets a chalk "?" (display only).
- **v3 fix round:** the tally board is narrower and moved left, the camera push is 1.03 and is dropped at the episode ending, so the board is never covered or cut off. Buttons have a dark gap ring between face and door-colour rim. Dot's and Celeste's tooltips and aria-labels carry the public sign or tease in the decide phase. `.word` floaters and the host's walking bob are cleared on phase reset, and the run end gates Continue for 700 ms. The title is darker (overlay 0.84) in every case. Stay and Switch have `aria-keyshortcuts`.
- **Auto-save (v1):** `{ v, savedAt, state }` under `prototype-lab:003-stay-or-switch:save-v1`, written only at commit
  points: round start, after the pick (resolved state, stored as the decision), after the host opens a door, at the
  Stay or Switch press (the whole outcome, with winnings, tally, streak, log and result together, is committed as
  phase `next` before the reveal animation; the live display and tally apply it later), at the episode ending, on
  entering the shop and after each purchase. `pagehide` and `visibilitychange` re-write the last committed snapshot string, never live state.
  It holds the hidden prize door, tease and sign, the 32-bit PRNG state (`makeRng` now has `get`/`set`), the sweetener
  schedule, chips with tease marks, the shop stock and the log. Resume rebuilds the scene from public state with
  animation off: pick (fresh round), decide (pick, open doors, tags, "?" bubble, Dot's sign), next (result state and
  lamp), ending (result display and lamp), shop (same stock and purchases). A wrong version, corrupt or implausible save
  is discarded. Load, write and clear are all no-ops in dev, seed and capture modes. A resumed result ignores Continue for
  700 ms.
- **Settings panel:** the gear replaces the Sound icon, so the HUD stays at 3 items. Delete save collects this
  prototype's keys, removes them, cancels pending animation steps and drops the in-memory snapshot, so a later
  `pagehide` cannot write the old run back. Delete ignores the first 700 ms and sits away from the Delete save button, so a double
  click cannot confirm it. If another tab deletes the save, this tab drops its snapshot too. Both answer buttons are linked to the question with `aria-describedby`.
- **Dev:** `?dev` gains a "Round log" button. The simulator, `labDev` and the forces are unchanged.

## How to run

Open `index.html` in a browser, or visit it from the lab home page. No server or build step is needed: v2 stays
plain HTML/CSS/JS and still runs from `file://`.
- **Window:** use a desktop browser window at least 1024×576. The game is designed at 1280×720 and scales to fit.
- **Dev:** add `?dev` for the playtest panel and `?seed=N` for a repeatable run.

## Findings

- _To fill in from playtests: did non-experts discover that switching pays; Stay and Switch rates in ×4, ×1.5,
  tease and plain rounds; which charms testers could explain; rounds they remember; run length; cancel rate per
  episode. v2: when testers first opened a tooltip, any decision signal they missed, and v1 vs v2 look preference.
  v3: first-call time and wrong-button mistakes, whether testers read episode results, whether they found
  Celeste's rule without the intro card, and v2 vs v3 look preference._

## Next steps

- Keep / kill / fold into something else?
