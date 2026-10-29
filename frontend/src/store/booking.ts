import { create } from "zustand";
type State = {
  open: boolean;
  date: string;
  slot: any;
  participants: number;
  items: Record<string, number>;
  show: () => void;
  hide: () => void;
  setDate: (date: string) => void;
  setSlot: (slot: any) => void;
  setParticipants: (n: number) => void;
  setItem: (id: string, n: number) => void;
  resetBooking: () => void;
};
export const useBooking = create<State>()((set) => ({
      open: false,
      date: "",
      slot: null,
      participants: 1,
      items: {},
      show: () => set({ open: true }),
      hide: () => set({ open: false }),
      setDate: (date) =>
        set((s) => (date === s.date ? { date } : { date, slot: null })),
      setSlot: (slot) => set({ slot }),
      setParticipants: (participants) => set({ participants }),
      setItem: (id, n) =>
        set((s) => ({ items: { ...s.items, [id]: Math.max(0, n) } })),
      resetBooking: () =>
        set({ date: "", slot: null, participants: 1, items: {} }),
    }));
