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

export function prepareClubAudio(locale) {
  if (!token || !["en-US", "en-GB"].includes(locale)) return Promise.resolve(null);
  if (!packs.has(locale)) {
    const entry = {};
    const secret = token;
    entry.promise = (async () => {
      const response = await fetch("./archives/speaking-club-audio-" + locale + ".bin", {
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
      if (packs.get(locale) === entry) packs.delete(locale);
      return null;
    });
    packs.set(locale, entry);
  }
  return packs.get(locale).promise;
}

export function clubClip(locale, text) {
  const clips = packs.get(locale)?.clips;
  return clips && Object.hasOwn(clips, text)
    ? Uint8Array.from(atob(clips[text]), c => c.charCodeAt(0))
    : null;
}
