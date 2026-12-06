import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { normalizeSticker } from "@/lib/habits/stickers";

export type Habit = {
  id: string;
  name: string;
  sticker: string;
  dailyTarget?: number;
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
export type RemovedHabit = { habit: Habit; logs: LogMap };
export type AddResult = "ok" | "empty" | "duplicate" | "full";

type HabitState = {
  habits: Habit[];
  goals: Goal[];
  logs: LogMap;
  recent: string[];
  add: (name: string, sticker?: string, dailyTarget?: number) => AddResult;
  rename: (id: string, name: string) => AddResult;
  setSticker: (id: string, sticker: string) => void;
  remove: (id: string) => RemovedHabit | null;
  restore: (snapshot: RemovedHabit) => void;
  toggle: (id: string, date: string) => void;
  setDailyCount: (id: string, date: string, count: number) => void;
  setDailyTarget: (id: string, target: number) => void;
  addGoal: (title: string, description: string, deadline: string, targetSteps: number) => AddResult;
  completeGoalStep: (id: string) => void;
  removeGoal: (id: string) => void;
};

const MAX_HABITS = 30;
const MAX_NAME = 40;
const normalize = (name: string) => name.trim().replace(/\s+/g, " ").slice(0, MAX_NAME);

function remember(recent: string[] | undefined, sticker: string): string[] {
  if (!sticker) return recent ?? [];
  return [sticker, ...(recent ?? []).filter((item) => item !== sticker)].slice(0, 24);
}

function sameName(a: string, b: string): boolean {
  return a.toLocaleLowerCase("ru") === b.toLocaleLowerCase("ru");
}

const memoryStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

export const useHabitStore = create<HabitState>()(
  persist(
    (set, get) => ({
      habits: [],
      goals: [],
      logs: {},
      recent: [],
      add: (name, sticker = "", dailyTarget = 1) => {
        const next = normalize(name);
        if (!next) return "empty";
        if (get().habits.some((habit) => sameName(habit.name, next))) return "duplicate";
        if (get().habits.length >= MAX_HABITS) return "full";
        const mark = normalizeSticker(sticker);
        const habit: Habit = { id: crypto.randomUUID(), name: next, sticker: mark, dailyTarget: Math.max(1, Math.min(20, Math.floor(dailyTarget || 1))) };
        set((state) => ({ habits: [...state.habits, habit], recent: remember(state.recent, mark) }));
        return "ok";
      },
      rename: (id, name) => {
        const next = normalize(name);
        if (!next) return "empty";
        const clash = get().habits.some((habit) => habit.id !== id && sameName(habit.name, next));
        if (clash) return "duplicate";
        set((state) => ({ habits: state.habits.map((habit) => (habit.id === id ? { ...habit, name: next } : habit)) }));
        return "ok";
      },
      setSticker: (id, sticker) => {
        const mark = normalizeSticker(sticker);
        if (!get().habits.some((habit) => habit.id === id)) return;
        set((state) => ({
          habits: state.habits.map((item) => (item.id === id ? { ...item, sticker: mark } : item)),
          recent: remember(state.recent, mark),
        }));
      },
      remove: (id) => {
        const habit = get().habits.find((item) => item.id === id);
        if (!habit) return null;
        const prefix = `${id}|`;
        const kept: LogMap = {};
        const removed: LogMap = {};
        for (const [key, value] of Object.entries(get().logs)) {
          if (key.startsWith(prefix)) removed[key] = value;
          else kept[key] = value;
        }
        set({ habits: get().habits.filter((item) => item.id !== id), logs: kept });
        return { habit, logs: removed };
      },
      restore: (snapshot) => set((state) => state.habits.some((habit) => habit.id === snapshot.habit.id)
        ? state
        : { habits: [...state.habits, snapshot.habit], logs: { ...state.logs, ...snapshot.logs } }),
      toggle: (id, date) => {
        const key = `${id}|${date}`;
        set((state) => {
          const logs = { ...state.logs };
          for (const entry of Object.keys(logs)) if (entry === key || entry.startsWith(key + "|")) delete logs[entry];
          if (!Object.keys(state.logs).some((entry) => entry === key || entry.startsWith(key + "|"))) logs[key] = true;
          return { logs };
        });
      },
      setDailyCount: (id, date, count) => set((state) => {
        const logs = { ...state.logs };
        const base = `${id}|${date}`;
        for (const entry of Object.keys(logs)) if (entry === base || entry.startsWith(base + "|")) delete logs[entry];
        const safeCount = Math.max(0, Math.min(20, Math.floor(count)));
        for (let index = 1; index <= safeCount; index += 1) logs[index === 1 ? base : `${base}|${index}`] = true;
        return { logs };
      }),
      setDailyTarget: (id, target) => set((state) => ({
        habits: state.habits.map((habit) => habit.id === id ? { ...habit, dailyTarget: Math.max(1, Math.min(20, Math.floor(target))) } : habit),
      })),
      addGoal: (title, description, deadline, targetSteps) => {
        const cleanTitle = normalize(title);
        if (!cleanTitle) return "empty";
        if (get().goals.some((goal) => sameName(goal.title, cleanTitle))) return "duplicate";
        if (get().goals.length >= 30) return "full";
        const goal: Goal = {
          id: crypto.randomUUID(), title: cleanTitle, description: description.trim().slice(0, 240),
          deadline, targetSteps: Math.max(1, Math.min(999, Math.floor(targetSteps || 1))),
          completedSteps: 0, createdAt: new Date().toISOString(),
        };
        set((state) => ({ goals: [...state.goals, goal] }));
        return "ok";
      },
      completeGoalStep: (id) => set((state) => ({
        goals: state.goals.map((goal) => goal.id === id
          ? { ...goal, completedSteps: Math.min(goal.targetSteps, goal.completedSteps + 1) }
          : goal),
      })),
      removeGoal: (id) => set((state) => ({ goals: state.goals.filter((goal) => goal.id !== id) })),
    }),
    {
      name: "cherta-habits-v1",
      skipHydration: true,
      storage: createJSONStorage(() => typeof window === "undefined" ? memoryStorage : localStorage),
      partialize: (state) => ({ habits: state.habits, goals: state.goals, logs: state.logs, recent: state.recent }),
    },
  ),
);

export function logKey(id: string, date: string): string { return `${id}|${date}`; }

export function doneDates(logs: LogMap, id: string): Set<string> {
  const prefix = `${id}|`;
  const dates = new Set<string>();
  for (const key of Object.keys(logs)) if (key.startsWith(prefix)) dates.add(key.slice(prefix.length).split("|")[0]);
  return dates;
}

export function dailyCount(logs: LogMap, id: string, date: string): number {
  const base = `${id}|${date}`;
  return Object.keys(logs).filter((key) => key === base || key.startsWith(base + "|")).length;
}
