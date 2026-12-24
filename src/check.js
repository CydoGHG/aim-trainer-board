// Checks everything that comes in. Anything not expected is refused.
import { DRILLS } from "./drills.js";
import { checkCourse } from "./course.js";
import { DAY, KEEP_DAYS, dailyDrill, dayBoard, dayClosed, parseDay } from "./daily.js";

export const MAX_BODY = 2048;
export const MAX_NAME = 32;
const EARLIEST = 1577836800; // 2020-01-01

/** An answer that ends the request. The code is all the caller learns. */
export class Refuse extends Error {
	constructor(status, code, retry) {
		super(code);
		this.status = status;
		this.code = code;
		this.retry = retry; // seconds, if other than usual
	}
}

/**
 * Reads at most MAX_BODY bytes, whatever the caller says about the length, and wants exactly the given fields. Those in
 * optional may be missing.
 */
export async function readBody(request, fields, optional = []) {
	const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
	if (type !== "application/json") throw new Refuse(415, "not_json");
	const parts = [];
	let size = 0;
	if (request.body) {
		const reader = request.body.getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.byteLength;
			if (size > MAX_BODY) {
				await reader.cancel().catch(() => {});
				throw new Refuse(413, "too_large");
			}
			parts.push(value);
		}
	}
	const all = new Uint8Array(size);
	let at = 0;
	for (const p of parts) {
		all.set(p, at);
		at += p.byteLength;
	}
	let body;
	try {
		body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(all));
	} catch {
		throw new Refuse(400, "bad_json");
	}
	if (body === null || typeof body !== "object" || Array.isArray(body)) throw new Refuse(400, "bad_json");
	const keys = Object.keys(body);
	if (!fields.every((f) => Object.hasOwn(body, f)) ||
		!keys.every((k) => fields.includes(k) || optional.includes(k))) throw new Refuse(400, "bad_fields");
	return body;
}

export function checkId(id) {
	if (typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) throw new Refuse(400, "bad_player");
	return id;
}

export function checkDrill(id) {
	if (typeof id !== "string" || !Object.hasOwn(DRILLS, id)) throw new Refuse(400, "unknown_drill");
	return id;
}

/** A drill, or a day of the daily challenge that is not deleted yet. */
export function checkBoard(id, now) {
	if (!id.startsWith("day-")) return checkDrill(id);
	const n = parseDay(id.slice(4));
	const today = Math.floor(now / DAY);
	if (n === null || n > today || n < today - KEEP_DAYS) throw new Refuse(400, "unknown_day");
	return id;
}

// Control, format, half and unassigned characters, line ends, and letters that are drawn as nothing.
const HIDDEN = /[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u;

export function checkName(name) {
	if (typeof name !== "string" || name.length > 200 || HIDDEN.test(name)) throw new Refuse(400, "bad_name");
	const n = name.normalize("NFC").replace(/\p{Zs}+/gu, " ").trim();
	// Piles of accents would run into the rows above and below.
	if (n.length < 1 || n.length > MAX_NAME || /\p{M}{3}/u.test(n) || /^[\p{M}\s]+$/u.test(n)) throw new Refuse(400, "bad_name");
	return n;
}

/**
 * Turns score and accuracy into tenths. Refuses what the drill cannot give. board is where the score belongs: the drill, or
 * the day when it was played for the daily challenge.
 */
export function checkScore(body, now) {
	const drill = checkDrill(body.drill);
	const limit = DRILLS[drill];
	for (const v of [body.score, body.accuracy, body.achieved])
		if (typeof v !== "number" || !Number.isFinite(v)) throw new Refuse(400, "bad_score");
	const score = Math.round(body.score * 10);
	const accuracy = Math.round(body.accuracy * 10);
	if (score <= 0 || score > limit.max * 10 || body.accuracy < 0 || body.accuracy > 100) throw new Refuse(400, "bad_score");
	if (limit.hits) {
		// 100 per hit, 25 off per miss: a score and an accuracy together say how many hits there were.
		// The 0.1 makes up for rounding.
		const perHit = 100 - 25 * (100 / Math.min(100, body.accuracy + 0.1) - 1);
		if (!(perHit > 0) || body.score / perHit > (limit.max / 100) * 1.02) throw new Refuse(400, "bad_score");
	}
	if (!Number.isInteger(body.achieved) || body.achieved < EARLIEST) throw new Refuse(400, "bad_time");
	let board = drill;
	if (Object.hasOwn(body, "day")) {
		const n = parseDay(body.day);
		if (n === null) throw new Refuse(400, "unknown_day");
		const closed = dayClosed(n, now);
		if (closed) throw new Refuse(400, closed);
		if (dailyDrill(n) !== drill) throw new Refuse(400, "wrong_drill");
		if (Math.floor(body.achieved / DAY) !== n) throw new Refuse(400, "bad_time");
		board = dayBoard(n);
	}
	const course = Object.hasOwn(body, "course") ? checkCourse(body.course, limit, score) : null;
	// A clock that runs ahead is common and harmless.
	return { board, course, score, accuracy, achieved: Math.min(body.achieved, now) };
}
