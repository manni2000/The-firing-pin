import { activityCatalogue } from "../activity-catalogue.js";

// Apply the same public offer to listings and server-calculated quotes.
export function activityOffer(slug: string) {
  const activity = activityCatalogue.find((item) => item.slug === slug);
  if (!activity || !("originalPrice" in activity)) return undefined;
  return { basePrice: activity.basePrice, originalPrice: activity.originalPrice };
}
