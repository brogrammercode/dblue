import type { ReactNode } from 'react';
import { create } from 'zustand';

interface WorkspaceSlots {
  headerTitle: string | null;
  sidebar: ReactNode | null;
  subHeader: ReactNode | null;
  inspector: ReactNode | null;
  inspectorLabel: string;
  onCloseInspector: (() => void) | null;
  setSlots: (next: Partial<Omit<WorkspaceSlots, 'setSlots' | 'clear'>>) => void;
  clear: () => void;
}

export const useWorkspace = create<WorkspaceSlots>(set => ({
  headerTitle: null,
  sidebar: null,
  subHeader: null,
  inspector: null,
  inspectorLabel: 'Details',
  onCloseInspector: null,
  setSlots: next => set(state => ({ ...state, ...next })),
  clear: () => set({
    headerTitle: null,
    sidebar: null,
    subHeader: null,
    inspector: null,
    inspectorLabel: 'Details',
    onCloseInspector: null,
  }),
}));
