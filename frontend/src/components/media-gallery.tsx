"use client";
import { useState } from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { assetUrl, mediaAssets } from "@/lib/media";
export function MediaGallery({ limit }: { limit?: number }) {
  const assets=mediaAssets;
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState<any>(null);
  const images = [
    ...assets
      .filter((m) => m.inGallery)
      .map((m) => ({ ...m, _id: m._id ?? m.url })),
  ];
  const categories = ["All", ...new Set(images.map((m) => m.category))];
  const shown = images
    .filter((m) => !limit || !["about", "experience"].includes(m.placement))
    .filter((m) => category === "All" || m.category === category)
    .slice(0, limit);
  return (
    <>
      {!limit && (
        <div className="gallery-filters">
          {categories.map((c) => (
            <button
              key={c}
              className={category === c ? "selected" : ""}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <div className={limit ? "media-home-grid" : "gallery-grid"}>
        {shown.map((m) => (
          <button
            key={m.url}
            className="gallery-item"
            onClick={() => setSelected(m)}
            aria-label={"View " + m.title}
          >
            <Image
              src={assetUrl(m.url)}
              alt={m.alt}
              width={m.width ?? 900}
              height={m.height ?? 650}
              sizes="(max-width: 700px) 100vw, 33vw"
              loading="lazy"
            />
            <span>
              {m.title}
              {m.illustrative && <small>ILLUSTRATIVE VISUAL</small>}
            </span>
          </button>
        ))}
      </div>
      <Dialog.Root
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="media-lightbox">
            <Dialog.Close
              className="icon-button media-close"
              aria-label="Close image"
            >
              <X />
            </Dialog.Close>
            <Dialog.Title>{selected?.title}</Dialog.Title>
            <Dialog.Description>
              {selected?.illustrative
                ? "Illustrative visualization. Not the actual The Firing Pin venue or its exact equipment."
                : selected?.description}
            </Dialog.Description>
            {selected && (
              <Image
                src={assetUrl(selected.url)}
                loading="eager"
                alt={selected.alt}
                width={selected.width ?? 1536}
                height={selected.height ?? 1024}
                sizes="90vw"
              />
            )}
            {selected?.credit && <p className="small">{selected.credit}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
