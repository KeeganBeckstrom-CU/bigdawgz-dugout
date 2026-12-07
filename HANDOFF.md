# Basepaths — new design: handoff (Nov 24, 2026)

## What this is
- **New app (test copy):** repo `KeeganBeckstrom-CU/bigdawgz-dugout-next` → https://keeganbeckstrom-cu.github.io/bigdawgz-dugout-next/
- **Live app the kids use:** repo `KeeganBeckstrom-CU/bigdawgz-dugout`. **Do not touch it.** The new app will replace it later so players only have to reload.
- Goal: every function of the old app, in the painted-park design. Test copy runs on sample data (`window.DZ_NET=null`, no Supabase).

## Keegan's rules
- Free tools only. Google Flow's free Nano Banana image model is OK (used in his Chrome, project "Nov 23 - 16:58"). No Veo or credits, no paid anything.
- No white backgrounds; images blend into the backdrop.
- Don't enter passwords for him.
- He tests on his phone. Test with Playwright, iPhone 13 emulation, local server: `cd repo && setsid nohup python3 -m http.server 8765 &`
- Commit as Keegan Beckstrom <KeeganBeckstrom-CU@users.noreply.github.com>, push with `git -c push.negotiate=true push -q origin main`.

## How the app is built
- **Park (home screen):** `index.html` + `assets/park.js/.css`. Painted field with signs: Scoreboard, Bullpen, Clubhouse, Homework (center), Museum, Film Room. No bottom bar (removed Nov 30; Locker, Cards, Arcade and Packs are in the Clubhouse).
- **Team app:** `app/index.html` is the old app's whole code (the "engine"), unchanged except `DZ_NET=null` and boot `setTimeout(render,0)` (fixed a crash that broke Coach's View buttons). New look is layered on top by overriding its globals:
  - `assets/app-screens.js/.css` — new Home (today's homework + history lessons), My Card, Coach's View tabs, drill Watch/Do/Send steps, due-date picker (`zDates`).
  - `assets/app-paint.js` — painted icons, sign-in screen, sends lib/finder/prog/play/club/film to the new pages, hash routing (`app/#coach`, `#p3`, `#go=view`, `#a=action`, `#signin`).
  - `assets/app-theme.css` — wood theme for the old engine's screens.
  - `assets/pack-open.js/.css` — pack opening: tap the pack to open; cards deal into side-by-side rows; flip, holo shine.
  - `assets/search.js` — app-wide search (places, games, drills).
  - `assets/profile.js` — reads/writes the signed-in player from the team save `localStorage['dugout12u-v3']`.
- **Bullpen / drill library:** `bullpen/` + `assets/drills/drills.js/.css/data.js` (187 drills). Library home is now the **field map**: tap a spot (mound = Pitching, plate = Hitting, infield, bullpen = Arm Care…) and its drills slide up; Anywhere/Indoors/Backyard/Field filter; finder, Cleary Throwing Program and Skill Paths below.
- **Clubhouse:** `clubhouse/index.html` + `assets/clubroom.js/.css` + art `assets/img/clubhouse-room.webp`. MLB The Show-style room you swipe around; spots: TV = Film Room, arcade = Arcade, whiteboard = Challenges, couch = Head-to-Head, trophy case = Leaderboards, table = Cards, floor cards = Trades, lockers = My Locker. Player card on top.
- **Museum ("Hall of Moments", Keegan's artifact brought in):** `museum/index.html` (+ ~300 images in `museum/img/`), reskinned by `museum/museum-app.css/.js` (app top bar, Back that always works, app bottom bar, accessibility, Space/arrow keys in stories) and `museum/museum-history.js`.
- **12U Road to Cooperstown history lessons:** `assets/history-plan.js` (`window.BPH`) + `assets/moments.js` (100 Moments in history order). Coach sets start date, Cooperstown date, 3 lesson days, quiz day on the museum's **Lessons** tab. 3 lessons/week on different days, quiz at end of week (2 of 3 = a time capsule). Shows on Home. On only for 12U (`bp-hist-on`). Test copy has sample dates Nov 23 2026 → Jul 17 2027.

- **Coach's Calendar (Coach's View → Calendar):** `assets/coach-cal.js/.css`. Opens on the **Week** (Month toggle). Tap a day → sheet with tabs **Practice** (tap time picker: most-used times, every half hour, ±15; saved-place chips; timed blocks with tap-to-edit, ±5 min; quick blocks or library drills; copy plans; "put on team schedule"), **Homework** (sent for that day; focus suggestions; take back), **Schedule** (add game/practice/tournament/etc. to the team schedule `S.sched` with time + saved place; delete). **Season setup**: Development plan (phases), **Saved places** (`S.cal.places` {n, addr}; seeded from places already on the schedule; address adds a Directions link on the schedule), History lessons. Data `S.cal` (+ `S.hist`) rides in `teamDoc`/`teamDocOf`/`applyServer`. Coach-only screen; online, the first coach to edit owns it (client-side lock; `dz_team_save` still lets any coach write). `history-plan.js` uses the app's live team save inside the app. Link: `app/#coach&go=team&a=ct:cal`.

- **Film Room videos as homework:** `assets/film-hw.js`. Each Film Room video is registered as an assignable item `fm_<film id>` (Baseball IQ, always "watch"). Coach assigns from Calendar → a day → Homework ("Or a Film Room video"), from the Assign tab's Quick assign list, or from the Film Room page ("Assign as homework" when signed in as coach → opens today's Homework tab with it picked). Players tap it on Home → video plays in a sheet → "I watched it" checks it off (+10 XP). Watching it on the Film Room page checks it off too.

- **Search finds Film Room videos:** Bullpen search (`assets/drills/drills.js`, with an Assign button for coaches), the app-wide search (`assets/search.js`; coaches' results open the assign screen), and a type-to-search box in the Calendar's Homework tab (drills, app games, videos) and practice add panel (drills). `clubhouse/film.html#<id>` scrolls to and highlights that video.

- **Watch time:** `assets/watch-time.js` (loaded in the app, Bullpen and Film Room). For a signed-in player it hooks every YouTube iframe to the YouTube player API and adds seconds that are actually playing with the page visible to `player.vw[ytId]` (`w` seconds, `mx` furthest second, `d` length, `pl` plays, `dw` per-day seconds, last 60 days). Coach's View → **Watch time** tab: this week / all time, by player (tap for each video, % reached, flags homework videos checked off with under 50% watched) or by video.

- **Due dates + finished:** Calendar homework always has a due date (default 3 days, chips: next day / 2 days / 3 days / end of week / 1 week / pick). Homework stretches across the calendar from its start day to its due day ("day 2 of 4"). Players' Home shows "due Wed · 3 days left" / "due today" / overdue, a green **Finished** list for homework done but still in its window, and a "Finished! … You're finished!" banner when they complete one (end of `assets/app-screens.js`).
- **Deleting in the calendar:** one tap with an **Undo** bar (7 s) for take-back homework, delete game/event, remove a practice block (✕ on each block), clear plan, **Clear day** (plan + that day's events + homework that starts that day), **Clear week** (theme + practice plans), delete phase, delete place. Undo restores the team save and re-sends taken-back homework.
- **Sample data removed (test copy):** `assets/test-clean.js` runs once per device: drops sample homework, shouts and pitch logs dated before Nov 29, 2026 (everything on a brand-new device) and the sample lesson dates; `history-plan.js` no longer makes sample dates. Keeps the GameChanger schedule and the sample players.

- **Film Room library (102 videos):** `assets/film-list.js` is the one list for the app (`FILMS` is refilled from it), the Film Room page, the Bullpen and search. Each film: `[id, title, source, link, why, section, length, flag]`. Added the 50 newest Foolish Baseball and 50 newest Jolly Olive videos (pulled Nov 29, 2026; 4 were already there). Sections: Learn the game, Legends and history, Today's stars, Great teams and wild seasons, Playoffs and World Series, Baseball around the world, Building a team, Rankings and awards, plus **Coach review: grown-up topics** (gambling, the Astros scandal, steroids, a player who got caught), which players never see; the coach can assign them. `clubhouse/film.html` now has search, section chips, Not watched yet, 4 per section with Show all, lengths and inline play. To add videos later: add a line to `film-list.js`.

## Nov 30, 2026 changes (live app)
- **Opening the app** (`assets/launch.js`): the role question (Player / Coach / Parent / Sibling) is only on the **Sign in** screen, then email + password for that role. Any account saved on the phone signs in by itself (last used first, then the others), so tapping things never asks the role. Then then **My teams** opens and you pick the team (never auto-picked). Top of My teams: **Sign in with a different account** (accounts on this phone + "Sign in with a different email"). Park links (`#go=…`) and the same visit go straight into the last team (`localStorage['bp-last']`, `sessionStorage['bp-pick']`), never back to "Who's here?". Park crest → `app/#teams` (My teams).
- **Player view everywhere** (`assets/peek.js` loaded first on every page + `assets/nov30.js`): the coach's Player view is kept for the visit (`sessionStorage['bp-peek']`, `['bp-peek-doc']`), restored when a park link reloads the app, and every page reads the player's copy. Nothing is saved. Gold "Back to Coach" bar on every page.
- **Venmo tracker** (`assets/nov30.js`): Coach's View → Money, top card. "Add a Venmo payment by hand" (player, amount, date, Dues/Fundraising, payer, note). "Update from Venmo" reads a Venmo statement CSV (venmo.com → Statements → Download CSV), incoming money only; coach checks each (player + Dues/Fundraising) before it's added with `dz_money_add`. Payer→player matches and handled Venmo IDs remembered on the phone (`localStorage['bp-venmo']`).
- **Program** tab removed from Coach's View (`assets/app-screens.js`, engine tab list). Bullpen's Cleary Throwing Program is still there.
- Bottom bars: Library/Drills → **Bullpen**, Home → **Homework** (app + museum).
- **Park**: Homework (Player Improvement Plan) is the big chest sign in the middle with a "N to do / All done" badge; Museum and Film Room signs at the bottom corners; the Daily Task timer is gone.
- **Clubhouse**: the whole room fits the screen, no swiping.
- **Museum**: pop-ups (exhibit case, video) open above a story instead of behind it; players no longer see the coach "preview" collection.

## Done in this chat (all pushed, last commit 44a2bef)
Assign uses a due-date picker (no "due in N days"); tap-to-open packs with spread-out cards; Museum on the field + in the app design; museum numbers cleaned up; Space bar pages stories; history lessons + weekly quiz; drill library field map; Clubhouse room.

## Open items / next ideas
- **Before going live:** coach's lesson calendar, players' lesson/quiz progress, and museum capsules live only in each phone's storage. They need to be connected to the team data (Supabase) so the coach's dates reach the kids' phones.
- Swap the new app in for the live one when Keegan says it's ready.
- Other screens not yet redesigned beyond the theme: Scoreboard/schedule, Locker, Coach's View inner tabs, Film Room page.
- NIL note: the cards use real MLB players' names; fine for the team, but selling it would need licenses (MLB + MLBPA) or fictional/BigDawgz players.

## Dec 7, 2026 changes (live app)
- **Sponsor page** `sponsor/index.html`: the 2027 sponsorship levels (from the Drive sheet), email the team, share link, tips for parents. Only the team gmail is shown (no personal emails on the public page).
- `assets/sponsor-card.js` (loads after nov30.js): sponsor card at the top of a parent's Payments and bottom of My Player; `zSponHTML` for Coach's View → **Sponsors**; removes the old app's Families button from the Coach's View tab row.
- **Coach's View tabs** (`assets/app-screens.js`): Players, Homework, Activity, Sponsors, Calendar, Meetings, Playbook, Team. Watch time is a sub-tab of Activity; Masterfile, Money and Families (online only) are sub-tabs of Team. Assign tab removed (`ct:assign` links still open it).
- Playbook renamed **Parent Guide** (tab, button, page title); folder is still `playbook/`.
- Dec 7, 2026: added sponsor/ask/ ("Businesses to ask"): 73 local businesses with address, phone, email, hours, socials, distance from TOCA and a suggested level. Data is assets/sponsor-list.js (window.BD_PROSPECTS), built by merge.py in the project files (bigdawgz-2027/enrich/). Linked from the sponsor page, the parent sponsor cards and Coach's View → Sponsors. Asked/yes/no marks are saved on the phone only (localStorage bd_spon_ask_v1).
- Dec 7, 2026: each business on sponsor/ask/ has a short "what they sell, why they'd sponsor" line (field `why`, from desc.py next to merge.py). Status buttons are Asking / Official Sponsor / Not now; Official Sponsor opens a level picker, then parents get an "Email the coach" note. The team-wide Official Sponsors list is `S.spons` [{n, t, at}] in the team save (teamDoc/teamDocOf/applyServer wrapped in assets/sponsor-card.js); the coach adds/removes in Coach's View → Sponsors (one-tap adds for businesses marked on the coach's phone). sponsor/ask/ reads it from the team app's copy on the phone ('dugout12u-v3').
- Dec 7, 2026 (later): sponsor/ask/ is now the **Sponsor tracker**, shared by the whole team through supabase/basepaths-sponsors.sql (table dg_spon; RPCs dz_spon_get / dz_spon_set / dz_spon_biz). Tabs: To ask / In progress / Secured / Not interested (+ Removed for coaches). Each business is tagged with the family working on it ("Jake's family"); only that family or a coach can change it. Anyone can add a business by name; coaches can remove/restore. Until the SQL is run (or when not signed in), the page saves marks on the phone only and says so. The earlier S.spons team-doc list was dropped.
- Dec 7, 2026: assets/pay-log.js adds a collapsible **Payment log** to Coach's View → Team → Money: every payment by month with totals, Venmo/Cash/Check/Other filter, search, CSV download.
