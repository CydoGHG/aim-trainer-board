# Online leaderboard: the server

A small program (a Cloudflare Worker) with a database (D1). It runs in your own Cloudflare account and fits into the
free plan. No credit card is needed. Without it the aim trainer works as before, only without the online board.

## Set it up

You need a GitHub account and about ten minutes. This folder must already be on GitHub, in a public repository.

1. Create a free account at <https://dash.cloudflare.com/sign-up> and confirm the e-mail address.
2. Make up an **admin password** of at least 24 characters and save it in your password manager. With it you can remove
   entries later. Never put it on GitHub.
3. Open this address in the browser, with your own GitHub name and repository name in place of `OWNER` and `REPO`:

   `https://deploy.workers.cloudflare.com/?url=https://github.com/CydoGHG/aim-trainer/tree/main/server`
4. Sign in to Cloudflare and let it connect to GitHub when it asks. It makes **its own copy** of this folder as a new
   repository in your GitHub account.
5. Keep the suggested names. At `ADMIN_SECRET` enter your admin password. The deploy command must read
   `npm run deploy`; it also creates the tables.
6. Press **Create and deploy** and wait until it is finished, about two minutes.
7. Open the Worker's page and copy its address. It looks like `https://aim-trainer-board.YOUR-NAME.workers.dev`.
8. Check it: open that address with `/v1/boards/wide_flick` at the end. You should see
   `{"drill":"wide_flick","rows":[],"rank":null,"rank_limit":1000}`.
9. Create a file `online.json` with this one line and put it beside `AimTrainer.exe` (before making the installer, so
   that everybody gets it):

   `{"url": "https://aim-trainer-board.YOUR-NAME.workers.dev"}`

The address is not a secret. The admin password is.

If step 8 shows `{"error":"unavailable"}`, the tables are missing: in Cloudflare open the Worker, then **Settings**,
**Build**, set the deploy command to `npm run deploy` and start the build again.

For a button in the main README:

    [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/CydoGHG/aim-trainer/tree/main/server)

## Remove an entry or block a player

First find the player's id: open `https://YOUR-ADDRESS/v1/boards/wide_flick` in the browser (with the drill in question)
and copy the `id` in front of the name. Then open PowerShell from the start menu and paste this, with your address and the id:

```powershell
$board = "https://aim-trainer-board.YOUR-NAME.workers.dev"
$id = "the 32 characters"
$secret = Read-Host "Admin password"
function Send-Admin($what, $body) {
  Invoke-RestMethod "$board/v1/admin/$what" -Method Post -ContentType "application/json" -Headers @{ "X-Admin-Secret" = $secret } -Body ($body | ConvertTo-Json)
}
```

Now the line you need:

| What | Line |
|---|---|
| Remove one score | `Send-Admin remove @{ player = $id; drill = "wide_flick" }` |
| Remove one score of a daily challenge | `Send-Admin remove @{ player = $id; drill = "day-2026-12-24" }` |
| Remove all scores of a player | `Send-Admin remove @{ player = $id; drill = "all" }` |
| Block a player and remove their scores | `Send-Admin block @{ player = $id; blocked = $true }` |
| Allow them again | `Send-Admin block @{ player = $id; blocked = $false }` |

Players can delete their own scores in the app. If they moved to another PC or Windows account, the app has lost their key;
it then shows their player id and asks them to turn to you. Check with them that the scores are theirs, because every id
is public, and use the line "Remove all scores of a player". To delete the name as well, open **D1**, `aim-trainer-board`,
**Console** in Cloudflare and run `DELETE FROM players WHERE id = 'THE-ID'` afterwards. The app keeps showing the hint when
the player presses delete again; it cannot see that you did it.

The board shows it after half a minute at the latest. A removed player can send new scores, a blocked one cannot. Somebody
who deletes their data on their own PC becomes a new player, so blocking stops annoying people, not determined ones.

To change the admin password: Cloudflare, your Worker, **Settings**, **Variables and Secrets**, `ADMIN_SECRET`. Under 16
characters the admin actions stay switched off.

## Delete everything

- **Only the scores (with daily challenges and courses) and names:** Cloudflare, **Storage & databases**, **D1**, `aim-trainer-board`, **Console**. Run
  `DELETE FROM scores`, then `DELETE FROM players`,
  `DELETE FROM networks` and `DELETE FROM days`.
- **The whole server:** delete the Worker (**Settings**, at the very bottom), then the database (**D1**,
  `aim-trainer-board`, **Settings**, **Delete**), then the copied repository on GitHub. Remove `online.json` from the app.

## Update it

Your server runs from the copied repository, not from this one. When drills are added or changed, run
`python toolbox\server_test.py --write-drills` here, open `src/drills.js` in the copied repository on GitHub, press the
pencil, paste the new content and commit. Cloudflare deploys it by itself. Until then the server refuses scores of drills
it does not know. Do the same when the list of daily drills in `src\Online\Daily.cs` was changed. Then deploy the server and hand out
the app on the same day, because with different lists the daily scores are refused.

## Daily challenge

The date (UTC) decides the drill and the targets, so the app knows them without a connection. The rule is in
`src/daily.js` and, the same, in the app. Each day has a ranking of its own, with the best score per player. Scores are accepted
on the day itself and, for runs started before midnight, until 00:05 UTC. A score that waited for a connection longer than that is not
ranked. After 30 days a day is deleted.

The targets of coming days can be worked out from the public code, so somebody could practise them in advance.

## What is stored

The app sends this for every ranked run while online scores are switched on: drill, score, accuracy, time, display name, and the
course of the score, which is the score at each second of the run (at most 121 numbers). For the daily challenge it adds the day. It sends
no mouse movements, clicks or settings.

Per player a random id, the display name, the SHA-256 of a random secret, whether they are blocked, and how many changes
they made on their last active day. Per player and drill the best score, its accuracy when it was reached and its course. The same
per player and day of the daily challenge, for 30 days. Names, ids, scores, times and courses are public: everybody can load the course
of an entry to race against it, and it shows how that run went second by second.

When players delete their online scores in the app, all of this goes: name, scores, daily scores and courses. Somebody who loaded a course
before may still have it on their screen until they close the app.

No IP address is stored or logged in readable form. To limit new players per internet connection, a first score stores a
keyed hash of the address (for IPv6 only its first part) and a count, without a link to the player. The key is random and new every
day and also contains the admin password, so hashes of different days cannot be compared. Hash and key are deleted
shortly after midnight UTC. While they exist, somebody with both the database and the admin password could test whether a certain
address was there.

Cloudflare sees addresses, as with every website, and its rate limiter counts requests per address for a minute. Request logs
are switched off. Cloudflare keeps an automatic backup of the database for 7 days, so
deleted data, including those hashes and keys, is gone from there a week later.

## Limits of the free plan

Per day (they start again at 00:00 UTC): 100,000 requests, 5 million database rows read, 100,000 rows written. When one is
used up the server answers with errors until midnight; the app keeps waiting scores and sends them later.

| Action | Requests | Rows read | Rows written |
|---|---|---|---|
| A run that is no new best | 1 | 2 | 0 |
| A new best | 1 | about 5 | about 4 |
| A player's first score | 1 | about 10 | about 6 |
| Looking at a board, also of a day | 1 | up to 200, then none for 30 seconds | 0 |
| Loading the course of a run to race against | 1 | 1 | 0 |
| Deleting a daily score after 30 days | 0 | 1 | 2 |
| Your place, if it is not in the top 100 | with the board | 1, and up to 1,000 per drill every 10 minutes | 0 |

An example: with 20 runs, 5 new bests and 10 looks at a board, a player needs about 35 requests, 20 written rows and
at most 3,000 read rows. That is enough for roughly **1,000 players a day**, and for more while the boards are short.

The daily challenge and racing come on top. If 1,000 players a day each play the challenge 3 times with 2 new bests, look at its board
3 times and load 3 courses, that is about:

| | Per day | Share of the free plan |
|---|---|---|
| Requests | 9,000 | 9% |
| Rows written, with deleting old days | 10,000 | 10% |
| Rows read | up to 750,000 | 15% |
| Database size, 31 days | about 10 MB | 2% of 500 MB |

A course is part of the score's row, so sending it costs no extra request and no extra row. It takes about 150 bytes for a
minute and at most about 330.

The server also limits: 30 writes and 90 reads a minute per internet connection, 200 changes a day per player,
20 new players a day per internet connection and 2,000 in total. The numbers are at the top of `src/index.js` and in `wrangler.jsonc`.

### If somebody floods it

These limits stop a single annoying person, not a determined attack from many addresses. Refused requests count too, so such a flood
can use up the 100,000 free requests of a day, or the 2,000 places for new players.

What happens then: Cloudflare answers with an error until midnight UTC, so the online board pauses. Nothing is lost and nothing costs money on
the free plan. The aim trainer keeps working, keeps waiting scores on the PC and sends them later.

What you can do:
- Wait. The next day starts fresh.
- Take the board offline for a while: Worker, **Settings**, **Domains & Routes**, switch off `workers.dev`. Switch it on again later.
- If it keeps happening, put the Worker on a domain of your own at Cloudflare. There you can block addresses or
  countries before they reach the Worker. Players need the new address in `online.json`.
- Workers Paid (a monthly fee) lifts the daily limit, but then a flood can cost money.

Scores come from the players' own PCs. The server refuses impossible values and floods, but a determined cheater can send
a believable one.

## The interface

JSON, version 1. Errors look like `{"error": "code"}`. A player is `X-Player` (32 hex digits) and `X-Player-Secret` (64 hex
digits), both made at random by the app.

| Request | Headers | Body |
|---|---|---|
| `POST /v1/scores` | player, secret | `{"drill", "score", "accuracy", "achieved", "name"}`, time in seconds since 1970. Optional: `"course"`, the score at each second as whole numbers; `"day"` such as `"2026-12-24"` for the daily challenge |
| `GET /v1/boards/<drill>` | player (optional, for the own place) | |
| `GET /v1/boards/day-2026-12-24` | the same | |
| `GET /v1/courses/<drill or day>/<player id>` | | |
| `GET /v1/daily` | | |
| `POST /v1/me/name` | player, secret | `{"name"}` |
| `DELETE /v1/me` | player, secret | |
| `POST /v1/admin/remove` | `X-Admin-Secret` | `{"player", "drill"}` |
| `POST /v1/admin/block` | `X-Admin-Secret` | `{"player", "blocked"}` |

Tests, without Node: `python toolbox\server_test.py` in the main repository.
