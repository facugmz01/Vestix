import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type InterfaceVersion = 'classic' | 'redesign';

interface InterfaceState {
  version: InterfaceVersion;
  setVersion: (version: InterfaceVersion) => void;
}

/** Local, per-browser rollout switch for the parallel admin shell. */
export const useInterfaceStore = create<InterfaceState>()(
  persist(
    (set) => ({
      version: 'classic',
      setVersion: (version) => set({ version }),
    }),
    { name: 'erp-interface-version' },
  ),
);
