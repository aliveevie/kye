import { create } from "zustand";

type Session = {
  address: `0x${string}` | null;
  setAddress: (a: `0x${string}` | null) => void;
};

export const useSession = create<Session>((set) => ({
  address: null,
  setAddress: (address) => set({ address }),
}));
