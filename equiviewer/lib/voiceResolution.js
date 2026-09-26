/**
 * Copyright (c) 2026 Daniel Westfall. All rights reserved.
 * EquiViewer Engine v1.0 — Patent Pending.
 * No part of this software may be used, modified, or distributed
 * without explicit written permission from the author.
 *
 * Voice Resolution — lib/voiceResolution.js
 */

/**
 * A description is authored once and played on machines the author will never
 * see. `ad.voice` is a name captured on the authoring machine, and a name does
 * not travel:
 *
 *   - "Microsoft Zira Desktop - English (United States)" exists on Windows and
 *     nowhere else. On macOS the nearest equivalent is "Samantha"; on Android
 *     it is a Google network voice; on a Linux box there may be nothing at all.
 *   - Presence is not capability. Firefox 154 on Windows lists five SAPI voices
 *     and refuses four of them — speak() fires onerror in ~22ms with
 *     error === undefined — while Chrome on the same machine speaks all five.
 *   - Network-backed voices pay a round trip before they make a sound and fail
 *     outright offline.
 *
 * So a requested voice is a *preference*, never a requirement. This module
 * turns one preference into an ordered chain of candidates. The caller walks
 * the chain, and appends the platform default (speak with no `voice` set) as
 * the terminator — the only option that exists on every browser.
 *
 * Everything here is pure: no React, no browser globals beyond the voice
 * objects passed in, so it can be reasoned about and exercised directly.
 */

// Vendor prefixes carry no identity — "Microsoft Zira" and "Zira" are the same
// voice as far as an author's intent is concerned.
const VENDOR_PREFIX = /^(microsoft|google|apple|amazon|ivona|nuance|cereproc|espeak|android|chrome os)\s+/i;

// Quality/packaging qualifiers. "Samantha (Enhanced)" is still Samantha, and
// "Microsoft Zira Desktop" is the same persona as "Microsoft Zira".
const QUALIFIER = /\s+(desktop|mobile|compact|enhanced|premium|eloquence|network|online)\b/gi;

/**
 * Reduce a platform voice name to the persona inside it.
 *
 *   "Microsoft Zira Desktop - English (United States)" -> "zira"
 *   "Samantha (Enhanced)"                              -> "samantha"
 *   "Google UK English Female"                         -> "uk english female"
 */
export function shortVoiceName(name) {
  if (!name || typeof name !== "string") return "";
  let out = name.toLowerCase().trim();
  out = out.replace(/\s*\([^)]*\)\s*/g, " "); // drop "(United States)", "(Enhanced)"
  out = out.split(" - ")[0]; // drop the " - English" language tail
  out = out.replace(VENDOR_PREFIX, "");
  out = out.replace(QUALIFIER, " ");
  return out.replace(/\s+/g, " ").trim();
}

/**
 * Gender is a property of the voice product, not of a person, and it is a hint
 * rather than a fact: it exists so a description narrated by a female voice does
 * not flip to a male one on another machine, which listeners notice immediately
 * in a mixed-voice production.
 *
 * Explicit words in the name win. Otherwise a small table of the voices that
 * actually ship with Windows, macOS/iOS and Android covers most real cases; an
 * unknown voice returns null and simply does not score on gender either way.
 */
const KNOWN_FEMALE = new Set([
  // Windows
  "zira", "hazel", "susan", "catherine", "linda", "heera", "elsa", "irina",
  // macOS / iOS
  "samantha", "victoria", "allison", "ava", "kate", "moira", "tessa", "fiona",
  "serena", "karen", "veena", "alice", "ellen", "monica", "paulina", "anna",
  "helena", "carmen", "joana", "luciana", "milena", "amelie", "marie", "nora",
  "satu", "yuna", "kyoko", "sara", "alva", "laura", "lekha", "zosia",
]);

const KNOWN_MALE = new Set([
  // Windows
  "david", "mark", "george", "james", "ravi", "pablo", "stefan",
  // macOS / iOS
  "alex", "daniel", "fred", "tom", "oliver", "aaron", "arthur", "gordon",
  "rishi", "xander", "yuri", "jorge", "diego", "juan", "felipe", "luca",
  "thomas", "otoya", "maged", "rocko", "reed", "eddy", "grandpa",
]);

export function inferVoiceGender(name) {
  const short = shortVoiceName(name);
  if (!short) return null;
  if (/\bfemale\b|\bwoman\b/.test(short)) return "female";
  if (/\bmale\b|\bman\b/.test(short)) return "male";
  const first = short.split(" ")[0];
  if (KNOWN_FEMALE.has(first)) return "female";
  if (KNOWN_MALE.has(first)) return "male";
  return null;
}

/** "en-US" -> "en". Tolerates "en_US" and bare "en". */
export function baseLanguage(lang) {
  if (!lang || typeof lang !== "string") return "";
  return lang.toLowerCase().replace("_", "-").split("-")[0];
}

/**
 * Describe a voice in terms that survive leaving this machine. Stamped onto a
 * cue at authoring time so the resolver has something to work with beyond a
 * name that may not exist anywhere else.
 */
export function describeVoice(voice) {
  if (!voice) return null;
  return {
    name: voice.name,
    lang: voice.lang || "",
    gender: inferVoiceGender(voice.name),
    local: voice.localService !== false,
  };
}

// Scores are additive and deliberately far apart, so the ordering they produce
// can be read off the table rather than traced through arithmetic.
const SCORE = {
  EXACT_NAME: 1000, // the author's actual choice, present on this machine
  SAME_PERSONA: 400, // "Microsoft Zira" for a cue authored on "Zira Desktop"
  EXACT_LOCALE: 200, // en-US for en-US
  BASE_LANGUAGE: 90, // en-GB for en-US: an accent change, not a language change
  WRONG_LANGUAGE: -600, // reading English text with a French voice is unusable
  GENDER_MATCH: 60,
  GENDER_MISMATCH: -40,
  LOCAL_SERVICE: 50, // no round trip, works offline
  LOCAL_SERVICE_OFFLINE: 400, // offline, a network voice cannot speak at all
  // Deliberately smaller than the gender swing (+60 match against −40
  // mismatch). "ok" means measured working; "unprobed" means not yet tried,
  // which is not evidence of anything. Scored higher, the probe bonus
  // outranked a gender match and sent a female-narrated description to a male
  // voice purely because that one happened to have been probed first.
  PROBE_OK: 30,
  PROBE_FAILED: -5000, // measured refusing to speak; kept only as a last resort
  IS_DEFAULT: 10, // a tie-break between equals, nothing more
};

/**
 * Score one available voice against what the cue asked for.
 * Exported so `evResolveVoice()` can show the reasoning, not just the answer.
 */
export function scoreVoice({ voice, request, voiceStatus = {}, online = true }) {
  if (!voice) return { score: -Infinity, reasons: ["no voice"] };
  const reasons = [];
  let score = 0;

  const add = (points, why) => {
    if (!points) return;
    score += points;
    reasons.push(`${points > 0 ? "+" : ""}${points} ${why}`);
  };

  const wantName = request.name || "";
  const wantLang = request.lang || "";
  const wantGender = request.gender || null;

  if (wantName && voice.name === wantName) {
    add(SCORE.EXACT_NAME, "exact name");
  } else if (wantName && shortVoiceName(voice.name) === shortVoiceName(wantName)) {
    add(SCORE.SAME_PERSONA, "same voice persona");
  }

  if (wantLang) {
    const wantBase = baseLanguage(wantLang);
    const haveBase = baseLanguage(voice.lang);
    if (voice.lang && voice.lang.toLowerCase() === wantLang.toLowerCase()) {
      add(SCORE.EXACT_LOCALE, `locale ${voice.lang}`);
    } else if (wantBase && haveBase && wantBase === haveBase) {
      add(SCORE.BASE_LANGUAGE, `language ${haveBase}`);
    } else if (wantBase && haveBase) {
      // Heavily penalised rather than excluded: on a machine with no matching
      // language at all, a wrong-language voice still beats total silence.
      add(SCORE.WRONG_LANGUAGE, `wrong language (${haveBase} for ${wantBase})`);
    }
  }

  if (wantGender) {
    const haveGender = inferVoiceGender(voice.name);
    if (haveGender === wantGender) add(SCORE.GENDER_MATCH, `${haveGender} voice`);
    else if (haveGender) add(SCORE.GENDER_MISMATCH, `${haveGender}, wanted ${wantGender}`);
  }

  const isLocal = voice.localService !== false;
  if (isLocal) add(online ? SCORE.LOCAL_SERVICE : SCORE.LOCAL_SERVICE_OFFLINE, "local voice");

  const status = voiceStatus[voice.name];
  if (status === "ok") add(SCORE.PROBE_OK, "probed working");
  else if (status === "failed") add(SCORE.PROBE_FAILED, "probed refusing to speak");

  if (voice.default) add(SCORE.IS_DEFAULT, "browser default");

  return { score, reasons };
}

/**
 * Turn one preference into an ordered chain of candidates present on this
 * machine, best first.
 *
 * The caller is expected to try each in turn and, having exhausted the chain,
 * speak with no `voice` set at all. That terminator is not included here
 * because it is not a voice — it is the absence of a request, and it is the
 * only thing that works on every browser.
 *
 * @param {Object}   opts
 * @param {Object}   opts.request      - { name, lang, gender } — any may be absent
 * @param {Array}    opts.voices       - SpeechSynthesisVoice[] from getVoices()
 * @param {Object}   opts.voiceStatus  - name -> "ok" | "failed", from the probe
 * @param {boolean}  opts.online       - navigator.onLine
 * @param {number}   opts.max          - chain length cap
 * @returns {Array} SpeechSynthesisVoice[]
 */
export function resolveVoiceChain({
  request = {},
  voices = [],
  voiceStatus = {},
  online = true,
  max = 4,
} = {}) {
  if (!Array.isArray(voices) || voices.length === 0) return [];

  // A cue that names no voice still deserves a sensible reading: fall back to
  // the document language, then the browser's.
  const effective = { ...request };
  if (!effective.lang) {
    effective.lang =
      (typeof navigator !== "undefined" && navigator.language) || "en-US";
  }
  if (!effective.gender && effective.name) {
    effective.gender = inferVoiceGender(effective.name);
  }

  const scored = voices
    .map((voice) => ({ voice, ...scoreVoice({ voice, request: effective, voiceStatus, online }) }))
    .sort((a, b) => b.score - a.score);

  // Never offer a voice already measured refusing to speak unless there is
  // genuinely nothing else — one failed candidate is kept so that a stale
  // "failed" verdict (a voice pack repaired, a driver reinstalled) still gets
  // one chance to prove itself rather than being locked out forever.
  const usable = scored.filter((s) => voiceStatus[s.voice.name] !== "failed");
  const failed = scored.filter((s) => voiceStatus[s.voice.name] === "failed");
  const ordered = usable.concat(failed.slice(0, 1));

  return ordered.slice(0, max).map((s) => s.voice);
}

/**
 * The chain with its reasoning attached, for `evResolveVoice()` and for
 * anything that needs to explain a choice to a human.
 */
export function explainVoiceChain({ request = {}, voices = [], voiceStatus = {}, online = true } = {}) {
  const chain = resolveVoiceChain({ request, voices, voiceStatus, online, max: voices.length });
  return chain.map((voice, index) => {
    const { score, reasons } = scoreVoice({
      voice,
      request: {
        ...request,
        lang: request.lang || (typeof navigator !== "undefined" && navigator.language) || "en-US",
        gender: request.gender || inferVoiceGender(request.name || ""),
      },
      voiceStatus,
      online,
    });
    return {
      rank: index + 1,
      name: voice.name,
      lang: voice.lang,
      local: voice.localService !== false,
      gender: inferVoiceGender(voice.name),
      probe: voiceStatus[voice.name] || "unprobed",
      score,
      why: reasons.join(", "),
    };
  });
}
