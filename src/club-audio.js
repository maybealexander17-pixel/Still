const tokenKey = "still.clubAudioToken";
const packs = new Map();
let token;
try { token = localStorage.getItem(tokenKey); } catch { /* Optional storage. */ }

export function enableClubAudio(value) {
  if (value === token) return;
  token = value;
  packs.clear();
  try { localStorage.setItem(tokenKey, value); } catch { /* Works for this session. */ }
}

export function clubAudioShard(text) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return String((hash >>> 0) % 32).padStart(2, "0");
}

export function prepareClubAudio(locale, text) {
  if (!token || !text || !["en-US", "en-GB"].includes(locale)) return Promise.resolve(null);
  const pack = locale + "-" + clubAudioShard(text);
  if (!packs.has(pack)) {
    const entry = {};
    const secret = token;
    entry.promise = (async () => {
      const response = await fetch("./archives/speaking-club-audio-" + pack + ".bin", {
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error("Club audio could not be loaded.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      const keyBytes = Uint8Array.from(atob(secret.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
      const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12));
      entry.clips = JSON.parse(new TextDecoder().decode(plain));
      return entry.clips;
    })().catch(() => {
      if (packs.get(pack) === entry) packs.delete(pack);
      return null;
    });
    packs.set(pack, entry);
  }
  return packs.get(pack).promise;
}

export function clubClip(locale, text) {
  const clips = packs.get(locale + "-" + clubAudioShard(text))?.clips;
  return clips && Object.hasOwn(clips, text)
    ? Uint8Array.from(atob(clips[text]), c => c.charCodeAt(0))
    : null;
}
