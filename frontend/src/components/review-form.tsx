"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "@/lib/api";
import { Button } from "./ui/button";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Please enter a valid phone number.").refine(v => v.replace(/\D/g, "").length >= 7, "Please enter a valid phone number."),
  email: z.email("Please enter a valid email address.").max(254),
  experience: z.string().trim().min(10, "Please share at least 10 characters.").max(2000),
  rating: z.string().regex(/^[1-5]$/, "Please choose a rating."),
});
type Fields = z.infer<typeof schema>;

export function ReviewForm() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const { register, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = useForm<Fields>({ resolver: zodResolver(schema), defaultValues: { rating: "" } });
  const rating = Number(watch("rating"));
  async function submit(values: Fields) {
    setError("");
    try {
      await api("/reviews", { method: "POST", body: JSON.stringify({ ...values, rating: Number(values.rating) }) });
      reset();
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to send your review. Please try again.");
    }
  }
  return <div className="review-feedback">
    <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild><Button>Rate us</Button></Dialog.Trigger>
    <Dialog.Portal>
    <Dialog.Overlay className="review-modal-overlay" />
    <Dialog.Content className="review-form review-modal panel">
      <div className="review-modal-header">
      <Dialog.Close className="review-modal-close" aria-label="Close review form"><X size={22} /></Dialog.Close>
      <Dialog.Title asChild><h3>How was your experience?</h3></Dialog.Title>
      <Dialog.Description>We’d love your feedback. All fields are required; your contact details stay private.</Dialog.Description>
      </div>
      <div className="review-modal-body">
      {sent ? <div role="status"><p>Thank you! Your review has been received.</p><Button variant="ghost" onClick={() => setSent(false)}>Write another review</Button></div> :
        <form id="review-submit-form" onSubmit={handleSubmit(submit)} noValidate>
          <fieldset disabled={isSubmitting} className="review-fields">
            <div className="form-grid">
              {([['name', 'Name', 'text', 'name'], ['phone', 'Phone no', 'tel', 'tel'], ['email', 'Email', 'email', 'email']] as const).map(([key, label, type, complete]) => <div className={key === 'email' ? 'field full' : 'field'} key={key}>
                <label htmlFor={`review-${key}`}>{label}</label>
                <input id={`review-${key}`} type={type} autoComplete={complete} required maxLength={key === 'email' ? 254 : key === 'name' ? 100 : 20} {...register(key)} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `review-${key}-error` : undefined} />
                {errors[key] && <span className="error" id={`review-${key}-error`}>{errors[key]?.message}</span>}
              </div>)}
              <div className="field full">
                <label htmlFor="review-experience">Share your experience</label>
                <textarea id="review-experience" placeholder="What did you enjoy? What could we improve?" required maxLength={2000} {...register("experience")} aria-invalid={!!errors.experience} aria-describedby={errors.experience ? 'review-experience-error' : undefined} />
                {errors.experience && <span className="error" id="review-experience-error">{errors.experience.message}</span>}
              </div>
            </div>
            <fieldset className="review-rating" aria-describedby={errors.rating ? 'review-rating-error' : undefined}>
              <legend>Rate out of 5</legend>
              <div className="review-rating-options">{[1, 2, 3, 4, 5].map(value => <label key={value} className={value <= rating ? 'selected' : ''}>
                <input type="radio" value={String(value)} {...register("rating")} aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} required />
                <span aria-hidden="true">★</span>
              </label>)}<span className="review-rating-caption">{rating ? `${rating} / 5` : 'Choose your stars'}</span></div>
              {errors.rating && <p className="error" id="review-rating-error">{errors.rating.message}</p>}
            </fieldset>
            {error && <p className="notice error" role="alert">{error}</p>}
          </fieldset>
        </form>}
      </div>
      {!sent && <div className="review-modal-footer"><Button form="review-submit-form" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Sending…' : 'Submit review'}</Button></div>}
    </Dialog.Content>
    </Dialog.Portal>
    </Dialog.Root>
  </div>;
}
