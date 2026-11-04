"use client";
import { useBookingAvailability } from "@/lib/booking-availability";
import { useEffect,useState } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/lib/auth";
import { ApiError } from "@/lib/api";
export function authDestination(destination: string, start = false) {
  return (
    "/register?next=" +
    encodeURIComponent(destination) +
    (start ? "&start=1" : "")
  );
}
export function BookingAccess({
  children,
  destination,
}: {
  children: React.ReactNode;
  destination: "/booking" | "/checkout";
}) {
  const availability = useBookingAvailability();
  const auth = useCurrentUser();
  const router = useRouter();
  const signedIn = !!auth.data?.fullName;
  const unavailable =
    auth.isError &&
    !(auth.error instanceof ApiError && auth.error.status === 401);
  const rateLimited=auth.error instanceof ApiError&&auth.error.status===429;
  const retryAt=auth.error instanceof ApiError && rateLimited ? auth.error.retryAt??0:0;
  const [retrySeconds,setRetrySeconds]=useState(0);
  useEffect(()=>{const update=()=>setRetrySeconds(Math.max(0,Math.ceil((retryAt-Date.now())/1000)));update();if(!retryAt)return;const timer=setInterval(update,1000);return()=>clearInterval(timer);},[retryAt]);
  useEffect(() => {
    if (!availability.disabled && !auth.isPending && !signedIn && !unavailable)
      router.replace(authDestination(destination, destination === "/booking"));
  }, [availability.disabled, auth.isPending, signedIn, unavailable, destination, router]);
  if (availability.closed) return <div className="access-check" role="status"><h2>{availability.unavailableLabel}</h2><p>Please check back later for available sessions.</p></div>;
  if (signedIn) return <>{children}</>;
  return (
    <div className="access-check" role="status">
      <span className="eyebrow">YOUR EXPERIENCE, ALL TOGETHER</span>
      <h2>
        {rateLimited?'Please pause for a moment.':unavailable
          ? "We couldn’t check your account."
          : "Getting your experience ready…"}
      </h2>
      <p>
        {rateLimited?(retrySeconds>0?`Account checks are temporarily limited. Try again in ${retrySeconds} seconds.`:'You can check your account again now.'):unavailable
          ? "Please try again to continue with your booking."
          : "Checking your sign-in so your bookings stay in your account."}
      </p>
      {unavailable && (
        <button className="btn btn-primary" disabled={rateLimited&&retryAt>Date.now()} onClick={() => auth.refetch()}>
          {rateLimited&&retrySeconds>0?`Try again in ${retrySeconds}s`:'Try again'}
        </button>
      )}
    </div>
  );
}
