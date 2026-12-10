export function normalizePublishedSlug(value) {
  return typeof value === "string" && value.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : "";
}

export function suggestPublishedSlug(name) {
  return name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "").slice(0, 64).replace(/-$/, "");
}

export function publishedDeckSlugFromUrl(link, base) {
  if (link.origin !== base.origin) return "";
  if (link.pathname === base.pathname && link.hash.startsWith("#d=")) return normalizePublishedSlug(link.hash.slice(3));
  const prefix = new URL("d/", base).pathname;
  return link.pathname.startsWith(prefix) ? normalizePublishedSlug(link.pathname.slice(prefix.length).replace(/\/$/, "")) : "";
}

export function publishedDeckPayload(file) {
  const payload = file.trim();
  if (!/^[gj][234]\.[A-Za-z0-9_-]+$/.test(payload)) throw new Error("This published deck file is damaged or incomplete.");
  return payload;
}

export async function fetchPublishedDeckPayload(slug, base) {
  if (!normalizePublishedSlug(slug)) throw new Error("This short deck link is incomplete.");
  const response = await fetch(new URL(`decks/${slug}.txt`, base), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("The published deck could not be loaded. Try again in a moment.");
  return publishedDeckPayload(await response.text());
}
