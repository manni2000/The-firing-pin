import catalogue from "./media-assets.json";
export type MediaAsset = {
  _id?: string;
  title: string;
  alt: string;
  url: string;
  description?: string;
  placement: string;
  illustrative: boolean;
  inGallery: boolean;
  featured?: boolean;
  category: string;
  sortOrder: number;
  source: string;
  credit?: string;
  license?: string;
  slug?: string;
  width?: number;
  height?: number;
};
export function assetUrl(url: string) {
  return url;
}
export const mediaAssets=catalogue as MediaAsset[];
export function getPlacement(placement: string) {
  const assets=mediaAssets;
  return (
    (placement === "hero" ? assets.find((m) => m.featured) : undefined) ??
    assets.find((m) => m.placement === placement) ??
    (catalogue as MediaAsset[]).find((m) => m.placement === placement)!
  );
}
export function activityImage(a: {
  name: string;
  slug?: string;
}) {
  const current: Record<string, { src: string; alt: string }> = {
    'gel-blaster-rifle': { src: '/images/equipment/m4-viper.webp', alt: 'Illustrative black M4 VIPER BLACK GEL BLASTER with red accents on a charcoal display' },
    'co2-air-pistol': { src: '/images/equipment/sig-sauer-m17.webp', alt: 'Illustrative tan CO₂ air pistol, one of the pistol styles offered' },
    'air-rifle': { src: '/images/equipment/camstar-pxi.webp', alt: 'Illustrative scoped PCP air rifle on a dark studio bench' },
    'precision-combo': { src: '/images/equipment/co2-pistol-rifle-combo.webp', alt: 'Illustrative CO₂ air pistol and CO₂ air rifle arranged together on a charcoal bench' },
    'co2-air-rifle': { src: '/images/equipment/heckler-koch-mp5.webp', alt: 'Illustrative black CO₂ air rifle in professional studio lighting' },
    'colt-m45': { src: '/images/equipment/colt-m45.webp', alt: 'Illustrative Colt M45 CQBP for supervised target shooting' },
    'beretta-m92a1': { src: '/images/equipment/beretta-m92a1.webp', alt: 'Illustrative Umarex Beretta M92A1 for supervised target shooting' },
    'glock-17-gen4': { src: '/images/equipment/glock-17-gen4.webp', alt: 'Illustrative Umarex Glock 17 Gen 4 for supervised target shooting' },
    'vector-gel': { src: '/images/equipment/vector-gel.webp', alt: 'Illustrative Vector Gel Blaster for supervised target shooting' },
    'colt-m45-rifle-combo': { src: '/images/equipment/colt-m45-rifle-combo.webp', alt: 'Illustrative Colt M45 CQBP and Heckler And Koch MP5 KPDW together on a charcoal studio bench' },
    'beretta-m92a1-rifle-combo': { src: '/images/equipment/beretta-m92a1-rifle-combo.webp', alt: 'Illustrative Umarex Beretta M92A1 and Heckler And Koch MP5 KPDW together on a charcoal studio bench' },
    'glock-17-gen4-rifle-combo': { src: '/images/equipment/glock-17-gen4-rifle-combo.webp', alt: 'Illustrative Umarex Glock 17 Gen 4 and Heckler And Koch MP5 KPDW together on a charcoal studio bench' },
  };
  if (a.slug && current[a.slug]) return current[a.slug];
  const fallback = (catalogue as MediaAsset[]).find((m) => m.slug === a.slug);
  return {
    src: fallback?.url ?? "/images/gel-pistol.webp",
    alt: fallback?.alt || a.name + " air-powered sports equipment",
  };
}
