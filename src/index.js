// Online leaderboard of the aim trainer. See ../README.md.
// Nothing here logs, and answers never say more than a short error code.
import { Refuse, checkBoard, checkId, checkName, checkScore, readBody } from "./check.js";
import { packCourse, unpackCourse } from "./course.js";
import { DAY, KEEP_DAYS, dailyDrill, dailySeed, dayBoard } from "./daily.js";
import { DRILLS } from "./drills.js";
import { leaderboard } from "./page.js";

const TOP = 100;
const RANK_LIMIT = 1000; // places are told up to here
const BOARD_MS = 30000;
const PLACES_MS = 600000;
const CHANGES_PER_DAY = 200; // per player: new bests and renames
const NEW_PLAYERS_PER_DAY = 2000; // for everybody together
const NEW_PLAYERS_PER_NETWORK = 20; // per day and internet connection

// Lives as long as this copy of the Worker does. Losing it only costs a few database reads.
const cache = new Map();

export default {
	async fetch(request, env) {
		try {
			return await route(request, env);
		} catch (e) {
			if (e instanceof Refuse) return answer(e.status, { error: e.code }, e.retry);
			return answer(503, { error: "unavailable" });
		}
	},
	/** Once a day, see "triggers" in wrangler.jsonc. */
	async scheduled(event, env) {
		await env.DB.batch(forgetDaysBefore(env, Math.floor(Date.now() / 86400000)));
	},
};

async function route(request, env) {
	const url = new URL(request.url);
	const path = url.pathname;
	const method = request.method;
	if ((path === "/" || path === "/online.json") && (method === "GET" || method === "HEAD")) {
		await limit(env.READS, request);
		let response;
		if (path === "/online.json") {
			// Older installers need only the address of this Worker. Never accept a destination from the query.
			response = answer(200, { url: url.origin });
			response.headers.set("Content-Disposition", 'attachment; filename="online.json"');
		} else {
			response = await leaderboard(url, (id) => boardRows(env, id), () => activeDrills(env), TOP);
		}
		return method === "HEAD" ? new Response(null, response) : response;
	}
	const read = /^\/v1\/(?:(boards)\/([a-z0-9_-]{1,64})|(courses)\/([a-z0-9_-]{1,64})\/([0-9a-f]{32})|(daily))$/.exec(path);
	if (read) {
		if (method !== "GET") throw new Refuse(405, "bad_method");
		await limit(env.READS, request);
		if (read[1]) return getBoard(request, env, read[2]);
		if (read[3]) return getCourse(env, read[4], read[5]);
		return getDaily();
	}
	const action = {
		"POST /v1/scores": submit,
		"POST /v1/me/name": rename,
		"DELETE /v1/me": deleteMe,
		"POST /v1/admin/remove": adminRemove,
		"POST /v1/admin/block": adminBlock,
	}[method + " " + path];
	if (!action) throw new Refuse(404, "not_found");
	if (path.startsWith("/v1/admin/")) {
		await limit(env.ADMINS, request);
		await checkAdmin(request, env);
	} else {
		await limit(env.WRITES, request);
	}
	return action(request, env);
}

// ---- players ----

async function submit(request, env) {
	const { id, hash } = await credentials(request);
	const body = await readBody(request, ["drill", "score", "accuracy", "achieved", "name"], ["course", "day"]);
	const now = Math.floor(Date.now() / 1000);
	const s = checkScore(body, now);
	const name = checkName(body.name);
	const day = Math.floor(now / 86400);

	const old = await env.DB.prepare(
		"SELECT p.hash, p.blocked, p.day, p.changes, s.score FROM players p " +
			"LEFT JOIN scores s ON s.player = p.id AND s.drill = ?2 WHERE p.id = ?1",
	)
		.bind(id, s.board)
		.first();

	const work = [];
	if (old) {
		checkOwner(old, hash);
		if (old.score !== null && old.score >= s.score) return answer(200, { best: false });
		checkChanges(old, day);
		work.push(changePlayer(env, id, hash, name, day));
	} else {
		const network = await admitNew(request, env, day);
		work.push(
			env.DB.prepare(
				"INSERT INTO networks (day, network, players) VALUES (?1, ?2, 1) ON CONFLICT (day, network) DO UPDATE SET players = players + 1",
			).bind(day, network),
			// Counted again here, for requests that arrive at the same moment.
			env.DB.prepare(
				"INSERT INTO players (id, hash, name, day, changes) SELECT ?1, ?2, ?3, ?4, 1 FROM networks " +
					"WHERE day = ?4 AND network = ?5 AND players <= ?6 ON CONFLICT (id) DO NOTHING",
			).bind(id, hash, name, day, network, NEW_PLAYERS_PER_NETWORK),
			env.DB.prepare("UPDATE days SET players = players + 1 WHERE day = ?1").bind(day),
		);
	}
	// Owner and best score are checked again here: two requests can arrive at the same moment.
	work.push(
		env.DB.prepare(
			"INSERT INTO scores (player, drill, score, accuracy, achieved, course) " +
				"SELECT id, ?3, ?4, ?5, ?6, ?7 FROM players WHERE id = ?1 AND hash = ?2 AND blocked = 0 " +
				"ON CONFLICT (player, drill) DO UPDATE SET score = excluded.score, accuracy = excluded.accuracy, " +
				"achieved = excluded.achieved, course = excluded.course WHERE excluded.score > scores.score",
		).bind(id, hash, s.board, s.score, s.accuracy, s.achieved, s.course && packCourse(s.course)),
	);
	const done = await env.DB.batch(work);
	if (!old && !done[1].meta.changes && !done[3].meta.changes) throw new Refuse(429, "too_many", 3600);
	cache.delete("board " + s.board);
	if (Object.hasOwn(DRILLS, s.board)) cache.get("board *")?.value.add(s.board);
	return answer(200, { best: true });
}

/** Refuses when there were too many new players today. Otherwise returns the caller's network as today's hash. */
async function admitNew(request, env, day) {
	const find = env.DB.prepare("SELECT players, nonce FROM days WHERE day = ?1").bind(day);
	let today = await find.first();
	if (!today) {
		const done = await env.DB.batch([
			...forgetDaysBefore(env, day),
			env.DB.prepare("INSERT INTO days (day, players, nonce) VALUES (?1, 0, ?2) ON CONFLICT (day) DO NOTHING").bind(
				day,
				hex(crypto.getRandomValues(new Uint8Array(32))),
			),
			find,
		]);
		today = done.at(-1).results[0];
	}
	if (today.players >= NEW_PLAYERS_PER_DAY) throw new Refuse(503, "busy");
	// The admin secret is part of the key, so the database alone is not enough to find an address by trying them all.
	const bytes = new TextEncoder().encode(today.nonce + (env.ADMIN_SECRET || ""));
	const key = await crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const address = network(request.headers.get("CF-Connecting-IP") || "unknown", 3);
	const hash = hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(address))));
	const seen = await env.DB.prepare("SELECT players FROM networks WHERE day = ?1 AND network = ?2").bind(day, hash).first();
	if (seen && seen.players >= NEW_PLAYERS_PER_NETWORK) throw new Refuse(429, "too_many", 3600);
	return hash;
}

function forgetDaysBefore(env, day) {
	return [
		env.DB.prepare("DELETE FROM networks WHERE day < ?1").bind(day),
		env.DB.prepare("DELETE FROM days WHERE day < ?1").bind(day),
		env.DB.prepare("DELETE FROM scores WHERE drill >= 'day-' AND drill < ?1").bind(dayBoard(day - KEEP_DAYS)),
	];
}

async function rename(request, env) {
	const { id, hash } = await credentials(request);
	const name = checkName((await readBody(request, ["name"])).name);
	const old = await player(env, id);
	if (!old) throw new Refuse(404, "unknown_player");
	checkOwner(old, hash);
	if (old.name !== name) {
		const day = Math.floor(Date.now() / 86400000);
		checkChanges(old, day);
		await changePlayer(env, id, hash, name, day).run();
		forgetBoards();
	}
	return answer(200, { name });
}

/** Also works for blocked players. Unknown players get a yes: there is nothing left to delete. */
async function deleteMe(request, env) {
	const { id, hash } = await credentials(request);
	const old = await player(env, id);
	if (old) {
		if (!same(old.hash, hash)) throw new Refuse(403, "wrong_secret");
		await env.DB.batch([
			env.DB.prepare("DELETE FROM scores WHERE player = ?1").bind(id),
			env.DB.prepare("DELETE FROM players WHERE id = ?1").bind(id),
		]);
		forgetBoards();
	}
	return answer(200, { deleted: true });
}

function player(env, id) {
	return env.DB.prepare("SELECT hash, name, blocked, day, changes FROM players WHERE id = ?1").bind(id).first();
}

function changePlayer(env, id, hash, name, day) {
	return env.DB.prepare(
		"UPDATE players SET name = ?3, changes = CASE WHEN day = ?4 THEN changes + 1 ELSE 1 END, day = ?4 WHERE id = ?1 AND hash = ?2",
	).bind(id, hash, name, day);
}

function checkOwner(row, hash) {
	if (!same(row.hash, hash)) throw new Refuse(403, "wrong_secret");
	if (row.blocked) throw new Refuse(403, "blocked");
}

function checkChanges(row, day) {
	if (row.day === day && row.changes >= CHANGES_PER_DAY) throw new Refuse(429, "too_many");
}

// ---- boards ----

/** drill is the id of a drill, or a day such as "day-2026-12-24". */
async function getBoard(request, env, drill) {
	checkBoard(drill, Date.now() / 1000);
	const me = request.headers.get("X-Player");
	if (me !== null) checkId(me);
	const rows = await boardRows(env, drill);
	let rank = null;
	if (me !== null) {
		const at = rows.findIndex((r) => r.id === me);
		if (at >= 0) rank = at + 1;
		else if (rows.length >= TOP) rank = await findRank(env, drill, me);
	}
	return answer(200, { drill, rows, rank, rank_limit: RANK_LIMIT });
}

// Both the desktop API and the public page use this exact ordering and cache.
function boardRows(env, drill) {
	return cached("board " + drill, BOARD_MS, async () => {
		const r = await env.DB.prepare(
			"SELECT s.player AS id, p.name, s.score, s.accuracy, s.achieved, s.course IS NOT NULL AS course " +
				"FROM scores s JOIN players p ON p.id = s.player " +
				"WHERE s.drill = ?1 ORDER BY s.score DESC, s.achieved, s.player LIMIT ?2",
		)
			.bind(drill, TOP)
			.all();
		return r.results.map((x) => ({ ...x, score: x.score / 10, accuracy: x.accuracy / 10, course: x.course === 1 }));
	});
}

// One indexed existence check per drill, independent of the number of players.
// The home page can open a populated board without loading every ranking.
function activeDrills(env) {
	return cached("board *", BOARD_MS, async () => {
		const r = await env.DB.prepare(
			"SELECT d.value AS drill FROM json_each(?1) AS d WHERE EXISTS (SELECT 1 FROM scores WHERE drill = d.value)",
		).bind(JSON.stringify(Object.keys(DRILLS))).all();
		return new Set(r.results.map((row) => row.drill));
	});
}

/** The score at each second of one entry. */
async function getCourse(env, board, id) {
	checkBoard(board, Date.now() / 1000);
	const s = await env.DB.prepare("SELECT score, course FROM scores WHERE player = ?1 AND drill = ?2").bind(id, board).first();
	if (!s || s.course === null) throw new Refuse(404, "no_course");
	return answer(200, { drill: board, id, score: s.score / 10, course: unpackCourse(s.course) });
}

/** What the app works out by itself. Here to compare. */
function getDaily() {
	const n = Math.floor(Date.now() / 1000 / DAY);
	return answer(200, { board: dayBoard(n), drill: dailyDrill(n), seed: dailySeed(n) });
}

/**
 * The player's place, RANK_LIMIT when it is that or worse, null without a score. Counting for each player would read up
 * to RANK_LIMIT rows every time, so all share one list of the scores ahead. It may be some minutes old.
 */
async function findRank(env, drill, me) {
	const mine = await env.DB.prepare("SELECT score, achieved, player FROM scores WHERE player = ?1 AND drill = ?2").bind(me, drill).first();
	if (!mine) return null;
	const list = await cached("places " + drill, PLACES_MS, async () => {
		const r = await env.DB.prepare(
			"SELECT score, achieved, player FROM scores WHERE drill = ?1 ORDER BY score DESC, achieved, player LIMIT ?2",
		)
			.bind(drill, RANK_LIMIT)
			.all();
		return r.results;
	});
	let ahead = 0;
	for (const o of list) if (o.player !== me && isAhead(o, mine)) ahead++;
	return Math.min(ahead + 1, RANK_LIMIT);
}

function isAhead(a, b) {
	if (a.score !== b.score) return a.score > b.score;
	return a.achieved !== b.achieved ? a.achieved < b.achieved : a.player < b.player;
}

/** At most two entries per known drill and day, so it stays small. */
async function cached(key, ms, load) {
	const now = Date.now();
	const hit = cache.get(key);
	if (hit && hit.until > now) return hit.value;
	const value = await load();
	cache.set(key, { value, until: now + ms });
	return value;
}

/** The lists of places may stay: they hold no names and are allowed to be a little old. */
function forgetBoards() {
	for (const key of cache.keys()) if (key.startsWith("board ")) cache.delete(key);
}

// ---- the owner ----

async function checkAdmin(request, env) {
	const want = env.ADMIN_SECRET;
	const got = request.headers.get("X-Admin-Secret");
	if (typeof want !== "string" || want.length < 16 || !got || got.length > 256) throw new Refuse(403, "forbidden");
	if (!same(await sha256(want), await sha256(got))) throw new Refuse(403, "forbidden");
}

/** {player, drill}: removes one score; drill "all" removes every score of the player. */
async function adminRemove(request, env) {
	const body = await readBody(request, ["player", "drill"]);
	const id = checkId(body.player);
	// Not checked against the list: a score of a drill that no longer exists must be removable too.
	if (typeof body.drill !== "string" || body.drill.length > 64) throw new Refuse(400, "unknown_drill");
	const r = await (body.drill === "all"
		? env.DB.prepare("DELETE FROM scores WHERE player = ?1").bind(id)
		: env.DB.prepare("DELETE FROM scores WHERE player = ?1 AND drill = ?2").bind(id, body.drill)
	).run();
	forgetBoards();
	return answer(200, { removed: r.meta.changes > 0 });
}

/** {player, blocked}: blocking also removes the player's scores. */
async function adminBlock(request, env) {
	const body = await readBody(request, ["player", "blocked"]);
	const id = checkId(body.player);
	if (typeof body.blocked !== "boolean") throw new Refuse(400, "bad_fields");
	const work = [env.DB.prepare("UPDATE players SET blocked = ?2 WHERE id = ?1").bind(id, body.blocked ? 1 : 0)];
	if (body.blocked) work.push(env.DB.prepare("DELETE FROM scores WHERE player = ?1").bind(id));
	const done = await env.DB.batch(work);
	if (!done[0].meta.changes) throw new Refuse(404, "unknown_player");
	forgetBoards();
	return answer(200, { blocked: body.blocked });
}

// ---- helpers ----

async function credentials(request) {
	const id = checkId(request.headers.get("X-Player"));
	const secret = request.headers.get("X-Player-Secret");
	if (!secret || !/^[0-9a-f]{64}$/.test(secret)) throw new Refuse(400, "bad_secret");
	return { id, hash: await sha256(secret) };
}

async function sha256(text) {
	return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

function hex(bytes) {
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares two hashes in the same time wherever they differ. */
function same(a, b) {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

/**
 * The address is only handed to Cloudflare's own counter, which forgets it after a minute. It is not stored or logged.
 * Without the binding only the limits per player and per day are left.
 */
async function limit(binding, request) {
	if (!binding) return;
	const { success } = await binding.limit({ key: network(request.headers.get("CF-Connecting-IP") || "unknown", 4) });
	if (!success) throw new Refuse(429, "too_many");
}

/**
 * IPv6 addresses count by their first groups of 16 bits: 4 is what a household has, 3 also covers rented servers that
 * can choose between many of those.
 */
function network(ip, groups) {
	if (!ip.includes(":")) return ip;
	const [head, tail] = ip.split("::");
	const h = head ? head.split(":") : [];
	const t = tail ? tail.split(":") : [];
	const zeros = tail === undefined ? 0 : Math.max(0, 8 - h.length - t.length);
	return [...h, ...Array(zeros).fill("0"), ...t].slice(0, groups).join(":");
}

function answer(status, body, retry) {
	const headers = {
		"Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "no-store",
		"X-Content-Type-Options": "nosniff",
	};
	if (status === 429) headers["Retry-After"] = String(retry || 60);
	if (status === 503) headers["Retry-After"] = "600";
	return new Response(JSON.stringify(body), { status, headers });
}
