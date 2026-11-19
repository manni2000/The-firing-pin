"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Camera, Play, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { featuredVenueMedia, venueGallery } from "@/lib/venue-media";

export function MediaGallery({ className = "", featuredOnly = false }: { className?: string; featuredOnly?: boolean }) {
  if (featuredOnly) {
    return (
      <section className={`venue-media ${className}`} aria-labelledby="venue-media-title">
        <div className="venue-media-heading">
          <h2 id="venue-media-title">Inside The Firing Pin</h2>
          <Link className="text-link" href="/gallery">View full gallery <ArrowUpRight size={17} /></Link>
        </div>
        <MediaGrid items={featuredVenueMedia} />
      </section>
    );
  }
  return (
    <section className={`venue-media gallery-section ${className}`} id="gallery-media" aria-labelledby="gallery-media-title">
      <div className="venue-media-heading"><h2 id="gallery-media-title">Photos and videos</h2></div>
      <MediaGrid items={venueGallery} />
    </section>
  );
}

function MediaGrid({ items }: { items: readonly (typeof venueGallery)[number][] }) {
  return (
    <div className="venue-media-grid">
      {items.map((item) => (
        <Dialog.Root key={item.url}>
          <Dialog.Trigger className="venue-media-card" data-media-kind={item.kind}>
            <span className="venue-media-preview">
              <Image
                src={item.kind === "video" ? item.poster : item.url}
                alt=""
                fill
                sizes="(max-width: 700px) 50vw, (max-width: 1000px) 33vw, 25vw"
              />
              <span className="venue-media-icon" aria-hidden="true">
                {item.kind === "video" ? <Play size={19} /> : <Camera size={19} />}
              </span>
            </span>
            <span className="venue-media-label">
              <strong>{item.title}</strong>
              <small>{item.kind === "video" ? "Video" : "Photo"}</small>
            </span>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="media-lightbox venue-media-lightbox">
              <Dialog.Close className="icon-button media-close" aria-label="Close gallery preview">
                <X />
              </Dialog.Close>
              <Dialog.Title>{item.title}</Dialog.Title>
              <Dialog.Description>{item.description}</Dialog.Description>
              {item.kind === "video" ? (
                <video
                  src={item.url}
                  poster={item.poster}
                  aria-label={item.title}
                  muted
                  playsInline
                  controls
                  preload="metadata"
                />
              ) : (
                <Image src={item.url} alt={item.description} width={960} height={1280} sizes="90vw" />
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ))}
    </div>
  );
}
