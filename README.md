# Cleaning Ops

Cleaning Ops runs the daily work of the cleaning crew in a multi-storey office building.
Each day it:

1. works out which rooms are due;
2. hands them out to the cleaners;
3. shows the day's work on a TV board in the building;
4. records who arrived, who left and what was cleaned.

**New here?** Read [A day with the app](#a-day-with-the-app) first.
**Setting it up or changing the code?** Skip to [For developers](#for-developers).

## Contents

- [A day with the app](#a-day-with-the-app)
- [The pages](#the-pages)
- [How rooms are scheduled](#how-rooms-are-scheduled)
- [How work is handed out](#how-work-is-handed-out)
- [The board](#the-board)
- [The TV display](#the-tv-display)
- [Attendance](#attendance)
- [Short-term rental flats](#short-term-rental-flats)
- [For developers](#for-developers)

## A day with the app

The working week runs Saturday to Thursday. The building is shut on Friday. All times
are East Africa Time (EAT, UTC+3).

**Morning**

- Cleaners scan their badge at the door. Their arrival time appears on the board within
  about five minutes.
- The app builds the day's plan from the standing rounds.
- If someone didn't scan, the office types their arrival time on **Morning set-up**.
- If someone is off sick, on holiday or starting late, mark it there or on the Board.
  Their rooms are shared out round the leaders who are in.

**During the day**

- Each leader works through the rooms on their card, most urgent first.
- Cleaners tick rooms off as they finish. Finished rooms turn green.
- The office can move rooms between people at any time on **Plan a Day**. The
  **⇄ Reassign** button on the board opens it.

**End of the day**

- Most of the crew do not scan out. The office types leaving times on **Morning
  set-up** (＋ Out time). A scanned leaving time, when there is one, is never overwritten.
- Every room ticked off is kept in the cleaning log.

## The pages

On a phone, the bar along the bottom has **Board · Set-up · Tonight · Team · More**.
Everything else is under **More** (☰ on a computer).

| Page | Use it to |
|---|---|
| **Board** | see today's work, live; tick rooms off |
| **Morning set-up** | see who is in, type arrival and leaving times, mark people sick, on holiday or late |
| **Tonight's round** | see what is left at the end of the day |
| **Plan a Day** | see the plan for any day and change who cleans what |
| **Calendar** | see which rooms are due on which day |
| **Rooms & schedules** | add rooms, set frequencies and fixed days |
| **Floors & common areas**, **Exterior** | manage the building's shared areas |
| **Team** | manage staff, leaders, assistants, the rota and who owns which room |
| **Units report**, **Rooms by team**, **Cleaning history** | reports |
| **Cleaning settings** | automation switches, the early-room limit, backup |
| **Maintenance** | track contractor repairs (shown on the TV's repairs page) |

## How rooms are scheduled

Every serviced room has a cleaning frequency:

| Frequency | When the room is due |
|---|---|
| **Daily** | every working day. A room cleaned on Friday counts for Saturday. |
| **Every other day** | on timetable A or B (below) |
| **Weekly** | 7 days after its last clean. With **Put rooms on set days** switched on, it is pinned to one weekday instead (the lightest, never Friday). |
| **Fixed weekdays** | on the weekdays chosen for that customer, whatever happened before |

**The two every-other-day timetables**

| Timetable | Sat | Sun | Mon | Tue | Wed | Thu |
|---|---|---|---|---|---|---|
| **A** | ✓ |   | ✓ |   | ✓ | ✓ |
| **B** | ✓ | ✓ |   | ✓ |   | ✓ |

**Keeping A and B level.** The app keeps the two timetables balanced by itself, and the
room counts are compared floor by floor and for the whole building:

- A new every-other-day room goes on the lighter timetable.
- When a floor or the building is out of level by more than one room, the app **moves
  rooms between A and B automatically**. It checks when the app opens, at the start of
  each day and every five minutes.
- **This changes those customers' days.** Every move is listed on **Morning set-up** for
  a week, so the office can tell the customer.
- Only rooms on A or B are ever moved. A room on any other set of days, a paused room
  and a room off the morning round are never touched.

**The Thursday sweep.** Every room is cleaned on Thursday, whatever its frequency, so
the building is clean before the Friday closure. This rule is separate from the
timetables: Thursday is in both A and B anyway, and the sweep adds the daily, weekly and
other rooms. It can be switched off in **Cleaning settings** ("Clean every room on
Thursday"). A room is never cleaned twice on the same Thursday.

**Rules worth knowing**

- **A missed day does not move a customer's days.** A missed room comes back on its next
  own day. Only the automatic levelling above changes A and B days.
- **Friday is fixed in the code.** No automatic schedule ever lands on a Friday, and the
  sweep is always Thursday. There is no list of holidays or other closures: for a
  one-off closure, adjust the rooms by hand.
- **A single room can be** paused, held until a date, taken off one day, or given an
  extra clean on another.

## How work is handed out

- Rooms are grouped into **rounds**. Each round belongs to a **leader**. Assistants work
  alongside the leader on the same card.
- Each morning's plan is built from the standing rounds.
- **Early rooms** are rooms whose customer wants them done first thing in the morning
  (the room's "early" setting; it is not a clock time). They are shown first and in red.
- **The early limit** is how many early rooms one leader is given before the rest go to
  the next leader. It is 2 by default and can be set to 2, 3 or 4 in **Cleaning
  settings**.

**When a leader is off.** For today only, tap their name at the top of the **Board** to mark
them sick. For a holiday, more than one day, or a day ahead, use **Sick, holiday or starting
late** (on the Board, on Morning set-up, on their Team card, or by tapping their name in Plan a Day) and
pick the first and last day. They come back by themselves the day after the last day.

- Their rooms that are not yet cleaned are shared out round the leaders who are in.
- If no leader is in, the rooms go to assistants.
- Anything that cannot be placed stays in **Not handed out**, with a message.
- Their standing rounds are kept for when they are back.
- **Starting late** gives only their early rooms that day to somebody else. They keep the
  rest.

**Moving rooms: Plan a Day**

- **Tap a room.** A panel shows who has it and every leader, with how many jobs each
  already has. Tap a name and the room moves.
- Choose how long the change lasts: **just this day** or **from now on**. "From now on"
  changes the room's regular cleaner and every day already planned.
- **Take it off this day** is in the same panel. The room comes back on its next own day.
- **Undo** appears for a few seconds after every move.
- **Several rooms at once:** tap **Select several**, tap the rooms, then **Move**.
- **Tap a person's name** to mark them off for that day and share their rooms out round
  the rest.
- To change regular cleaners for many rooms in one go, use **⇄ Reassign several rooms**
  on the **Team** page.

A change made by hand is never overwritten by the automatic deal.

## The board

The **Board** tab is the day at a glance.

- **One card per leader**, with their rooms in order of urgency.
- **A strip along the top** shows everyone who is in, with their arrival time and, when
  known, the time they left.

| Colour | Meaning |
|---|---|
| Red | an early room; listed first |
| Amber | a room that still needs someone |
| Green | finished |

## The TV display

Add `?tv=1` to the app's address to turn the board into a full-screen wall display.

- **It needs the office PIN once.** After that the TV stays signed in.
- **Nothing can be changed from the TV screen**, because nothing on it can be tapped and
  it never saves. The database does not know it is a TV, so this is a rule of the
  screen, not of the data.
- The display turns amber if it has had no fresh data for 10 minutes.

`tvapp/` is a small Android TV app that keeps the board open on the TV around the clock.
It:

- holds the screen awake;
- reopens after a power cut;
- reloads at 03:05 every night, and checks for new code every 5 minutes;
- retries every 15 seconds when the network drops.

## Attendance

Arrival and leaving times come from the building's door badge reader.

- A person's **first scan** of the day is their arrival.
- Their **last scan** counts as leaving only if it is **at least an hour after the
  first**. As a result:
  - someone who steps out and scans back in more than an hour after arriving is shown as
    having **left** at that scan, until a later scan replaces it;
  - a scan out less than an hour after arriving is not recorded at all, so a shift under
    an hour has no scanned leaving time.
- **No scan?** The office can type the arrival or leaving time on **Morning set-up**. A
  typed leaving time only fills a gap; it never replaces a scanned one.

**When scans are collected.** Every 5 minutes from 05:00 to 09:59 and from 16:00 to
17:00, every day except Friday. A scan outside those hours, for example a late
departure, is not collected.

**Which day a scan belongs to.** The day the badge reader's service (Hik-Connect) puts
on it. The app treats its day as running until 03:00 the next morning, and uses the
phone's own clock to decide which day that is, so the phone must be set to EAT.

**If collection stops**, the board simply shows no new times. See
[When attendance stops](#when-attendance-stops).

## Short-term rental flats

The flats (Airbnb) are a separate job, filtered on the board's **Airbnb** tab. They are
cleaned after the offices by two people and kept off the morning roll call.

---

## For developers

The whole app is one HTML file (`index.html`) with no build step. Data lives in
Supabase, and attendance comes from Hik-Connect, the door badge reader's service.

### What's in the repository

| Part | What it is |
|---|---|
| `index.html` | the whole app: plain JavaScript, HTML and CSS in one file, installable as a PWA (`manifest.webmanifest`, `sw.js`) |
| `scraper/` | Node + Playwright scraper that logs into Hik-Connect and reads the raw transaction log. **This is the live attendance path.** |
| `.github/workflows/` | `scrape.yml` (one scrape) and `heartbeat.yml` (the clock that triggers it) |
| `supabase/` | SQL for `hik_events` and its 45-day prune; edge functions: `hik-sync` (staff list, run by **Sync Staff**) and `hik-webhook` (retired, not deployed) |
| `supabase-schema.sql`, `supabase-lockdown.sql` | the `app_state` and `cleaning_log` tables and their access rules |
| `tvapp/` | the Android TV kiosk wrapper (no Gradle, see `tvapp/README.md`) |
| `tests/` | Playwright tests, one file per rule |

### Where the data lives

Supabase holds three tables:

| Table | Holds |
|---|---|
| `app_state` | the app's whole state as one JSON document |
| `hik_events` | badge scans, written by the scraper; kept 45 days |
| `cleaning_log` | every room ticked off; append-only history |

### Logins and access

- There is **one shared office login**, opened with a 4-digit PIN. There are no
  separate accounts for office staff, leaders or cleaners.
- **Everyone signed in has full rights** to read and change everything. "Leader" and
  "assistant" are job roles for handing out rooms, not access levels.
- Access in the database is set by `supabase-lockdown.sql`: signed-in users can read and
  write `app_state` and `cleaning_log`; `hik_events` can only be read. The anonymous key
  in `index.html` gets nothing.
  - `supabase-schema.sql` on its own leaves the tables open to the anonymous key.
    Lockdown must be run after it. Whether it has been run is set in the Supabase
    dashboard, not in this repository.
- This repository is public, and the app's address and anonymous key are in
  `index.html`. The PIN is the only thing protecting the data.

### How saving and syncing work

The state is one document, but saving is not blind "last save wins":

- Each device saves to its own storage first, then sends the change to Supabase about a
  second later.
- A save only lands if nobody else has saved since this device last read the document.
  If someone has, the device reads their copy, merges, and tries again.
- The merge goes part by part:

| Part | Rule |
|---|---|
| Ticks | kept from both sides. Two people ticking at the same moment both count. Only an untick removes one. |
| A room's last-cleaned date | the later date wins |
| Room, staff and repair details | the newest hand edit wins (each edit is stamped with a time) |
| A day's plan | the newest hand edit to that day wins |
| Settings | the newest settings edit wins |
| Everything else | the server's copy wins |

**Offline.** Ticking works with no network. A device that has signed in before can open
offline with the PIN. Changes are kept on the device and sent when it reconnects. For
two minutes after a change, the device sends its own copy rather than taking the
server's; after that it merges.

> **Known gap:** a device that *opened* offline has never read the server's copy. Its
> first save when the network returns replaces the document instead of merging, which
> can lose changes made elsewhere in the meantime.

### Backup and restore

- **Cleaning settings → Export Backup** downloads this device's copy of the state as a
  JSON file. **Import Backup** loads one into this device and reloads the page.
  - An imported copy is not marked as changed, so it may be replaced by the server's
    copy instead of being sent.
- There is no history of `app_state` in the database. Any recovery beyond an exported
  file depends on Supabase's own backups (a dashboard setting).
- `cleaning_log` keeps every tick separately, so the history of cleans survives even if
  `app_state` is damaged.

### Updates and the service worker

- `sw.js` fetches the app **network first**, so a device with a connection gets the
  newest code. The cached copy is only used offline.
- Phones check for a new build every 3 minutes and show a **Reload** banner.
- The TV checks every 5 minutes and reloads by itself, and also reloads every night.
- The web host may keep a copy for up to a day, so a deploy can take a while to reach a
  device that does not use the version check.

### Set up the app

1. Create the tables: run `supabase-schema.sql`, then `supabase-lockdown.sql`, then
   `supabase/hik-events.sql` (see [`SETUP.md`](SETUP.md); its section on the old
   username/password login is out of date).
2. Put the project URL and **anon** key at the top of `index.html`.
3. Serve the folder from any static host.

### Set up attendance

Run the scraper with four environment variables set:

```sh
HIK_EMAIL=... HIK_PASSWORD=... SUPABASE_URL=... SUPABASE_SERVICE_KEY=... \
  node scraper/scrape.js
```

- **Locally**, you can put the same details in `scraper/config.json` instead. The file
  is git-ignored because it holds secrets.
- **On GitHub Actions**, the values come from repository secrets.

**How it is scheduled.** GitHub's own schedule often runs hours late, so
`heartbeat.yml` keeps time:

- One heartbeat run stays alive for about five hours. In the collection windows
  (05:00–09:59 and 16:00–17:00 EAT, not Friday) it starts `scrape.yml` every 5 minutes.
- At the end it starts a fresh heartbeat run to carry on.
- An hourly schedule (`23 * * * *` UTC) restarts the chain if it ever breaks.
- It needs the secret `CRON_PAT`, a GitHub token that can start workflows.
- `scrape.yml` also has its own schedule (UTC `*/5 2-6`, `*/5 13`, `0 14`) as a
  fallback.

### When attendance stops

A failed scrape makes the GitHub run fail (red), with screenshots attached. Nothing else
raises an alarm: there is no email or issue from the repository.

| Cause | What happens |
|---|---|
| Wrong or expired Hik password, CAPTCHA, or a two-step login that can't be skipped | "Login failed"; the run fails |
| Hik-Connect changes its page layout | "Hik-Connect has probably changed its layout"; the run fails |
| No scans at all by 08:00 | the run fails |
| `CRON_PAT` expires | the heartbeat cannot start scrapes and **nothing fails visibly**. Collection falls back to GitHub's late schedule. This has happened once before and went unnoticed for two weeks. |

The app's "Attendance checked … min ago" line shows when the app last read Supabase,
not when the scraper last succeeded. Check the Actions tab if times stop appearing.

### Run the tests

There is no single test command. To run one rule:

```sh
cd scraper && npm install && cd ..
NODE_PATH="$(pwd)/scraper/node_modules" node tests/<test-file>.js
```

To run them all:

```sh
fail=0; for f in tests/*.js; do
  NODE_PATH="$(pwd)/scraper/node_modules" node "$f" || { echo "FAILED: $f"; fail=1; }
done; exit $fail
```

Each test serves the app locally, fakes the Supabase backend, and checks one rule. For
example, `a-chosen-day-pair-stands.js` checks that a customer's chosen pair of days is
kept.
