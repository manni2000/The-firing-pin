"use client";
import Image from "next/image";
import { Clock, Target } from "lucide-react";
import { api, money, type Activity } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { activityImage } from "@/lib/media";
import { activityCatalogue } from "@/lib/activity-catalogue";
export function ActivityCards({ limit, aboveFold = false }: { limit?: number; aboveFold?: boolean }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["activities"],
    queryFn: () => api<Activity[]>("/activities"),
  });
  if (isPending) return <p role="status">Loading experiences…</p>;
  if (isError && !data) return <div role="alert"><p>Unable to load experiences.</p><button type="button" onClick={() => refetch()}>Try again</button></div>;
  if (!data?.length) return <p>No experiences are available right now.</p>;
  return (
    <>
        <div className="experience-grid">
          {data.slice(0, limit).map((activity, i) => {
            const catalogueItem = activityCatalogue.find((item) => item.slug === activity.slug);
            const originalPrice = activity.originalPrice ?? (
              catalogueItem && "originalPrice" in catalogueItem ? catalogueItem.originalPrice : undefined
            );
            const a = { ...activity, originalPrice };
            return (
            <article className="experience-card" key={a.slug}>
              <div className="card-image">
                <Image
                  src={activityImage(a).src}
                  alt={activityImage(a).alt}
                  fill
                  loading={i === 0 || (aboveFold && i < 3) ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : "auto"}
                  sizes="(max-width: 700px) 100vw, 33vw"
                />
                <span className="card-tag">
                  {i === 0
                    ? "GREAT FOR FIRST-TIMERS"
                    : a.category.toUpperCase()}
                </span>
                <span className="image-number">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="card-content">
                <div className="card-meta">
                  <span>
                    <Clock size={13} />
                    {a.durationMinutes === 60 ? "1 hour" : `${a.durationMinutes} min`}
                  </span>
                  <span>
                    <Target size={13} />
                    {a.shotCount != null
                      ? a.shotCount + " shots"
                      : "Supervised session"}
                  </span>
                </div>
                <h3>{a.name}</h3>
                <p>{a.description}</p>
                <div className="card-bottom">
                  <span>
                    <small>STARTING FROM</small>
                    {a.originalPrice != null && a.originalPrice > a.basePrice && (
                      <del className="card-original-price" aria-label={`Original price ${money(a.originalPrice)}`}>
                        {money(a.originalPrice)}
                      </del>
                    )}
                    <b>
                      {money(a.basePrice)}
                      <em>/ person</em>
                    </b>
                    {a.originalPrice != null && a.originalPrice > a.basePrice && (
                      <span className="card-savings">
                        Save {money(a.originalPrice - a.basePrice)} &middot; {Number(((a.originalPrice - a.basePrice) / a.originalPrice * 100).toFixed(1))}% off
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </article>
          );
          })}

        </div>
    </>
  );
}
