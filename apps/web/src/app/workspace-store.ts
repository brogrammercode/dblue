import { create } from 'zustand';

type Tab = { id: string; name: string };
interface WorkspaceStore {
  tabs: Tab[];
  open: (tab: Tab) => void;
  close: (id: string) => void;
  clear: () => void;
}
export const useWorkspace = create<WorkspaceStore>((set) => ({
  tabs: [],
  open: tab => set(state => ({ tabs: state.tabs.some(item => item.id === tab.id) ? state.tabs.map(item => item.id === tab.id ? tab : item) : [...state.tabs, tab] })),
  close: id => set(state => ({ tabs: state.tabs.filter(tab => tab.id !== id) })),
  clear: () => set({ tabs: [] }),
}));
