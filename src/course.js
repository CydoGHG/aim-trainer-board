// The course of a run: the score at each second, for racing against it.
// Stored as the differences between seconds, one to three bytes each, as base64. A minute takes about 150 letters.
import { Refuse } from "./check.js";

const MAX_POINTS = 121;

/** limit is the drill's entry in drills.js, score is in tenths. */
export function checkCourse(course, limit, score) {
	const bad = () => new Refuse(400, "bad_course");
	if (!Array.isArray(course) || course.length < 1 || course.length > MAX_POINTS) throw bad();
	let last = 0;
	for (const v of course) {
		if (!Number.isInteger(v) || v < 0 || v > limit.max || last - v > limit.fall) throw bad();
		last = v;
	}
	if (Math.abs(last * 10 - score) >= 10) throw bad();
	return course;
}

export function packCourse(course) {
	let text = "";
	let last = 0;
	for (const v of course) {
		const d = v - last;
		last = v;
		let u = d < 0 ? -2 * d - 1 : 2 * d;
		for (; u > 127; u >>>= 7) text += String.fromCharCode((u & 127) | 128);
		text += String.fromCharCode(u);
	}
	return btoa(text);
}

export function unpackCourse(packed) {
	const course = [];
	let last = 0;
	let u = 0;
	let shift = 0;
	for (const c of atob(packed)) {
		const b = c.charCodeAt(0);
		u |= (b & 127) << shift;
		shift += 7;
		if (b > 127) continue;
		last += u & 1 ? -((u + 1) >>> 1) : u >>> 1;
		course.push(last);
		u = shift = 0;
	}
	return course;
}
