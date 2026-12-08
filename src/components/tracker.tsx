import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, PointerEvent as ReactPointerEvent } from "react";
import {
  BarChart3, CalendarDays, Check, ChevronLeft, ChevronRight,
  Flame, Goal as GoalIcon, Home, Pencil, Plus, Settings, Smile, Trash2, X, Moon, Sun, Monitor, BookOpen, Download, Sparkles,
} from "lucide-react";
import { StickerSheet } from "@/components/sticker-sheet";
import {
  addDays, currentStreak, daysWord, formatKey, formatLong, formatWeekRange,
  startOfWeek, weekdayLabel,
} from "@/lib/habits/dates";
import {
  dailyCount, doneDates, useHabitStore, type AddResult, type Goal, type Habit, type RemovedHabit,
} from "@/lib/habits/store";

type Tab = "home" | "tracking" | "create" | "journal" | "settings";
type ThemeChoice = "dark" | "light" | "system" | "amoled" | "purple";
type AccentChoice = "green" | "blue" | "violet" | "orange";
const ACCENTS: { id: AccentChoice; label: string; color: string }[] = [{ id: "green", label: "Зелёный", color: "#2f8a5b" }, { id: "blue", label: "Синий", color: "#4386d8" }, { id: "violet", label: "Фиолетовый", color: "#8b69d6" }, { id: "orange", label: "Оранжевый", color: "#d47b42" }];
const THEME_OPTIONS: { id: ThemeChoice; label: string; icon: typeof Moon }[] = [
  { id: "dark", label: "Чёрный", icon: Moon },
  { id: "light", label: "Белый", icon: Sun },
  { id: "system", label: "Сист.", icon: Monitor },
  { id: "amoled", label: "AMOLED", icon: Moon },
  { id: "purple", label: "Purple", icon: Moon },
];
const TAB_ITEMS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Главная", icon: Home },
  { id: "tracking", label: "Прогресс", icon: BarChart3 },
  { id: "journal", label: "Дневник", icon: BookOpen },
  { id: "settings", label: "Настройки", icon: Settings },
];
const SUGGESTIONS = [
  { name: "Вода", sticker: "💧" }, { name: "Прогулка", sticker: "🚶" },
  { name: "Чтение", sticker: "📚" }, { name: "Зарядка", sticker: "🏃" },
  { name: "Растяжка", sticker: "🧘" },
];

function resultMessage(result: AddResult): string | null {
  if (result === "duplicate") return "Такое название уже есть";
  if (result === "full") return "Достигнут лимит в 30 записей";
  if (result === "empty") return "Сначала укажите название";
  return null;
}

export function Tracker() {
  const habits = useHabitStore((state) => state.habits);
  const goals = useHabitStore((state) => state.goals);
  const logs = useHabitStore((state) => state.logs);
  const history = useHabitStore((state) => state.history ?? []);
  const journal = useHabitStore((state) => state.journal ?? {});
  const setJournal = useHabitStore((state) => state.setJournal);
  const setWeekdays = useHabitStore((state) => state.setWeekdays);
  const add = useHabitStore((state) => state.add);
  const addGoal = useHabitStore((state) => state.addGoal);
  const restore = useHabitStore((state) => state.restore);
  const setSticker = useHabitStore((state) => state.setSticker);
  const recent = useHabitStore((state) => state.recent ?? []);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [tourStep, setTourStep] = useState(-1);
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const navGridRef = useRef<HTMLDivElement | null>(null);
  const navPointerRef = useRef<{ pointerId: number; startIndex: number; moved: boolean } | null>(null);
  const suppressNavClick = useRef(false);
  const [navDragIndex, setNavDragIndex] = useState<number | null>(null);
  const themeSwitchRef = useRef<HTMLDivElement | null>(null);
  const themePointerRef = useRef<{ pointerId: number; startIndex: number; moved: boolean } | null>(null);
  const suppressThemeClick = useRef(false);
  const [themeDragIndex, setThemeDragIndex] = useState<number | null>(null);
  const [theme, setTheme] = useState<ThemeChoice>(() => {
    if (typeof window === "undefined") return "system";
    const saved = window.localStorage.getItem("cherta-theme");
    return saved === "dark" || saved === "light" || saved === "system" || saved === "amoled" || saved === "purple" ? saved : "system";
  });
  const [themeAnimation, setThemeAnimation] = useState<{ theme: ThemeChoice; key: number } | null>(null);
  const [accent, setAccent] = useState<AccentChoice>(() => { const value = typeof window !== "undefined" ? window.localStorage.getItem("cherta-accent") : null; return value === "blue" || value === "violet" || value === "orange" ? value : "green"; });
  const [roundness, setRoundness] = useState<"soft" | "round" | "sharp">(() => { const value = typeof window !== "undefined" ? window.localStorage.getItem("cherta-roundness") : null; return value === "soft" || value === "sharp" ? value : "round"; });
  const [cardStyle, setCardStyle] = useState<"classic" | "glass" | "outline">(() => { const value = typeof window !== "undefined" ? window.localStorage.getItem("cherta-card-style") : null; return value === "glass" || value === "outline" ? value : "classic"; });
  const [surfaceOpacity, setSurfaceOpacity] = useState(() => { const value = typeof window !== "undefined" ? Number(window.localStorage.getItem("cherta-opacity")) : 0.94; return Number.isFinite(value) && value >= 0.5 && value <= 1 ? value : 0.94; });
  const [wallpaper, setWallpaper] = useState(() => typeof window !== "undefined" ? window.localStorage.getItem("cherta-wallpaper") ?? "" : "");
  const [liveWallpaper, setLiveWallpaper] = useState(() => typeof window !== "undefined" ? window.localStorage.getItem("cherta-live-wallpaper") ?? "none" : "none");
  const [vibrationEnabled, setVibrationEnabled] = useState(() => typeof window === "undefined" ? true : window.localStorage.getItem("cherta-vibration") !== "false");
  const [draftDailyTarget, setDraftDailyTarget] = useState("1");
  const themeAnimationKey = useRef(0);

  function selectTheme(nextTheme: ThemeChoice) {
    setTheme(nextTheme);
    themeAnimationKey.current += 1;
    setThemeAnimation({ theme: nextTheme, key: themeAnimationKey.current });
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("cherta-theme", theme);
  }, [theme]);
  useEffect(() => { document.documentElement.dataset.accent = accent; window.localStorage.setItem("cherta-accent", accent); }, [accent]);
  useEffect(() => { document.documentElement.dataset.roundness = roundness; window.localStorage.setItem("cherta-roundness", roundness); }, [roundness]);
  useEffect(() => { document.documentElement.dataset.cardStyle = cardStyle; window.localStorage.setItem("cherta-card-style", cardStyle); }, [cardStyle]);
  useEffect(() => { document.documentElement.style.setProperty("--surface-opacity", `${Math.round(surfaceOpacity * 100)}%`); window.localStorage.setItem("cherta-opacity", String(surfaceOpacity)); }, [surfaceOpacity]);
  useEffect(() => { if (wallpaper) document.documentElement.style.setProperty("--app-wallpaper", `url("${wallpaper}")`); else if (liveWallpaper !== "none") document.documentElement.style.removeProperty("--app-wallpaper"); else document.documentElement.style.setProperty("--app-wallpaper", "none"); window.localStorage.setItem("cherta-wallpaper", wallpaper); }, [wallpaper, liveWallpaper]);
  useEffect(() => { document.documentElement.dataset.liveWallpaper = liveWallpaper; window.localStorage.setItem("cherta-live-wallpaper", liveWallpaper); }, [liveWallpaper]);
  useEffect(() => { window.localStorage.setItem("cherta-vibration", String(vibrationEnabled)); }, [vibrationEnabled]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [activeCard, setActiveCard] = useState(0);
  const [habitFormOpen, setHabitFormOpen] = useState(false);
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftSticker, setDraftSticker] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const [picker, setPicker] = useState<null | { kind: "draft" } | { kind: "habit"; id: string }>(null);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalSteps, setGoalSteps] = useState("10");
  const [goalError, setGoalError] = useState<string | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const toastTouchStart = useRef<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (ready && window.localStorage.getItem("cherta-tour-done") !== "1") { const savedStep = Number(window.localStorage.getItem("cherta-tour-step") ?? "0"); setTourStep(Number.isInteger(savedStep) && savedStep >= 0 && savedStep <= 7 ? savedStep : 0); }
  }, [ready]);

  useEffect(() => {
    if (!ready || tourStep < 0) return;
    if (tourStep >= 1 && tourStep <= 4) setTab(TAB_ITEMS[tourStep - 1].id);
    if (tourStep === 5) { setTab("home"); setCreateMenuOpen(true); } else if (tourStep !== 0) setCreateMenuOpen(false);
    if (tourStep === 6) { setTab("home"); setNavCollapsed(false); }
  }, [ready, tourStep]);

  useEffect(() => {
    let live = true;
    const pending = useHabitStore.persist.rehydrate();
    void Promise.resolve(pending).finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);

  const today = useMemo(() => (ready ? new Date() : null), [ready]);
  const todayKey = today ? formatKey(today) : "";
  const weekStart = today ? addDays(startOfWeek(today), weekOffset * 7) : null;
  const weekDays = weekStart ? Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)) : [];
  const todayDone = habits.filter((habit) => dailyCount(logs, habit.id, todayKey) >= (habit.dailyTarget ?? 1)).length;
  const totalDone = Object.keys(logs).length;
  const deckItems = [...habits.map((habit) => ({ kind: "habit" as const, item: habit })), ...goals.map((goal) => ({ kind: "goal" as const, item: goal }))];
  const safeActiveCard = deckItems.length ? ((activeCard % deckItems.length) + deckItems.length) % deckItems.length : 0;
  const pickerHabit = picker?.kind === "habit" ? habits.find((habit) => habit.id === picker.id) : undefined;

  function submitHabit(name: string, sticker = draftSticker, dailyTarget = Number(draftDailyTarget)) {
    const result = add(name, sticker, dailyTarget);
    const createdId = useHabitStore.getState().habits[useHabitStore.getState().habits.length - 1]?.id;
    const message = resultMessage(result);
    setFormError(message);
    if (result === "ok") {
      setDraft(""); setDraftSticker(""); setDraftDailyTarget("1"); setHabitFormOpen(false); setPicker(null);
      setActiveCard(habits.length); setTab("home");
      setToast({ message: "Привычка создана", undo: () => { if (createdId) useHabitStore.getState().undoCreate(createdId); } });
    }
  }

  function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addGoal(goalTitle, goalDescription, goalDeadline, Number(goalSteps));
    const createdGoalId = useHabitStore.getState().goals[useHabitStore.getState().goals.length - 1]?.id;
    const message = resultMessage(result);
    setGoalError(message);
    if (result === "ok") {
      setGoalTitle(""); setGoalDescription(""); setGoalDeadline(""); setGoalSteps("10");
      setGoalFormOpen(false); setGoalError(null); setActiveCard(habits.length + goals.length); setTab("home");
      setToast({ message: "Цель создана", undo: () => { if (createdGoalId) useHabitStore.getState().removeGoal(createdGoalId); } });
    }
  }

  function exportBackup() {
    const state = useHabitStore.getState();
    const appearance: Record<string, string> = {};
    for (const key of ["cherta-theme", "cherta-accent", "cherta-roundness", "cherta-card-style", "cherta-opacity", "cherta-wallpaper", "cherta-live-wallpaper", "cherta-vibration"]) {
      const value = window.localStorage.getItem(key);
      if (value !== null) appearance[key] = value;
    }
    const payload = { app: "cherta", version: 2, exportedAt: new Date().toISOString(), data: { habits: state.habits, goals: state.goals, logs: state.logs, recent: state.recent, history: state.history, journal: state.journal }, appearance };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "cherta-backup-" + formatKey(new Date()) + ".json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function importBackup(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(String(reader.result)) as { app?: string; data?: { habits?: unknown; goals?: unknown; logs?: unknown; recent?: unknown; history?: unknown; journal?: unknown }; appearance?: Record<string, string> };
        if (payload.app !== "cherta" || !payload.data || !Array.isArray(payload.data.habits) || !Array.isArray(payload.data.goals) || typeof payload.data.logs !== "object" || payload.data.logs === null) throw new Error("invalid");
        if (!window.confirm("Заменить текущие данные содержимым резервной копии?")) return;
        useHabitStore.setState({
          habits: payload.data.habits as Habit[],
          goals: payload.data.goals as Goal[],
          logs: payload.data.logs as Record<string, true>,
          recent: Array.isArray(payload.data.recent) ? payload.data.recent as string[] : [],
          history: Array.isArray(payload.data.history) ? payload.data.history as import("@/lib/habits/store").HistoryEntry[] : [],
          journal: payload.data.journal && typeof payload.data.journal === "object" ? payload.data.journal as Record<string, string> : {},
        });
        for (const [key, value] of Object.entries(payload.appearance ?? {})) if (key.startsWith("cherta-")) window.localStorage.setItem(key, value);
        window.alert("Резервная копия восстановлена.");
        window.location.reload();
      } catch {
        window.alert("Не удалось прочитать резервную копию. Выбери JSON-файл Черты.");
      }
    };
    reader.readAsText(file);
  }

  function moveCard(direction: number) {
    if (deckItems.length > 1) setActiveCard((value) => (value + direction + deckItems.length) % deckItems.length);
  }

  function navIndexAt(clientX: number) {
    const rect = navGridRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(TAB_ITEMS.length - 1, ((clientX - rect.left) / rect.width) * TAB_ITEMS.length - 0.5));
  }

  function handleNavPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const index = navIndexAt(event.clientX);
    navPointerRef.current = { pointerId: event.pointerId, startIndex: index, moved: false };
    setNavDragIndex(index);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleNavPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = navPointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const index = navIndexAt(event.clientX);
    if (Math.abs(index - pointer.startIndex) > 0.12) pointer.moved = true;
    setNavDragIndex(index);
  }

  function finishNavPointer(event: ReactPointerEvent<HTMLDivElement>, cancelled = false) {
    const pointer = navPointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const rect = navGridRef.current?.getBoundingClientRect();
    const inside = !!rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top - 8 && event.clientY <= rect.bottom + 8;
    if (!cancelled && inside) {
      const index = Math.round(navIndexAt(event.clientX));
      setTab(TAB_ITEMS[index].id);
      setPicker(null);
    }
    suppressNavClick.current = pointer.moved;
    navPointerRef.current = null;
    setNavDragIndex(null);
  }

  function themeIndexAt(clientX: number) {
    const rect = themeSwitchRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(THEME_OPTIONS.length - 1, ((clientX - rect.left) / rect.width) * THEME_OPTIONS.length - 0.5));
  }

  function handleThemePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const index = themeIndexAt(event.clientX);
    themePointerRef.current = { pointerId: event.pointerId, startIndex: index, moved: false };
    setThemeDragIndex(index);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleThemePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pointer = themePointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const index = themeIndexAt(event.clientX);
    if (Math.abs(index - pointer.startIndex) > 0.12) pointer.moved = true;
    setThemeDragIndex(index);
  }

  function finishThemePointer(event: ReactPointerEvent<HTMLDivElement>, cancelled = false) {
    const pointer = themePointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const rect = themeSwitchRef.current?.getBoundingClientRect();
    const inside = !!rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top - 8 && event.clientY <= rect.bottom + 8;
    if (!cancelled && inside) selectTheme(THEME_OPTIONS[Math.round(themeIndexAt(event.clientX))].id);
    suppressThemeClick.current = pointer.moved;
    themePointerRef.current = null;
    setThemeDragIndex(null);
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-lg px-3 pt-6 pb-28">
      <header className="flex items-center gap-3">
        <button type="button" aria-label="Создать привычку или цель" onClick={() => { setTab("home"); setHabitFormOpen(false); setGoalFormOpen(false); setCreateMenuOpen((value) => !value); }} className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-stamp text-on-stamp ${tourStep === 5 ? "ring-4 ring-stamp ring-offset-4 ring-offset-bg animate-pulse" : ""}`}><Plus className="size-5" /></button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl leading-none font-semibold tracking-tight text-ink">Черта</h1>
          <p className="mt-1 text-sm text-muted">{today ? formatLong(today) : "Трекер привычек"}</p>
        </div>
        <button type="button" aria-label="Создать привычку или цель" onClick={() => { setTab("home"); setHabitFormOpen(false); setGoalFormOpen(false); setCreateMenuOpen((value) => !value); }} className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-stamp text-on-stamp ${tourStep === 5 ? "ring-4 ring-stamp ring-offset-4 ring-offset-bg animate-pulse" : ""}`}><Plus className="size-5" /></button>
      </header>

      {!ready || !today || !weekStart ? (
        <p className="mt-8 text-sm text-muted">Открываю отметки…</p>
      ) : (
        <>
          {tab === "home" ? (
            <section className="mt-6 page-enter">
              <div className="rise mb-4 flex items-center gap-4 rounded-card bg-surface p-4 shadow-card"><div className="progress-ring" style={{ background: `conic-gradient(var(--color-stamp) ${habits.length ? todayDone / habits.length * 100 : 0}%, var(--color-line) 0)` }}><div className="progress-ring-inner"><strong>{habits.length ? Math.round(todayDone / habits.length * 100) : 0}%</strong></div></div><div className="min-w-0 flex-1"><p className="font-medium text-ink">Прогресс за сегодня</p><p className="mt-1 text-sm text-muted">{todayDone} из {habits.length} привычек выполнено</p><p className="mt-2 text-xs text-stamp">{habits.length - todayDone > 0 ? `Осталось ${habits.length - todayDone}` : "На сегодня всё!"}</p></div><div className="text-right"><Flame className="ml-auto size-5 text-today" /><strong className="mt-1 block text-lg text-ink">{totalDone}</strong><span className="text-[10px] text-muted">отметок</span></div></div>
              <div className="flex items-center justify-between gap-2">
                <div><h2 className="font-display text-3xl font-semibold text-ink">Моя колода</h2><p className="mt-1 text-sm text-muted">Привычки и цели в одном месте.</p></div>
                <span className="text-xs text-muted">{deckItems.length} {deckItems.length === 1 ? "карточка" : "карточек"}</span>
              </div>
              {deckItems.length === 0 ? (
                <div className="rise mt-5 rounded-card bg-surface p-5 shadow-card">
                  <h3 className="font-display text-2xl font-semibold text-ink">Начни с малого</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">Создай привычку или цель — они появятся здесь в виде карточек.</p>
                  <button type="button" onClick={() => { setTab("create"); setCreateMenuOpen(true); }} className="mt-4 flex h-11 items-center gap-2 rounded-xl bg-stamp px-4 text-sm font-medium text-on-stamp"><Plus className="size-4" />Перейти к созданию</button>
                </div>
              ) : <>
                <div className="mt-4 flex items-center justify-between px-1"><p className="text-sm text-muted">Карточка {safeActiveCard + 1} из {deckItems.length}</p><span className="text-xs text-muted">Свайп для перелистывания</span></div>
                <div className="habit-deck relative mt-3 h-[310px]" onTouchStart={(event) => setTouchStart(event.touches[0]?.clientX ?? null)} onTouchEnd={(event) => { if (touchStart !== null) { const delta = event.changedTouches[0]?.clientX - touchStart; if (delta < -45) moveCard(1); else if (delta > 45) moveCard(-1); } setTouchStart(null); }}>
                  {[-2, -1, 0, 1, 2].map((offset) => {
                    const index = (safeActiveCard + offset + deckItems.length) % deckItems.length;
                    const entry = deckItems[index];
                    const isActive = offset === 0;
                    return <div key={`mixed-layer-${offset}`} className={`habit-layer ${isActive ? "habit-layer-active" : ""}`} style={{ zIndex: isActive ? 5 : 4 - Math.abs(offset), transform: `translate(${offset * 8}px, ${Math.abs(offset) * 9}px) scale(${isActive ? 1 : 0.97 - Math.abs(offset) * 0.012})`, opacity: 1 }}>
                      {isActive ? (entry.kind === "habit" ? <HabitCard habit={entry.item} logs={logs} todayKey={todayKey} weekDays={weekDays} vibrationEnabled={vibrationEnabled} onRemoved={(snapshot) => setToast({ message: "Привычка удалена", undo: () => restore(snapshot) })} onSticker={() => setPicker({ kind: "habit", id: entry.item.id })} /> : <GoalCard goal={entry.item} onRemoved={(removed) => { if (removed) setToast({ message: "Цель удалена", undo: () => useHabitStore.getState().restoreGoal(removed) }); }} />) : <div className="deck-back-card h-full" aria-hidden="true" />}
                    </div>;
                  })}
                </div>
                <p className="mt-2 text-center text-xs text-muted">Листайте колоду влево и вправо.</p>
              </>}
              {null}
            </section>
          ) : null}

          {tab === "tracking" ? <TrackingPanel habits={habits} logs={logs} todayKey={todayKey} weekDays={weekDays} history={history} /> : null}

          {tab === "journal" ? <section className="mt-6 page-enter">
            <h2 className="font-display text-3xl font-semibold text-ink">Дневник дня</h2>
            <p className="mt-1 text-sm text-muted">{formatLong(today)}</p>
            <div className="mt-4 rounded-card bg-surface p-4 shadow-card">
              <label htmlFor="daily-journal" className="font-medium text-ink">Что сегодня было важного?</label>
              <textarea id="daily-journal" value={journal[todayKey] ?? ""} onChange={(event) => setJournal(todayKey, event.target.value)} maxLength={2000} rows={10} placeholder="Запиши мысли, события или маленькие победы…" className="mt-3 w-full resize-y rounded-xl bg-bg p-3 text-sm leading-relaxed text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" />
              <p className="mt-2 text-right text-xs text-muted">{(journal[todayKey] ?? "").length}/2000 · сохраняется автоматически</p>
            </div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><h3 className="font-medium text-ink">Записи за другие дни</h3>
              {Object.entries(journal).filter(([date, note]) => date !== todayKey && note.trim()).sort(([a],[b]) => b.localeCompare(a)).slice(0,7).map(([date,note]) => <div key={date} className="border-b border-line py-3 last:border-0"><p className="text-xs text-stamp">{new Date(date + "T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"})}</p><p className="mt-1 whitespace-pre-wrap text-sm text-ink">{note}</p></div>)}
              {Object.keys(journal).filter((date) => date !== todayKey && journal[date]?.trim()).length === 0 ? <p className="mt-2 text-sm text-muted">Пока нет прошлых записей.</p> : null}
            </div>
          </section> : null}

          {tab === "create" ? (
            <section className="mt-6 page-enter">
              <h2 className="font-display text-3xl font-semibold text-ink">Создание</h2>
              <p className="mt-1 text-sm text-muted">Добавляй привычки и цели — они появятся в колоде на главной.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => { setHabitFormOpen((v) => !v); setGoalFormOpen(false); setFormError(null); }} className={`flex min-h-24 flex-col items-start justify-between rounded-card p-4 text-left shadow-card ${habitFormOpen ? "bg-stamp text-on-stamp" : "bg-surface text-ink"}`}><Plus className="size-5" /><span className="font-medium">Создать привычку</span></button>
                <button type="button" onClick={() => { setGoalFormOpen((v) => !v); setHabitFormOpen(false); setGoalError(null); setCreateMenuOpen(false); }} className={`flex min-h-24 flex-col items-start justify-between rounded-card p-4 text-left shadow-card ${goalFormOpen ? "bg-stamp text-on-stamp" : "bg-surface text-ink"}`}><GoalIcon className="size-5" /><span className="font-medium">Создать цель</span></button>
              </div>
              {habitFormOpen ? <section className="rise mt-4 rounded-card bg-surface p-4 shadow-card">
                <div className="mb-3 flex items-center justify-between"><h3 className="font-medium text-ink">Новая привычка</h3><button type="button" aria-label="Закрыть" onClick={() => setHabitFormOpen(false)} className="flex size-9 items-center justify-center rounded-full text-muted"><X className="size-4" /></button></div>
                <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submitHabit(draft); }}>
                  <button type="button" aria-label="Выбрать стикер" onClick={() => setPicker({ kind: "draft" })} className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-bg text-2xl">{draftSticker || <Smile className="size-5 text-muted" />}</button>
                  <input value={draft} maxLength={40} autoComplete="off" placeholder="Название привычки" onChange={(event) => { setDraft(event.target.value); setFormError(null); }} className="h-12 min-w-0 flex-1 rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" />
                  <button type="submit" className="h-12 rounded-xl bg-stamp px-4 text-sm font-medium text-on-stamp">Сохранить</button>
                </form>
                <label className="mt-3 block text-sm text-muted">Сколько раз в день<input type="number" min="1" max="20" value={draftDailyTarget} onChange={(event) => setDraftDailyTarget(event.target.value)} className="mt-1 h-11 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" /></label>
                {formError ? <p className="mt-2 text-sm text-today">{formError}</p> : null}
                <div className="mt-3 flex flex-wrap gap-2">{SUGGESTIONS.map((item) => <button key={item.name} type="button" onClick={() => { setDraft(item.name); setDraftSticker(item.sticker); }} className="rounded-full bg-bg px-3 py-2 text-sm text-ink">{item.sticker} {item.name}</button>)}</div>
              </section> : null}
              {goalFormOpen ? <form onSubmit={submitGoal} className="rise mt-4 space-y-3 rounded-card bg-surface p-4 shadow-card">
                <div className="flex items-center justify-between"><h3 className="font-medium text-ink">Новая цель</h3><button type="button" aria-label="Закрыть" onClick={() => setGoalFormOpen(false)} className="flex size-9 items-center justify-center rounded-full text-muted"><X className="size-4" /></button></div>
                <label className="block text-sm text-muted">Название<input value={goalTitle} maxLength={40} onChange={(e) => { setGoalTitle(e.target.value); setGoalError(null); }} placeholder="Например, выучить английский" className="mt-1 h-12 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" /></label>
                <label className="block text-sm text-muted">Описание (необязательно)<textarea value={goalDescription} maxLength={240} onChange={(e) => setGoalDescription(e.target.value)} placeholder="Что именно хотите сделать?" rows={2} className="mt-1 w-full resize-none rounded-xl bg-bg p-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" /></label>
                <label className="block text-sm text-muted">Дедлайн (необязательно)<input type="date" value={goalDeadline} min={formatKey(today)} onChange={(e) => setGoalDeadline(e.target.value)} className="mt-1 h-12 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" /></label>
                <label className="block text-sm text-muted">Количество этапов<input type="number" min="1" max="999" value={goalSteps} onChange={(e) => setGoalSteps(e.target.value)} className="mt-1 h-12 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" /></label>
                {goalError ? <p className="text-sm text-today">{goalError}</p> : null}
                <button type="submit" className="h-12 w-full rounded-xl bg-stamp text-sm font-medium text-on-stamp">Создать цель</button>
              </form> : null}
            </section>
          ) : null}

          {tab === "settings" ? <section className="mt-6 page-enter"><h2 className="font-display text-3xl font-semibold text-ink">Настройки</h2>
            <div className="mt-4 rounded-card bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between gap-3"><div><p className="font-medium text-ink">Тема</p><p className="mt-1 text-sm text-muted">{THEME_OPTIONS.find((option) => option.id === theme)?.label}</p></div><span className="text-xs text-muted">Оформление</span></div>
              <div ref={themeSwitchRef} className={`theme-switch theme-switch-track mt-4 ${themeDragIndex !== null ? "is-dragging" : ""}`} role="group" aria-label="Выбор темы" onPointerDown={handleThemePointerDown} onPointerMove={handleThemePointerMove} onPointerUp={(event) => finishThemePointer(event)} onPointerCancel={(event) => finishThemePointer(event, true)} onClickCapture={(event) => { if (suppressThemeClick.current) { event.preventDefault(); event.stopPropagation(); suppressThemeClick.current = false; } }}>
                <span className="theme-switch-thumb" style={{ transform: `translateX(${(themeDragIndex ?? Math.max(0, THEME_OPTIONS.findIndex((option) => option.id === theme))) * 100}%)` }} aria-hidden="true" />
                {THEME_OPTIONS.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={theme === id} onClick={() => selectTheme(id)} className={`theme-switch-option ${((themeDragIndex === null ? THEME_OPTIONS.findIndex((option) => option.id === theme) : Math.round(themeDragIndex)) === THEME_OPTIONS.findIndex((option) => option.id === id)) ? "is-selected" : ""}`}><span key={themeAnimation?.theme === id ? themeAnimation.key : "idle"} className={`theme-icon theme-icon-${id} ${themeAnimation?.theme === id ? "is-animating" : ""}`}><Icon className="size-4" /></span><span>{label}</span></button>)}
              </div>
            </div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Акцентный цвет</p><p className="mt-1 text-sm text-muted">Цвет кнопок и индикаторов</p><div className="mt-3 flex gap-3">{ACCENTS.map((item) => <button key={item.id} type="button" aria-label={item.label} aria-pressed={accent === item.id} onClick={() => setAccent(item.id)} className={`size-9 rounded-full transition-transform active:scale-90 ${accent === item.id ? "ring-2 ring-offset-2 ring-ink" : ""}`} style={{ background: item.color }} />)}</div></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Форма карточек</p><div className="mt-3 grid grid-cols-3 gap-2">{([{id:"soft",label:"Мягкие"},{id:"round",label:"Округлые"},{id:"sharp",label:"Строгие"}] as const).map((item) => <button key={item.id} type="button" aria-pressed={roundness === item.id} onClick={() => setRoundness(item.id)} className={`rounded-xl border px-2 py-3 text-xs ${roundness === item.id ? "border-stamp bg-bg text-stamp" : "border-line text-muted"}`}><span className={`mx-auto mb-2 block h-7 w-10 border-2 border-current ${item.id === "soft" ? "rounded-sm" : item.id === "round" ? "rounded-xl" : "rounded-none"}`} />{item.label}</button>)}</div><p className="mt-4 font-medium text-ink">Стиль карточек</p><div className="mt-2 grid grid-cols-3 gap-2">{([{id:"classic",label:"Классика"},{id:"glass",label:"Стекло"},{id:"outline",label:"Контур"}] as const).map((item) => <button key={item.id} type="button" aria-pressed={cardStyle === item.id} onClick={() => setCardStyle(item.id)} className={`rounded-xl border px-2 py-3 text-xs ${cardStyle === item.id ? "border-stamp bg-bg text-stamp" : "border-line text-muted"}`}>{item.label}</button>)}</div></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Прозрачность элементов</p><p className="mt-1 text-sm text-muted">{Math.round(surfaceOpacity * 100)}%</p><input aria-label="Прозрачность карточек" type="range" min="0.5" max="1" step="0.05" value={surfaceOpacity} onChange={(event) => setSurfaceOpacity(Number(event.target.value))} className="mt-3 w-full accent-stamp" /></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Свой фон</p><p className="mt-1 text-sm text-muted">Выбери изображение из галереи (до 1,5 МБ).</p><input type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 1.5 * 1024 * 1024) { window.alert("Файл слишком большой. Выбери изображение до 1,5 МБ."); event.target.value = ""; return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === "string") setWallpaper(reader.result); }; reader.readAsDataURL(file); }} className="mt-3 block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-bg file:px-3 file:py-2 file:text-ink" />{wallpaper ? <button type="button" onClick={() => setWallpaper("")} className="mt-3 text-sm font-medium text-today">Убрать фон</button> : null}</div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Живые обои</p><p className="mt-1 text-sm text-muted">Анимированный фон внутри приложения.</p><div className="mt-3 grid grid-cols-2 gap-2">{([{id:"none",label:"Без анимации"},{id:"aurora",label:"Северное сияние"},{id:"waves",label:"Волны"},{id:"stars",label:"Звёзды"}] as const).map((item) => <button key={item.id} type="button" aria-pressed={liveWallpaper === item.id} onClick={() => setLiveWallpaper(item.id)} className={`rounded-xl border px-3 py-3 text-xs ${liveWallpaper === item.id ? "border-stamp bg-bg text-stamp" : "border-line text-muted"}`}>{item.label}</button>)}</div></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><div className="flex items-center justify-between gap-3"><div><p className="font-medium text-ink">Вибрация при выполнении</p><p className="mt-1 text-sm text-muted">Короткий тактильный отклик</p></div><button type="button" role="switch" aria-checked={vibrationEnabled} onClick={() => setVibrationEnabled((value) => !value)} className={`h-8 w-14 rounded-full p-1 transition-colors ${vibrationEnabled ? "bg-stamp" : "bg-line"}`}><span className={`block size-6 rounded-full bg-white transition-transform ${vibrationEnabled ? "translate-x-6" : ""}`} /></button></div></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Резервная копия</p><p className="mt-1 text-sm text-muted">Сохрани привычки, отметки, историю, дневник и оформление в JSON-файл.</p><div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={exportBackup} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-stamp text-sm font-medium text-on-stamp"><Download className="size-4" />Экспорт</button><label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line text-sm font-medium text-ink"><Sparkles className="size-4" />Восстановить<input type="file" accept="application/json,.json" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) importBackup(file); event.currentTarget.value = ""; }} /></label></div></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Иконки привычек</p><p className="mt-1 text-sm text-muted">Нажми на эмодзи в карточке привычки, чтобы выбрать другой значок из набора стикеров.</p></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Хранение данных</p><p className="mt-1 text-sm leading-relaxed text-muted">Привычки, отметки и цели сохраняются локально на этом устройстве. Регистрация и облачная синхронизация не требуются.</p></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">О приложении</p><p className="mt-1 text-xs text-muted">Черта · Версия 1.0.0</p></div>
          </section> : null}
        </>
      )}

      {createMenuOpen ? <div className={`fixed inset-0 ${tourStep === 5 ? "z-[80]" : "z-40"} flex items-end justify-center bg-black/45 p-4 pb-28`} onClick={() => setCreateMenuOpen(false)}><div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-4 shadow-card" onClick={(event) => event.stopPropagation()}><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold text-ink">Что создаём?</h2><button type="button" aria-label="Закрыть" onClick={() => setCreateMenuOpen(false)} className="flex size-9 items-center justify-center rounded-full text-muted"><X className="size-5" /></button></div><button type="button" onClick={() => { setCreateMenuOpen(false); setTab("create"); setHabitFormOpen(true); setGoalFormOpen(false); }} className="mb-2 flex min-h-12 w-full items-center gap-3 rounded-xl bg-bg px-4 text-left text-sm font-medium text-ink"><Check className="size-5 text-stamp" />Создать привычку</button><button type="button" onClick={() => { setCreateMenuOpen(false); setTab("create"); setGoalFormOpen(true); setHabitFormOpen(false); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-bg px-4 text-left text-sm font-medium text-ink"><GoalIcon className="size-5 text-stamp" />Создать цель</button></div></div> : null}

      {toast ? <div className="toast-enter fixed inset-x-0 bottom-24 z-50 mx-auto flex max-w-lg items-center justify-between gap-3 px-4" onTouchStart={(event) => { toastTouchStart.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={(event) => { const start = toastTouchStart.current; const end = event.changedTouches[0]?.clientX; if (start !== null && end !== undefined && end - start > 70) setToast(null); toastTouchStart.current = null; }}><div className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-card"><span className="truncate text-sm text-ink">{toast.message}</span>{toast.undo ? <button type="button" onClick={() => { toast.undo?.(); setToast(null); }} className="shrink-0 text-sm font-semibold text-stamp">Отменить</button> : null}</div></div> : null}

      {tourStep >= 0 && ready ? <div className="pointer-events-none fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-4 pb-28"><div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-line bg-surface p-5 shadow-card" role="dialog" aria-modal="true" aria-label="Знакомство с приложением"><p className="text-xs font-semibold uppercase tracking-wider text-stamp">Знакомство с Черта · {tourStep + 1}/8</p><h2 className="mt-2 font-display text-2xl font-semibold text-ink">{["Привет! Давай я познакомлю тебя с приложением","Главная","Прогресс","Дневник","Настройки","Создание привычек и целей","Нижняя панель","Панель скрыта"][tourStep] ?? "Готово"}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{["Здесь ты будешь отмечать привычки, следить за целями и видеть свой прогресс.","На главной собраны твои привычки и цели. Перелистывай карточки и отмечай выполнение.","В прогрессе собрана статистика активности и история отметок.","В дневнике можно сохранять мысли и события каждого дня.","В настройках меняются тема, оформление и параметры приложения.","Нажми «+» вверху, чтобы добавить привычку или цель.","Стрелка над нижней панелью сворачивает её, освобождая место на экране.","Нажми кнопку ниже, чтобы вернуть панель. На этом знакомство закончится."][tourStep] ?? ""}</p><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => { window.localStorage.setItem("cherta-tour-done","1"); window.localStorage.removeItem("cherta-tour-step"); setTourStep(-1); setNavCollapsed(false); setCreateMenuOpen(false); }} className="h-11 rounded-xl px-4 text-sm text-muted">Пропустить</button><button type="button" onClick={() => { if (tourStep === 6) { setNavCollapsed(true); window.localStorage.setItem("cherta-tour-step","7"); setTourStep(7); } else if (tourStep === 7) { setNavCollapsed(false); setCreateMenuOpen(false); window.localStorage.setItem("cherta-tour-done","1"); window.localStorage.removeItem("cherta-tour-step"); setTourStep(-1); } else { const nextStep = tourStep + 1; window.localStorage.setItem("cherta-tour-step", String(nextStep)); setTourStep(nextStep); } }} className="h-11 rounded-xl bg-stamp px-5 text-sm font-semibold text-on-stamp">{tourStep === 6 ? "Свернуть панель" : tourStep === 7 ? "Вернуть и завершить" : "Давай"}</button></div></div></div> : null}

      {picker ? <div className="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-lg px-3"><div className="rounded-card bg-surface p-2 shadow-card"><StickerSheet title={picker.kind === "draft" ? "Стикер привычки" : `Стикер для «${pickerHabit?.name ?? "привычки"}»`} selected={picker.kind === "draft" ? draftSticker : (pickerHabit?.sticker ?? "")} recent={recent} onClose={() => setPicker(null)} onSelect={(sticker) => { if (picker.kind === "draft") setDraftSticker(sticker); else setSticker(picker.id, sticker); setPicker(null); }} /></div></div> : null}

      <nav className="bottom-nav-pad pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4" aria-label="Основная навигация">
        <button type="button" aria-label={navCollapsed ? "Развернуть панель" : "Свернуть панель"} onClick={() => setNavCollapsed((value) => !value)} className={`pointer-events-auto absolute -top-10 right-6 flex size-9 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-card ${tourStep >= 6 ? "ring-4 ring-stamp ring-offset-2 ring-offset-bg animate-pulse" : ""}`}><ChevronRight className={`size-4 transition-transform ${navCollapsed ? "-rotate-90" : "rotate-90"}`} /></button>
        <div ref={navGridRef} className={`bottom-nav-track pointer-events-auto mx-auto grid w-full max-w-lg grid-cols-4 ${navCollapsed ? "translate-y-[calc(100%-2.75rem)]" : ""} transition-transform duration-300 ${navDragIndex !== null ? "is-dragging" : ""}`} onPointerDown={handleNavPointerDown} onPointerMove={handleNavPointerMove} onPointerUp={(event) => finishNavPointer(event)} onPointerCancel={(event) => finishNavPointer(event, true)} onClickCapture={(event) => { if (suppressNavClick.current) { event.preventDefault(); event.stopPropagation(); suppressNavClick.current = false; } }}>
          <span className="bottom-nav-indicator" style={{ transform: `translateX(${(navDragIndex ?? Math.max(0, TAB_ITEMS.findIndex((item) => item.id === tab))) * 100}%)` }} aria-hidden="true" />
          {TAB_ITEMS.map(({ id, label, icon: Icon }, index) => { const selectedIndex = navDragIndex === null ? TAB_ITEMS.findIndex((item) => item.id === tab) : Math.round(navDragIndex); const selected = selectedIndex === index; return <button key={id} type="button" onClick={() => { setTab(id); setPicker(null); }} aria-current={tab === id ? "page" : undefined} className={`bottom-nav-item relative z-[1] flex min-w-0 min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] leading-tight tracking-[-0.02em] whitespace-nowrap ${selected ? "font-semibold text-stamp" : "text-muted"}`}><Icon className="size-5" strokeWidth={selected ? 2.5 : 1.8} /><span>{label}</span></button>; })}
        </div>
      </nav>
    </main>
  );
}

function HabitCard({ habit, logs, todayKey, weekDays, vibrationEnabled, onRemoved, onSticker }: {
  habit: Habit; logs: Record<string, true>; todayKey: string; weekDays: Date[]; vibrationEnabled: boolean;
  onRemoved: (snapshot: RemovedHabit) => void; onSticker: () => void;
}) {
  const rename = useHabitStore((state) => state.rename);
  const remove = useHabitStore((state) => state.remove);
  const toggle = useHabitStore((state) => state.toggle);
  const setDailyCount = useHabitStore((state) => state.setDailyCount);
  const setDailyTarget = useHabitStore((state) => state.setDailyTarget);
  const setWeekdays = useHabitStore((state) => state.setWeekdays);
  const [completionPulse, setCompletionPulse] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(habit.name);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const done = useMemo(() => doneDates(logs, habit.id), [logs, habit.id]);
  const streak = currentStreak(done, todayKey);
  const target = habit.dailyTarget ?? 1;
  const completedToday = dailyCount(logs, habit.id, todayKey);
  const scheduledDays = habit.weekdays ?? [0,1,2,3,4,5,6];
  const dayLabels = [{day:1,label:"Пн"},{day:2,label:"Вт"},{day:3,label:"Ср"},{day:4,label:"Чт"},{day:5,label:"Пт"},{day:6,label:"Сб"},{day:0,label:"Вс"}];
  const weekDone = weekDays.filter((day) => formatKey(day) <= todayKey && done.has(formatKey(day))).length;
  const weekPossible = weekDays.filter((day) => formatKey(day) <= todayKey).length;
  function save() { const result = rename(habit.id, name); if (result === "ok") { setEditing(false); setError(null); } else setError(resultMessage(result)); }
  return <article className="h-full rounded-card bg-surface p-3 shadow-card">
    <div className="flex items-start gap-2">
      <button type="button" onClick={onSticker} aria-label="Изменить стикер" className="flex size-11 shrink-0 items-center justify-center rounded-xl text-2xl">{habit.sticker || <span className="text-sm font-medium text-muted">{habit.name.slice(0, 1)}</span>}</button>
      <div className="min-w-0 flex-1 pt-1">{editing ? <form onSubmit={(e) => { e.preventDefault(); save(); }}><input value={name} autoFocus maxLength={40} onChange={(e) => { setName(e.target.value); setError(null); }} className="h-10 w-full rounded-lg bg-bg px-2 text-base text-ink outline-none" />{error ? <p className="text-xs text-today">{error}</p> : null}</form> : <><h3 className="truncate text-base font-semibold text-ink">{habit.name}</h3><p className="mt-0.5 flex items-center gap-1 text-sm text-stamp">{streak > 0 ? <><Flame className="size-4" />{streak} {daysWord(streak)} подряд</> : "Начните серию сегодня"}</p><p className="text-xs text-muted">{weekDone}/{weekPossible} дней на этой неделе</p><p className="mt-1 text-xs text-muted">Цель: {target} {target === 1 ? "раз" : "раза"} в день</p></>}</div>
      <div className="flex shrink-0">{confirmDelete ? <><button type="button" onClick={() => { const snapshot = remove(habit.id); if (snapshot) onRemoved(snapshot); }} className="h-9 px-2 text-xs font-medium text-today">Удалить</button><button type="button" onClick={() => setConfirmDelete(false)} className="h-9 px-2 text-xs text-ink">Нет</button></> : <><button type="button" aria-label={editing ? "Сохранить" : "Переименовать"} onClick={() => { if (editing) save(); else { setName(habit.name); setEditing(true); } }} className="flex size-9 items-center justify-center rounded-full text-muted">{editing ? <Check className="size-4" /> : <Pencil className="size-4" />}</button><button type="button" aria-label="Удалить привычку" onClick={() => { setConfirmDelete(true); setEditing(false); }} className="flex size-9 items-center justify-center rounded-full text-muted"><Trash2 className="size-4" /></button></>}</div>
    </div>
    <div className="mt-4 grid grid-cols-7 gap-1">{weekDays.map((day) => { const key = formatKey(day); const future = key > todayKey; const marked = done.has(key); const isToday = key === todayKey; return <div key={key} className="flex flex-col items-center gap-1"><span className={`text-[10px] ${isToday ? "font-semibold text-today" : "text-muted"}`}>{weekdayLabel(day)}</span><button type="button" disabled={future} aria-pressed={marked} aria-label={`${habit.name}, ${formatLong(day)}: ${marked ? "выполнена" : "не выполнена"}`} onClick={() => { toggle(habit.id, key); if (!marked && vibrationEnabled && typeof navigator !== "undefined") navigator.vibrate?.(35); }} className={`flex size-9 items-center justify-center rounded-full text-lg transition-transform active:scale-90 disabled:opacity-30 ${isToday ? "ring-2 ring-today" : ""}`}>{future ? <span className="size-1.5 rounded-full bg-line" /> : marked ? <span className="font-semibold text-done">✓</span> : <span className="text-muted">×</span>}</button></div>; })}</div>
    <div className="mt-3"><p className="mb-2 text-[10px] text-muted">Дни выполнения</p><div className="grid grid-cols-7 gap-1">{dayLabels.map(({day,label}) => <button key={day} type="button" aria-pressed={scheduledDays.includes(day)} onClick={() => setWeekdays(habit.id, scheduledDays.includes(day) ? scheduledDays.filter((item) => item !== day) : [...scheduledDays, day])} className={`h-8 rounded-lg text-[10px] font-medium ${scheduledDays.includes(day) ? "bg-stamp text-on-stamp" : "bg-bg text-muted"}`}>{label}</button>)}</div></div>
    <div className="mt-3 flex items-center gap-2"><button type="button" aria-label="Уменьшить дневную цель" onClick={() => setDailyTarget(habit.id, Math.max(1, target - 1))} className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-bg text-ink">−</button><div className="min-w-0 flex-1 text-center"><p className="text-sm font-semibold text-ink">{completedToday} / {target}</p><p className="text-[10px] text-muted">выполнений сегодня</p></div><button type="button" aria-label="Увеличить дневную цель" onClick={() => setDailyTarget(habit.id, Math.min(20, target + 1))} className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-bg text-ink">+</button><button type="button" disabled={completedToday >= target} onClick={() => { setDailyCount(habit.id, todayKey, completedToday + 1); setCompletionPulse(true); window.setTimeout(() => setCompletionPulse(false), 520); if (vibrationEnabled && typeof navigator !== "undefined") navigator.vibrate?.(35); }} className={`flex h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-stamp px-2 text-xs font-medium text-on-stamp disabled:opacity-50 ${completionPulse ? "completion-pop" : ""}`}><Plus className="size-4" />Добавить</button></div><button type="button" onClick={() => setDailyCount(habit.id, todayKey, 0)} disabled={completedToday === 0} className="mt-2 w-full text-center text-xs text-muted disabled:opacity-40">Сбросить отметки за сегодня</button>
  </article>;
}

function GoalCard({ goal, onRemoved }: { goal: Goal; onRemoved: (goal: Goal | null) => void }) {
  const completeGoalStep = useHabitStore((state) => state.completeGoalStep);
  const removeGoal = useHabitStore((state) => state.removeGoal);
  const percent = Math.round((goal.completedSteps / goal.targetSteps) * 100);
  const deadlineLabel = goal.deadline ? new Date(`${goal.deadline}T12:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "Без дедлайна";
  return <article className="rounded-card bg-surface p-4 shadow-card">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-lg font-semibold text-ink">{goal.title}</h3>{goal.description ? <p className="mt-1 text-sm text-muted">{goal.description}</p> : null}</div><button type="button" aria-label="Удалить цель" onClick={() => onRemoved(removeGoal(goal.id))} className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted"><Trash2 className="size-4" /></button></div>
    <p className="mt-3 flex items-center gap-1 text-xs text-muted"><CalendarDays className="size-3.5" />{deadlineLabel}</p>
    {goal.deadline ? <><div className="mt-3 flex items-center justify-between text-sm"><span className="text-muted">Выполнение</span><strong className="text-stamp">{percent}%</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-stamp transition-[width]" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-xs text-muted">{goal.completedSteps} из {goal.targetSteps} этапов</p></> : <p className="mt-3 text-sm text-muted">Выполнено этапов: <strong className="text-ink">{goal.completedSteps}</strong> из {goal.targetSteps}</p>}
    <button type="button" disabled={goal.completedSteps >= goal.targetSteps} onClick={() => completeGoalStep(goal.id)} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-stamp text-sm font-medium text-on-stamp disabled:bg-bg disabled:text-muted"><Plus className="size-4" />{goal.completedSteps >= goal.targetSteps ? "Цель достигнута" : "Отметить этап"}</button>
  </article>;
}

function TrackingPanel({ habits, logs, todayKey, weekDays, history }: { habits: Habit[]; logs: Record<string, true>; todayKey: string; weekDays: Date[]; history: import("@/lib/habits/store").HistoryEntry[] }) {
  const completedThisWeek = weekDays.filter((day) => formatKey(day) <= todayKey).reduce((sum, day) => sum + habits.reduce((count, habit) => count + dailyCount(logs, habit.id, formatKey(day)), 0), 0);
  const possibleThisWeek = weekDays.filter((day) => formatKey(day) <= todayKey).reduce((sum, day) => sum + habits.reduce((count, habit) => count + (habit.dailyTarget ?? 1), 0), 0);
  const percent = possibleThisWeek ? Math.round((completedThisWeek / possibleThisWeek) * 100) : 0;
  const today = new Date(todayKey + "T12:00:00");
  const monthDays = Array.from({ length: 35 }, (_, index) => addDays(today, index - 34));
  const activeDays = monthDays.filter((day) => habits.some((habit) => dailyCount(logs, habit.id, formatKey(day)) > 0)).length;
  const dailyTotals: Record<string, number> = {};
  for (const habit of habits) for (const day of doneDates(logs, habit.id)) dailyTotals[day] = (dailyTotals[day] ?? 0) + dailyCount(logs, habit.id, day);
  const bestDay = Object.entries(dailyTotals).sort((a, b) => b[1] - a[1])[0];
  const bestStreak = habits.reduce((best, habit) => {
    const dates = [...doneDates(logs, habit.id)].sort(); let run = 0; let previous = "";
    for (const date of dates) { const current = new Date(date + "T12:00:00"); const prior = previous ? new Date(previous + "T12:00:00") : null; run = prior && (current.getTime() - prior.getTime()) / 86400000 === 1 ? run + 1 : 1; best = Math.max(best, run); previous = date; }
    return best;
  }, 0);
  return <section className="mt-6 page-enter">
    <h2 className="font-display text-3xl font-semibold text-ink">Отслеживание</h2><p className="mt-1 text-sm text-muted">Твоя активность и прогресс.</p>
    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="rounded-card bg-surface p-4 shadow-card"><p className="text-sm text-muted">Отметок всего</p><p className="mt-1 font-display text-4xl font-semibold text-ink">{Object.keys(logs).length}</p></div>
      <div className="rounded-card bg-surface p-4 shadow-card"><p className="text-sm text-muted">Активных дней</p><p className="mt-1 font-display text-4xl font-semibold text-ink">{activeDays}</p><p className="text-xs text-muted">за последние 35 дней</p></div>
    </div>
    <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><div className="flex items-center justify-between"><p className="text-sm text-muted">Эта неделя</p><strong className="font-display text-3xl text-ink">{percent}%</strong></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-stamp progress-fill" style={{ width: percent + "%" }} /></div><p className="mt-2 text-xs text-muted">{completedThisWeek} выполнений из {possibleThisWeek} возможных</p></div>
    <div className="mt-3 rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between"><h3 className="font-medium text-ink">Карта активности</h3><span className="text-xs text-muted">Последние 35 дней</span></div>
      <div className="mt-4 grid grid-cols-7 gap-1.5">{monthDays.map((day) => { const count = habits.reduce((sum, habit) => sum + dailyCount(logs, habit.id, formatKey(day)), 0); const possible = habits.reduce((sum, habit) => sum + (habit.dailyTarget ?? 1), 0); const ratio = possible ? count / possible : 0; const future = formatKey(day) > todayKey; return <div key={formatKey(day)} title={formatLong(day) + ": " + count + " отметок"} className={"heat-cell " + (future ? "heat-future" : "")} style={{ opacity: future ? 0.22 : count ? 0.3 + ratio * 0.7 : 0.18 }}><span>{day.getDate()}</span></div>; })}</div>
      <div className="mt-3 flex items-center justify-between text-[10px] text-muted"><span>Меньше</span><div className="flex gap-1"><i className="heat-legend heat-0" /><i className="heat-legend heat-1" /><i className="heat-legend heat-2" /><i className="heat-legend heat-3" /></div><span>Больше</span></div>
    </div>
    <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><h3 className="font-medium text-ink">Личные рекорды</h3><div className="mt-3 grid grid-cols-2 gap-3"><div className="rounded-xl bg-bg p-3"><p className="text-xs text-muted">Лучший день</p><p className="mt-1 font-display text-2xl font-semibold text-ink">{bestDay?.[1] ?? 0}</p><p className="text-xs text-muted">{bestDay ? new Date(bestDay[0] + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) : "Пока нет отметок"}</p></div><div className="rounded-xl bg-bg p-3"><p className="text-xs text-muted">Лучшая серия</p><p className="mt-1 font-display text-2xl font-semibold text-ink">{bestStreak}</p><p className="text-xs text-muted">дней подряд</p></div></div></div>
    <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><h3 className="font-medium text-ink">История изменений</h3><div className="mt-2 space-y-3">{history.slice(0,12).map((entry) => <div key={entry.id} className="flex items-start justify-between gap-3 border-b border-line pb-2 last:border-0"><div className="min-w-0"><p className="truncate text-sm text-ink">{entry.habitName}</p><p className="text-xs text-muted">{({completed:"Отметка выполнения",uncompleted:"Отмена отметки",created:"Создана привычка",renamed:"Изменено название",removed:"Удалена привычка",schedule:"Изменено расписание",target:"Изменена дневная цель",sticker:"Изменён значок"} as const)[entry.action]}</p></div><span className="shrink-0 text-[10px] text-muted">{new Date(entry.at).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</span></div>)}{history.length === 0 ? <p className="text-sm text-muted">Изменения появятся здесь.</p> : null}</div></div>
    <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><h3 className="font-medium text-ink">По дням недели</h3><div className="mt-4 grid grid-cols-7 gap-1">{weekDays.map((day) => { const count = habits.reduce((sum, habit) => sum + dailyCount(logs, habit.id, formatKey(day)), 0); const possible = habits.reduce((sum, habit) => sum + (habit.dailyTarget ?? 1), 0); const ratio = possible ? count / possible : 0; return <div key={formatKey(day)} className="flex flex-col items-center gap-2"><div className="flex h-24 w-full items-end rounded-lg bg-bg p-1"><div className="w-full rounded-md bg-stamp progress-fill" style={{ height: Math.max(ratio * 100, count ? 8 : 0) + "%" }} /></div><span className="text-[10px] text-muted">{weekdayLabel(day)}</span></div>; })}</div></div>
  </section>;
}
