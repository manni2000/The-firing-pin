import { activityCatalogue } from "../activity-catalogue.js";

export function allowsPlayersUnder12(slug: string) {
  return slug === "gel-blaster-rifle" || slug === "vector-gel";
}

// Apply the same public offer to listings and server-calculated quotes.
export function activityOffer(slug: string) {
  const activity = activityCatalogue.find((item) => item.slug === slug);
  if (!activity || !("originalPrice" in activity)) return undefined;
  return { basePrice: activity.basePrice, originalPrice: activity.originalPrice };
}
