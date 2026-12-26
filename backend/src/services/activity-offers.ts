import { activityCatalogue } from "../activity-catalogue.js";

export function allowsPlayersUnder12(slug: string) {
  return slug === "gel-blaster-rifle" || slug === "vector-gel";
}

// Catalogue fields override older MongoDB values. Keep database-only fields
// such as capacity and any shot count the catalogue doesn't specify.
export function activityOffer(slug: string) {
  return activityCatalogue.find((item) => item.slug === slug);
}
