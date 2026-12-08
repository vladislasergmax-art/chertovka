import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { normalizeSticker } from "@/lib/habits/stickers";

export type Habit = {
  id: string;
  name: string;
  sticker: string;
  dailyTarget?: number;
  weekdays?: number[];
};

export type Goal = {
  id: string;
  title: string;
  description: string;
  deadline: string;
  targetSteps: number;
  completedSteps: number;
  createdAt: string;
};

export type LogMap = Record<string, true>;
export type HistoryEntry = { id: string; habitId: string; habitName: string; date: string; at: string; action: "completed" | "uncompleted" | "created" | "renamed" | "removed" | "schedule" | "target" | "sticker" };
export type RemovedHabit = { habit: Habit; logs: LogMap; history: HistoryEntry[] };
export type AddResult = "ok" | "empty" | "duplicate" | "full";

type HabitState = {
  habits: Habit[];
  goals: Goal[];
  logs: LogMap;
  recent: string[];
  history: HistoryEntry[];
  journal: Record<string, string>;
  add: (name: string, sticker?: string, dailyTarget?: number) => AddResult;
  rename: (id: string, name: string) => AddResult;
  setSticker: (id: string, sticker: string) => void;
  remove: (id: string) => RemovedHabit | null;
  restore: (snapshot: RemovedHabit) => void;
  undoCreate: (id: string) => void;
  toggle: (id: string, date: string) => void;
  setDailyCount: (id: string, date: string, count: number) => void;
  setDailyTarget: (id: string, target: number) => void;
  setWeekdays: (id: string, weekdays: number[]) => void;
  setJournal: (date: string, note: string) => void;
  addGoal: (title: string, description: string, deadline: string, targetSteps: number) => AddResult;
  completeGoalStep: (id: string) => void;
  removeGoal: (id: string) => Goal | null;
  restoreGoal: (goal: Goal) => void;
};

const MAX_HABITS = 30;
const MAX_NAME = 40;
const normalize = (name: string) => name.trim().replace(/\s+/g, " ").slice(0, MAX_NAME);
const memoryStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

function remember(recent: string[] | undefined, sticker: string): string[] {
  if (!sticker) return recent ?? [];
  return [sticker, ...(recent ?? []).filter((item) => item !== sticker)].slice(0, 24);
}
function sameName(a: string, b: string): boolean {
  return a.toLocaleLowerCase("ru") === b.toLocaleLowerCase("ru");
}
function historyEntry(habit: Habit, action: HistoryEntry["action"], date = new Date().toISOString().slice(0, 10)): HistoryEntry {
  return { id: crypto.randomUUID(), habitId: habit.id, habitName: habit.name, date, at: new Date().toISOString(), action };
}
function appendHistory(history: HistoryEntry[] = [], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...history].slice(0, 300);
}

export const useHabitStore = create<HabitState>()(
  persist(
    (set, get) => ({
      habits: [], goals: [], logs: {}, recent: [], history: [], journal: {},
      add: (name, sticker = "", dailyTarget = 1) => {
        const next = normalize(name);
        if (!next) return "empty";
        if (get().habits.some((habit) => sameName(habit.name, next))) return "duplicate";
        if (get().habits.length >= MAX_HABITS) return "full";
        const mark = normalizeSticker(sticker);
        const habit: Habit = { id: crypto.randomUUID(), name: next, sticker: mark, dailyTarget: Math.max(1, Math.min(20, Math.floor(dailyTarget || 1))), weekdays: [0,1,2,3,4,5,6] };
        set((state) => ({ habits: [...state.habits, habit], recent: remember(state.recent, mark), history: appendHistory(state.history, historyEntry(habit, "created")) }));
        return "ok";
      },
      rename: (id, name) => {
        const next = normalize(name);
        if (!next) return "empty";
        const clash = get().habits.some((habit) => habit.id !== id && sameName(habit.name, next));
        if (clash) return "duplicate";
        const habit = get().habits.find((item) => item.id === id);
        if (!habit) return "empty";
        const updated = { ...habit, name: next };
        set((state) => ({ habits: state.habits.map((item) => item.id === id ? updated : item), history: appendHistory(state.history, historyEntry(updated, "renamed")) }));
        return "ok";
      },
      setSticker: (id, sticker) => {
        const mark = normalizeSticker(sticker);
        if (!get().habits.some((habit) => habit.id === id)) return;
        set((state) => { const habit = state.habits.find((item) => item.id === id); const updated = habit ? { ...habit, sticker: mark } : null; return { habits: state.habits.map((item) => item.id === id && updated ? updated : item), recent: remember(state.recent, mark), history: updated ? appendHistory(state.history, historyEntry(updated, "sticker")) : state.history }; });
      },
      remove: (id) => {
        const habit = get().habits.find((item) => item.id === id);
        if (!habit) return null;
        const prefix = id + "|";
        const previousHistory = get().history.filter((entry) => entry.habitId === id);
        const kept: LogMap = {};
        const removed: LogMap = {};
        for (const [key, value] of Object.entries(get().logs)) {
          if (key.startsWith(prefix)) removed[key] = value;
          else kept[key] = value;
        }
        set((state) => ({ habits: state.habits.filter((item) => item.id !== id), logs: kept, history: appendHistory(state.history, historyEntry(habit, "removed")) }));
        return { habit, logs: removed, history: previousHistory };
      },
      restore: (snapshot) => set((state) => state.habits.some((habit) => habit.id === snapshot.habit.id) ? state : { habits: [...state.habits, snapshot.habit], logs: { ...state.logs, ...snapshot.logs }, history: [...state.history.filter((entry) => entry.habitId !== snapshot.habit.id), ...(snapshot.history ?? [])].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300) }),
      undoCreate: (id) => set((state) => ({ habits: state.habits.filter((habit) => habit.id !== id), logs: Object.fromEntries(Object.entries(state.logs).filter(([key]) => !key.startsWith(id + "|"))), history: state.history.filter((entry) => entry.habitId !== id) })),
      toggle: (id, date) => {
        const key = id + "|" + date;
        set((state) => {
          const logs = { ...state.logs };
          for (const entry of Object.keys(logs)) if (entry === key || entry.startsWith(key + "|")) delete logs[entry];
          const existed = Object.keys(state.logs).some((entry) => entry === key || entry.startsWith(key + "|"));
          const habit = state.habits.find((item) => item.id === id);
          return { logs: existed ? logs : { ...logs, [key]: true }, history: habit ? appendHistory(state.history, historyEntry(habit, existed ? "uncompleted" : "completed", date)) : state.history };
        });
      },
      setDailyCount: (id, date, count) => set((state) => {
        const logs = { ...state.logs };
        const base = id + "|" + date;
        const previous = Object.keys(logs).filter((entry) => entry === base || entry.startsWith(base + "|")).length;
        for (const entry of Object.keys(logs)) if (entry === base || entry.startsWith(base + "|")) delete logs[entry];
        const safeCount = Math.max(0, Math.min(20, Math.floor(count)));
        for (let index = 1; index <= safeCount; index += 1) logs[index === 1 ? base : base + "|" + index] = true;
        const habit = state.habits.find((item) => item.id === id);
        const history = habit && safeCount !== previous ? appendHistory(state.history, historyEntry(habit, safeCount > previous ? "completed" : "uncompleted", date)) : state.history;
        return { logs, history };
      }),
      setDailyTarget: (id, target) => set((state) => { const habit = state.habits.find((item) => item.id === id); const updated = habit ? { ...habit, dailyTarget: Math.max(1, Math.min(20, Math.floor(target))) } : null; return { habits: state.habits.map((item) => item.id === id && updated ? updated : item), history: updated ? appendHistory(state.history, historyEntry(updated, "target")) : state.history }; }),
      setWeekdays: (id, weekdays) => set((state) => {
        const safeDays = [...new Set(weekdays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort();
        const habit = state.habits.find((item) => item.id === id);
        const updated = habit ? { ...habit, weekdays: safeDays } : null;
        return { habits: state.habits.map((item) => item.id === id && updated ? updated : item), history: updated ? appendHistory(state.history, historyEntry(updated, "schedule")) : state.history };
      }),
      setJournal: (date, note) => set((state) => {
        const journal = { ...state.journal };
        const clean = note.slice(0, 2000);
        if (clean.trim()) journal[date] = clean;
        else delete journal[date];
        return { journal };
      }),
      addGoal: (title, description, deadline, targetSteps) => {
        const cleanTitle = normalize(title);
        if (!cleanTitle) return "empty";
        if (get().goals.some((goal) => sameName(goal.title, cleanTitle))) return "duplicate";
        if (get().goals.length >= 30) return "full";
        const goal: Goal = { id: crypto.randomUUID(), title: cleanTitle, description: description.trim().slice(0, 240), deadline, targetSteps: Math.max(1, Math.min(999, Math.floor(targetSteps || 1))), completedSteps: 0, createdAt: new Date().toISOString() };
        set((state) => ({ goals: [...state.goals, goal] }));
        return "ok";
      },
      completeGoalStep: (id) => set((state) => ({ goals: state.goals.map((goal) => goal.id === id ? { ...goal, completedSteps: Math.min(goal.targetSteps, goal.completedSteps + 1) } : goal) })),
      removeGoal: (id) => {
        const goal = get().goals.find((item) => item.id === id);
        if (!goal) return null;
        set((state) => ({ goals: state.goals.filter((item) => item.id !== id) }));
        return goal;
      },
      restoreGoal: (goal) => set((state) => state.goals.some((item) => item.id === goal.id) ? state : { goals: [...state.goals, goal] }),
    }),
    {
      name: "cherta-habits-v1",
      version: 2,
      migrate: (persisted: unknown) => {
        const old = (persisted && typeof persisted === "object" ? persisted : {}) as Partial<HabitState>;
        return { ...old, habits: (old.habits ?? []).map((habit) => ({ ...habit, weekdays: habit.weekdays ?? [0,1,2,3,4,5,6] })), history: old.history ?? [], journal: old.journal ?? {} };
      },
      skipHydration: true,
      storage: createJSONStorage(() => typeof window === "undefined" ? memoryStorage : localStorage),
      partialize: (state) => ({ habits: state.habits, goals: state.goals, logs: state.logs, recent: state.recent, history: state.history, journal: state.journal }),
    },
  ),
);

export function logKey(id: string, date: string): string { return id + "|" + date; }
export function doneDates(logs: LogMap, id: string): Set<string> {
  const prefix = id + "|";
  const dates = new Set<string>();
  for (const key of Object.keys(logs)) if (key.startsWith(prefix)) dates.add(key.slice(prefix.length).split("|")[0]);
  return dates;
}
export function dailyCount(logs: LogMap, id: string, date: string): number {
  const base = id + "|" + date;
  return Object.keys(logs).filter((key) => key === base || key.startsWith(base + "|")).length;
}
