import type { Ad } from "./types";
import { adRunStatus, parseLocalDate } from "./adSchedule";
import { toSafeUrl } from "./utils";

export interface PublishIssue {
  level: "error" | "warning";
  adId: string;
  adName: string;
  message: string;
}

/**
 * Checks the draft before it goes live.
 * Errors block publishing (broken data the public would see); warnings can be published anyway.
 */
export function validateForPublish(ads: Ad[], placements: Record<string, string[]>): PublishIssue[] {
  const placed = new Set(Object.values(placements).flat());
  const out: PublishIssue[] = [];

  for (const ad of ads) {
    const name = ad.name.trim() || "Untitled ad";
    const add = (level: PublishIssue["level"], message: string) => out.push({ level, adId: ad.id, adName: name, message });
    const isPlaced = placed.has(ad.id);
    const creatives = ad.creatives ?? [];

    if (!ad.name.trim()) add("error", "Give this ad a name.");
    if (ad.customW !== undefined && (ad.customW < 80 || ad.customW > 1200)) add("error", "Width must be between 80 and 1200 px.");
    if (ad.customH !== undefined && (ad.customH < 30 || ad.customH > 600)) add("error", "Height must be between 30 and 600 px.");

    if (ad.durationDays && !parseLocalDate(ad.startsAt)) add("error", "Pick a start date for the run dates.");

    if (isPlaced && creatives.length === 0) add("error", "It is placed in a slot but has no picture yet.");
    creatives.forEach((c, i) => {
      const label = `Picture ${i + 1}`;
      if (!c.media) add("error", `${label} has no image, GIF or video.`);
      if (c.linkUrl && !toSafeUrl(c.linkUrl)) add("error", `${label} has an invalid link. Use a web address like https://example.com.`);
      else if (!c.linkUrl && c.media && isPlaced) add("warning", `${label} has no link, so clicking it does nothing.`);
    });

    if (isPlaced) {
      if (!ad.active) add("warning", "It is paused, so it won't show even though it is placed.");
      const run = adRunStatus(ad);
      if (run.state === "ended") add("warning", `Its run dates are over (${run.label.toLowerCase()}), so it won't show.`);
      if (run.state === "scheduled") add("warning", `It won't show until its start date (${run.label.toLowerCase()}).`);
    } else if (creatives.length > 0) {
      out.push({ level: "warning", adId: ad.id, adName: name, message: "It isn't placed in any slot, so visitors won't see it." });
    }
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "error" ? -1 : 1));
}
