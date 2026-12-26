import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ChatMessage, Expense, FarmField, FarmerProfile, Harvest, Lang, WeatherInfo, PendingPestPhoto, PestScanRecord, PestTreatment, Scan, Task } from '@/types';

export const MAX_PENDING_PESTS = 5;
import { INITIAL_SCANS, INITIAL_TASKS } from '@/data/farm';

interface AppState {
  lang: Lang;
  /** null until the farmer registers or signs in */
  profile: FarmerProfile | null;
  /** Supabase user id of the signed-in farmer (null = not signed in / cloud not set up) */
  userId: string | null;
  /** farmer's country (set at registration); treatments follow its rules */
  country: string;
  /** organic farm: never show chemical sprays */
  organicOnly: boolean;
  scans: Scan[];
  fields: FarmField[];
  expenses: Expense[];
  harvests: Harvest[];
  weather: WeatherInfo | null;
  pestScans: PestScanRecord[];
  pendingPests: PendingPestPhoto[];
  tasks: Task[];
  chat: ChatMessage[];
  voiceReplies: boolean;
  setLang: (lang: Lang) => void;
  /** save the registration (or an edit of it); country and organic mode follow it.
   *  fresh = a new farmer: start with an empty history (no earlier scans, tasks or chat) */
  register: (profile: FarmerProfile, fresh: boolean) => void;
  /** forget this farmer and all their data on this phone (to register someone else) */
  signOut: () => void;
  setUserId: (id: string | null) => void;
  /** after sign-in: replace this phone's data with the farmer's cloud copy */
  loadFarmer: (userId: string, profile: FarmerProfile, lang: Lang, data: Record<string, unknown>) => void;
  setCoords: (coords: [number, number]) => void;
  setWeather: (w: WeatherInfo | null) => void;
  addField: (f: FarmField) => void;
  removeField: (id: string) => void;
  addExpense: (e: Expense) => void;
  removeExpense: (id: string) => void;
  addHarvest: (h: Harvest) => void;
  removeHarvest: (id: string) => void;
  setCountry: (country: string) => void;
  setOrganicOnly: (on: boolean) => void;
  addScan: (scan: Scan) => void;
  addPestScan: (scan: PestScanRecord) => void;
  setPestPlan: (id: string, plan: PestTreatment) => void;
  /** returns false when the queue is full */
  queuePestPhoto: (photo: PendingPestPhoto) => boolean;
  removePendingPest: (id: string) => void;
  toggleTask: (id: string) => void;
  addTask: (task: Omit<Task, 'id' | 'done'>) => Task;
  addMessage: (msg: ChatMessage) => void;
  clearChat: () => void;
  setVoiceReplies: (on: boolean) => void;
}

/** A new farmer's history starts empty (no sample scans, tasks or chat). */
const EMPTY_HISTORY = { scans: [], pestScans: [], pendingPests: [], tasks: [], chat: [], fields: [], expenses: [], harvests: [], weather: null };

export const uid = () => Math.random().toString(36).slice(2, 10);

// Falls back to memory when localStorage is unavailable (private mode, blocked storage).
const safeStorage = createJSONStorage(() => {
  try {
    const k = '__evo_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    const mem = new Map<string, string>();
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
  }
});

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      lang: 'en',
      profile: null,
      userId: null,
      country: 'Sri Lanka',
      organicOnly: false,
      scans: INITIAL_SCANS,
      fields: [],
      expenses: [],
      harvests: [],
      weather: null,
      pestScans: [],
      pendingPests: [],
      tasks: INITIAL_TASKS,
      chat: [],
      voiceReplies: true,
      setLang: (lang) => set({ lang }),
      register: (profile, fresh) =>
        set({ profile, country: profile.country, organicOnly: profile.organicOnly, ...(fresh ? EMPTY_HISTORY : {}) }),
      signOut: () => set({ profile: null, userId: null, ...EMPTY_HISTORY }),
      setUserId: (userId) => set({ userId }),
      loadFarmer: (userId, profile, lang, data) => {
        const list = <T,>(k: string) => (Array.isArray(data[k]) ? (data[k] as T[]) : []);
        set({
          ...EMPTY_HISTORY,
          userId,
          profile,
          lang,
          country: profile.country,
          organicOnly: profile.organicOnly,
          fields: list('fields'),
          scans: list('scans'),
          pestScans: list('pestScans'),
          tasks: list('tasks'),
          expenses: list('expenses'),
          harvests: list('harvests'),
          chat: list('chat'),
        });
      },
      setCoords: (coords) => set((s) => (s.profile ? { profile: { ...s.profile, coords } } : {})),
      setWeather: (weather) => set({ weather }),
      addField: (f) => set((s) => ({ fields: [...s.fields, f] })),
      removeField: (id) =>
        set((s) => ({
          fields: s.fields.filter((f) => f.id !== id),
          tasks: s.tasks.map((t) => (t.fieldId === id ? { ...t, fieldId: undefined } : t)),
          scans: s.scans.map((x) => (x.fieldId === id ? { ...x, fieldId: undefined } : x)),
        })),
      addExpense: (e) => set((s) => ({ expenses: [e, ...s.expenses] })),
      removeExpense: (id) => set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) })),
      addHarvest: (h) => set((s) => ({ harvests: [h, ...s.harvests] })),
      removeHarvest: (id) => set((s) => ({ harvests: s.harvests.filter((h) => h.id !== id) })),
      setCountry: (country) => set({ country }),
      setOrganicOnly: (organicOnly) => set({ organicOnly }),
      addScan: (scan) => set((s) => ({ scans: [scan, ...s.scans].slice(0, 50) })),
      addPestScan: (scan) => set((s) => ({ pestScans: [scan, ...s.pestScans].slice(0, 50) })),
      setPestPlan: (id, plan) => set((s) => ({ pestScans: s.pestScans.map((p) => (p.id === id ? { ...p, plan } : p)) })),
      queuePestPhoto: (photo) => {
        if (get().pendingPests.length >= MAX_PENDING_PESTS) return false;
        set((s) => ({ pendingPests: [...s.pendingPests, photo] }));
        return true;
      },
      removePendingPest: (id) => set((s) => ({ pendingPests: s.pendingPests.filter((p) => p.id !== id) })),
      toggleTask: (id) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),
      addTask: (task) => {
        const created: Task = { ...task, id: uid(), done: false };
        set((s) => ({ tasks: [...s.tasks, created] }));
        return created;
      },
      addMessage: (msg) => set((s) => ({ chat: [...s.chat, msg].slice(-60) })),
      clearChat: () => set({ chat: [] }),
      setVoiceReplies: (voiceReplies) => set({ voiceReplies }),
    }),
    // bump the version when the demo data changes; old saved data is replaced by the new defaults
    { name: 'evo-app', storage: safeStorage, version: 2, migrate: () => ({}) as AppState },
  ),
);
