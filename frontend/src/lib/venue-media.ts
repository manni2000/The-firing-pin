export const rangePhoto = {
  url: encodeURI("/assets/WhatsApp Image 2026-11-19 at 10.21.38 PM.jpeg"),
  alt: "A player aiming down a brightly lit indoor target lane",
};

export const rangeVideo = {
  kind: "video",
  title: "On the range floor",
  url: "/assets/venue/range-floor.mp4",
  poster: "/assets/venue/range-floor.jpg",
  description: "A view of the range floor and its camouflage backdrop.",
} as const;

export const featuredVenueMedia = [
  {
    kind: "photo",
    title: "Inside the shooting lane",
    url: encodeURI("/assets/WhatsApp Image 2026-11-19 at 10.21.39 PM.jpeg"),
    description: "A player aiming at the targets from the shooting lane.",
  },
  rangeVideo,
  {
    kind: "video",
    title: "Along the equipment wall",
    url: "/assets/venue/range-wall.mp4",
    poster: "/assets/venue/range-wall.jpg",
    description: "A video tour of the wall-mounted equipment display.",
  },
  {
    kind: "video",
    title: "Equipment up close",
    url: "/assets/venue/equipment-display.mp4",
    poster: "/assets/venue/equipment-display.jpg",
    description: "A close view of the labelled equipment on display.",
  },
] as const;

function venueClip(file: string, title: string, description: string) {
  return {
    kind: "video",
    title,
    url: `/assets/venue/${file}.mp4`,
    poster: `/assets/venue/${file}.jpg`,
    description,
  } as const;
}

export const venueGallery = [
  ...featuredVenueMedia,
  {
    kind: "photo",
    title: "A closer look at the shooting lane",
    url: rangePhoto.url,
    description: rangePhoto.alt,
  },
  venueClip("camouflage-range", "By the camouflage wall", "A view of the indoor range beside the camouflage wall."),
  venueClip("pistol-wall-detail", "Pistol display close-up", "A close-up of the pistols on the equipment wall."),
  venueClip("display-wall-detail", "A closer look at the display wall", "Another angle on the wall-mounted equipment."),
  venueClip("target-lane-closeup", "At the target wall", "A close-up filmed in front of the target wall."),
  venueClip("range-sign-closeup", "Beside the range sign", "A view of the shooting lane beside The Firing Pin wall signage."),
  venueClip("display-rifle", "Rifle display", "A look at a rifle mounted on the equipment wall."),
  venueClip("range-wall-closeup", "Along the rifle rack", "A closer view of the labelled rifles on display."),
  venueClip("target-lane-detail", "Target wall from another angle", "Another view of the shooting lane and its target graphics."),
] as const;
