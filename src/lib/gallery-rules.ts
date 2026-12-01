// Limits for event submissions. The description range keeps the public gallery tidy:
// long enough to say something (about 2 sentences), short enough to fit a card.
export const EVENT_CATEGORIES = ["Company event", "Celebration", "Team building", "Life at TCL"] as const;
export const TITLE_MIN = 3;
export const TITLE_MAX = 80;
export const DESC_MIN = 40;
export const DESC_MAX = 280;
export const MAX_PHOTOS = 20;
export const MAX_PHOTO_MB = 8;
export const CATEGORY_MIN = 2;
export const CATEGORY_MAX = 40;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateEventInput(i: { title: string; description: string; date: string; today: string }): string | null {
  const title = i.title.trim();
  const desc = i.description.trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) return `The event title must be ${TITLE_MIN}–${TITLE_MAX} characters.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) return "Please choose the date of the event.";
  if (i.date > i.today) return "The event date cannot be in the future.";
  if (desc.length < DESC_MIN) return `The description is too short (${desc.length}/${DESC_MIN} characters minimum). Tell us a little about the event.`;
  if (desc.length > DESC_MAX) return `The description is too long (${desc.length}/${DESC_MAX} characters maximum).`;
  return null;
}

export function validatePhoto(f: { name: string; type: string; size: number }): string | null {
  if (!PHOTO_TYPES.includes(f.type)) return `${f.name}: only JPG, PNG or WebP images.`;
  if (f.size > MAX_PHOTO_MB * 1024 * 1024) return `${f.name}: larger than ${MAX_PHOTO_MB} MB.`;
  return null;
}

export function validateCategory(name: string): string | null {
  const n = name.trim();
  if (n.length < CATEGORY_MIN || n.length > CATEGORY_MAX) return `The category name must be ${CATEGORY_MIN}–${CATEGORY_MAX} characters.`;
  return null;
}

const cleanCategory = (s: string) => s.trim().replace(/\s+/g, " ");

/** Merges lists of categories, ignoring case and keeping the first spelling met. */
export function mergeCategories(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) for (const raw of list) {
    const c = cleanCategory(raw ?? "");
    if (!c || seen.has(c.toLowerCase())) continue;
    seen.add(c.toLowerCase());
    out.push(c);
  }
  return out;
}

/** Category used by default, and the fallback when a category is deleted. */
export const DEFAULT_CATEGORY: string = EVENT_CATEGORIES[0];

/** The built-in categories cannot be renamed or deleted. */
export const isDefaultCategory = (name: string): boolean =>
  EVENT_CATEGORIES.some((c) => c.toLowerCase() === name.trim().toLowerCase());
