# User Guide

A complete walkthrough of PointCalc 2.0, from an empty workspace to exported result
graphics. বাংলা নির্দেশিকা শেষে আছে — [বাংলা গাইড](#বাংলা-গাইড).

---

## 1. The workspace

Open **Workspace** from the left rail (desktop) or the bottom bar (mobile).

- **New tournament** — name is required, everything else can change later.
- **Recent tournaments** — every project is stored in this browser. Open, duplicate,
  export a backup or delete from the card buttons.
- **Load sample tournament** — creates a demo tournament with 8 teams and 3 matches so
  you can explore calculations and graphics immediately.
- **Import backup** — restores a `.json` backup exported from any device.

Projects are **local to this browser and device**. Use Workspace → Export backup, or
Export Center → Full backup, to move them.

---

## 2. Organization profile

**Organization** holds the branding used by every generated graphic:

| Field | Where it appears |
| --- | --- |
| Organization name, logo | Table header, banners, MVP graphics |
| Organizer / producer | Table header credit line, footers |
| Tournament name, subtitle, season, edition | Table headings, banner headlines |
| Social links, contact | Banner footers, table footers |
| Primary / secondary colour | Table accents, banner gradients, sticker highlights |
| Watermark text or image | Faint watermark across generated tables |

**Save as default** stores the current branding so new tournaments start with it.

---

## 3. Teams

Paste the whole roster into the text area, one team per line:

```
NIGHTFALL
DARK X
REX ESPORTS
SHADOW JOD
```

Blank lines and duplicates are reported as you type and skipped on import. Each team
receives a permanent internal ID — renaming a team never breaks its results.

Per team you can:

- rename (pencil),
- add alternate spellings (link icon) such as `NIGHTFALL FF`,
- upload a logo (image icon),
- reorder (arrows),
- delete (trash — also removes that team's results).

**Team name matching** scans your team names, alternate spellings and any unmatched names
from pasted results, and proposes pairs that look like the same team. Nothing is merged
until you press **Merge**, and **Keep separate** hides a suggestion you disagree with.

---

## 4. Matches and results

1. **Add match** creates `Match 01`, `Match 02`, … Rename them freely (`Final Match`, `M3`).
2. Enter results per team: **position**, **kills**, **bonus**, **penalty**. The total
   updates as you type.
3. Mark a match **Completed** when it is final (the movement arrows compare against the
   standings before the most recent completed match).
4. Notes hold map, lobby or caster details.

Helpers:

- **Fill all** — inserts every team with sequential positions, ready for editing.
- **Paste results** — parses lines like `1 NIGHTFALL 14`, shows a confirmation table with
  team matching, and applies only what you approve.
- **Duplicate match** — copies results into a new pending match.
- **Clear results** — empties the match without deleting it.

Kill value and placement points come from the scoring engine (next section); a team with
no result simply scores zero and is marked "no result".

---

## 5. Scoring engine

Open **Standings** and scroll to **Point Calculation Engine**.

```
Match points = placement + (kills × kill value) + bonus − penalty
```

- **Points per kill** — any value, including decimals.
- **Placement points** — one editable number per finishing position, up to the maximum
  teams setting. The built-in table (12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0) is an example,
  not a rule.
- **Maximum teams scored** — positions beyond this score zero.
- **Tie-breaking priority** — total points always ranks first; reorder kills, placement
  points, first-place finishes and second-place finishes with the arrows. Teams level on
  every criterion share the same rank (1, 1, 3).
- **Presets** — save the current configuration under a name, load it in another tournament,
  or reset to the built-in example.

Every change recalculates standings, tables, statistics and graphics instantly.

---

## 6. Standings

- **Podium** cards for the top three.
- **Statistics**: best team, highest kills, most consistent team (lowest spread of
  finishing positions, minimum two matches), average points, completed matches, highest
  single-match score.
- **Overall** table: rank with movement, played, per-match points, kills, placement,
  bonus, penalty and total.
- **By match** table: finishing order and points for one match.
- The **info** button on a row explains exactly which criterion placed it there.
- **Export CSV** writes a spreadsheet-ready file (UTF-8 with BOM so Bangla names open
  correctly).

---

## 7. Table Studio

The centrepiece for result graphics.

1. Pick a **table type**: complete leaderboard, final standings, single match, multi-match
   range, top 3/5/10, selected teams, group, qualification or elimination.
2. Choose **rows shown** and a **canvas size** (16:9, 4:5, 1:1, 9:16).
3. Pick a **template** — four are free, six are premium (see section 10).
4. Fine-tune accent colour, heading, footer, watermark position, logos, uppercase names
   and the position badge style.
5. **Columns**: show/hide, rename, reorder. `Kills` adds match-wise kill columns.
6. Export **PNG**, **JPG** or **PDF**.

The preview is rendered from live data at full resolution; exports scale with the
Settings → Export scale value (1×–4×).

---

## 8. MVP & Sticker Studio

1. Choose the award category (MVP, BOOYAH, champion, runner-up, top fragger, most kills,
   1st/2nd/3rd, qualified, eliminated).
2. Choose how the candidate is selected: highest kills, highest match points, highest
   overall points, or organizer choice.
3. Pick the match scope (overall or one match). Tied candidates are flagged so you can
   choose manually.
4. Add an optional player name and photo.
5. Export the award graphic, or **Open in Graphics Studio** for full layout control.

The sticker library holds 11 original vector badges. Click any badge to place it in the
Graphics Studio canvas.

---

## 9. Graphics Studio

A layered editor bound to your tournament data.

- **Presets** (left panel) generate a starting design for announcements, match day,
  results, MVP, BOOYAH, top 3/5, final standings or champion.
- **Add** text, images, shapes, stickers or a live leaderboard element.
- **Drag** on the canvas to move, use the bottom-right handle to resize and the top handle
  to rotate. Arrow keys nudge the selection (Shift = 10 px).
- **Layers** panel: select, hide, lock, reorder (forward/backward), duplicate, delete.
- **Properties** panel edits text content, font, size, colour, alignment, spacing, opacity,
  rotation, exact geometry, and type-specific options.
- **Undo / redo** (also Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z).
- **Background**: gradient colours, grid, diagonal pattern, or your own uploaded artwork.
- **Transparent background** produces a transparent PNG.
- **Save design / Load design** keeps reusable layouts per tournament.
- Export PNG, JPG or PDF.

Text with a data binding (for example the champion team name) is marked in the properties
panel and updates automatically when results change.

---

## 10. Templates and premium access

The **Template Library** lists table templates, banner presets and sticker sets.

- **Free** — usable immediately, no watermark.
- **Premium** — preview visible, lock icon shown, export disabled until unlocked.
- **Temporarily unlocked** — unlocked on this device for a limited time.
- **Premium access** — permanent entitlement from a valid access code.

Unlocking a premium design opens a dialog with two honest paths:

1. **Rewarded ad** — works only when a rewarded-ad provider is configured on the server.
   The unlock is granted after the provider's signed callback is verified server-side.
   If no provider is configured the dialog says so and nothing unlocks.
2. **Premium code** — verified against hashed codes in `server/api/config.php`.

See [CONFIGURATION.md](CONFIGURATION.md) for the provider contract.

---

## 11. AI Assistant

The assistant has two layers:

**Local analysis engine (always available).** It answers questions from your actual data:

- “Calculate the final standings”
- “Show the top five teams”
- “Which team has the highest kills?”
- “Compare match 1 and match 2”
- “Why is the 2nd team ranked second?”
- “Create an MVP announcement”
- “Which team is the most consistent?”

Answers are labelled **Local analysis engine** because no language model is involved.

**Optional AI provider.** When `server/api/config.php` has a key, chat answers come from
the provider with your standings as context, screenshot reading extracts a result table
into an editable confirmation screen, and the design assistant writes layout briefs.

If the provider is not configured, the UI says so plainly, and every calculation still
works. Nothing is ever presented as AI output when it was computed locally.

---

## 12. Export Center

| Output | Contents |
| --- | --- |
| PNG | Current table design, transparent-capable, scaled 1×–4× |
| JPG | Same design with a solid background and adjustable quality |
| PDF | A4 landscape sheet with the high-resolution render |
| CSV standings | Rank, team, played, kills, placement, bonus, penalty, total, per-match points |
| CSV matches | Every result row per match with status |
| JSON project | Complete project (teams, matches, results, settings, branding) |
| Full backup | Versioned payload accepted by Import backup |

Import validates the file and never executes its contents.

---

## 13. Settings

- **General** — language (English/বাংলা), application name, Bangla numerals.
- **Appearance** — dark/light/system, full or reduced motion, heading font for graphics.
- **Scoring & defaults** — default table template, default banner preset, export scale,
  link to the scoring engine.
- **Local data** — storage engine, storage used, project count, back up all projects,
  restore an archive, delete all local projects, reset preferences.
- **About** — version, template/sticker counts, documentation pointers.

Language and theme switching is instant and remembered on this device.

---

## 14. Mobile

The layout is intentionally different on phones, not a shrunken desktop:

- Bottom tab bar for Workspace, Teams, Matches, Standings and **More** (opens the full menu).
- Result entry becomes a compact numeric grid sized for thumbs; inputs use 16px text to
  prevent iOS zoom.
- Tables scroll horizontally inside their own container, never the page.
- Modals become bottom sheets; the graphics editor stacks its panels.
- No horizontal page overflow anywhere.

---

## 15. Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Local storage is full" | Export a backup, delete old projects, retry. |
| Projects missing after clearing browser data | Restore from a JSON backup. |
| AI shows "not configured" | Fill `server/api/config.php` and check `ai.php?action=status`. |
| Rewarded ad unavailable | No provider is configured; use a premium code or ask the site owner. |
| Bangla text looks wrong in a graphic | Keep the bundled `assets/fonts` folder next to the app; it must be reachable. |
| Export downloads a blank image | Add at least one result first; the table needs data. |

---

## বাংলা গাইড

### ১. শুরু

**ওয়ার্কস্পেস** → **নতুন টুর্নামেন্ট** (নাম দিলেই হবে), অথবা **নমুনা টুর্নামেন্ট** লোড করে হিসাব ও গ্রাফিক্স দেখে নিন। সব প্রজেক্ট এই ব্রাউজারেই সংরক্ষিত থাকে — অন্য ডিভাইসে নিতে **ব্যাকআপ এক্সপোর্ট** করুন।

### ২. টিম

**টিম** পাতায় প্রতি লাইনে একটি নাম লিখে **টিম ইমপোর্ট** করুন। ডুপ্লিকেট ও ফাঁকা লাইন স্বয়ংক্রিয়ভাবে বাদ যায়। প্রতিটি টিমের স্থায়ী আইডি থাকে, তাই নাম বদলালেও ফলাফল ঠিক থাকে। বিকল্প বানান (যেমন `NIGHTFALL FF`) যোগ করা যায়; **টিম নাম মিলকরণ** একই টিম মনে হলে প্রস্তাব দেয়, কিন্তু আপনি নিশ্চিত না করলে কিছু একসাথে হয় না।

### ৩. ম্যাচ ও ফলাফল

**ম্যাচ** → **ম্যাচ যোগ করুন**। প্রতি টিমের পজিশন, কিল, বোনাস ও পেনাল্টি লিখুন — মোট পয়েন্ট সাথে সাথে দেখা যায়। `1 NIGHTFALL 14` ধরনের লাইন **ফলাফল পেস্ট** করে একসাথে বসানো যায়। ম্যাচ শেষ হলে **সম্পন্ন** চিহ্নিত করুন।

### ৪. পয়েন্ট হিসাব

সূত্র: **ম্যাচ পয়েন্ট = প্লেসমেন্ট + (কিল × কিল মান) + বোনাস − পেনাল্টি**।

**পয়েন্ট টেবিল** পাতার নিচে কিল মান, প্লেসমেন্ট টেবিল, সর্বোচ্চ টিম সংখ্যা ও টাই ভাঙার অগ্রাধিকার সম্পাদনা করা যায়। প্রিসেট সংরক্ষণ করে অন্য টুর্নামেন্টে ব্যবহার করা যায়। যেকোনো পরিবর্তনে সব টেবিল, পরিসংখ্যান ও গ্রাফিক্স সাথে সাথে হালনাগাদ হয়।

### ৫. টেবিল ও গ্রাফিক্স

**টেবিল স্টুডিও** থেকে টেবিলের ধরন, আকার, টেমপ্লেট, কলাম ও রং বেছে নিয়ে PNG/JPG/PDF এক্সপোর্ট করুন। **গ্রাফিক্স স্টুডিও**-তে টেক্সট, ছবি, স্টিকার ও লিডারবোর্ড লেয়ার বসিয়ে ব্যানার বানান (টেনে সরানো, আকার বদলানো, ঘোরানো, আনডু/রিডু সবই আছে)। **এমভিপি স্টুডিও** থেকে এমভিপি, বুইয়াহ, চ্যাম্পিয়নসহ ১১ ধরনের ব্যাজ তৈরি হয়।

### ৬. ভাষা ও থিম

উপরের ডান কোণে **বাং / EN** বোতামে ভাষা বদলায়, চাঁদ/সূর্য বোতামে ডার্ক-লাইট থিম। পছন্দ এই ডিভাইসে সংরক্ষিত থাকে।

### ৭. প্রিমিয়াম টেমপ্লেট

লক করা টেমপ্লেটের প্রিভিউ দেখা যায়, কিন্তু আনলক ছাড়া এক্সপোর্ট বন্ধ। আনলক হয় যাচাইকৃত রিওয়ার্ডেড বিজ্ঞাপন বা প্রিমিয়াম কোড দিয়ে; শুধু ক্লিক বা টাইমারে কিছু আনলক হয় না।

### ৮. এআই সহকারী

প্রোভাইডার কনফিগার না থাকলেও **লোকাল বিশ্লেষণ ইঞ্জিন** আসল ডেটা থেকে প্রশ্নের উত্তর দেয় (পয়েন্ট টেবিল, শীর্ষ ৫, সর্বোচ্চ কিল, ম্যাচ তুলনা, কেন দ্বিতীয় ইত্যাদি)। প্রোভাইডার থাকলে চ্যাট, স্ক্রিনশট পড়া ও ডিজাইন পরামর্শ চালু হয়।
