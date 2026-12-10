"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useBookingAvailability } from "@/lib/booking-availability";
import { useBooking } from "@/store/booking";
import { Button } from "./ui/button";

const storageKey = "tfp-first-visit-dialog-seen";
let shownThisPage = false;

export function FirstVisitDialog() {
  const [open, setOpen] = useState(false);
  const bookingOpen = useBooking((state) => state.open);
  const showBooking = useBooking((state) => state.show);
  const availability = useBookingAvailability();

  useEffect(() => {
    if (shownThisPage || bookingOpen) return;

    try {
      if (window.localStorage.getItem(storageKey)) return;
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Keep the pop-up to one view during this page load if storage is blocked.
    }

    shownThisPage = true;
    setOpen(true);
  }, [bookingOpen]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="first-visit-dialog">
          <div className="first-visit-heading">
            <Dialog.Title>Welcome to The Firing Pin!</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Close welcome pop-up">
              <X size={22} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            {availability.closed
              ? "Want to play airsoft? Stop by our arena to check walk-in availability."
              : "Ready to play airsoft? Book your session online or walk in at our arena."}
          </Dialog.Description>
          <div className="first-visit-actions">
            <Dialog.Close asChild>
              <Button type="button" disabled={availability.disabled} onClick={showBooking}>
                {availability.closed ? availability.unavailableLabel : "Book Online"}
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button asChild variant="outline"><Link href="/contact">Plan Your Visit</Link></Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
