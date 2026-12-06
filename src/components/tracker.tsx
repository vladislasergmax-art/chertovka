import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, PointerEvent as ReactPointerEvent } from "react";
import {
  BarChart3, CalendarDays, Check, ChevronLeft, ChevronRight,
  Flame, Goal as GoalIcon, Home, Pencil, Plus, Settings, Smile, Trash2, X, Moon, Sun, Monitor,
} from "lucide-react";
import { StickerSheet } from "@/components/sticker-sheet";
import {
  addDays, currentStreak, daysWord, formatKey, formatLong, formatWeekRange,
  startOfWeek, weekdayLabel,
} from "@/lib/habits/dates";
import {
  doneDates, useHabitStore, type AddResult, type Goal, type Habit, type RemovedHabit,
} from "@/lib/habits/store";

type Tab = "home" | "tracking" | "create" | "settings";
type ThemeChoice = "dark" | "light" | "system";

type HabitCloudData = {
  habits: ReturnType<typeof useHabitStore.getState>["habits"];
  goals: ReturnType<typeof useHabitStore.getState>["goals"];
  logs: ReturnType<typeof useHabitStore.getState>["logs"];
  recent: string[];
};

function getHabitCloudData(state = useHabitStore.getState()): HabitCloudData {
  return {
    habits: state.habits,
    goals: state.goals,
    logs: state.logs,
    recent: state.recent ?? [],
  };
}

function isHabitCloudData(value: unknown): value is HabitCloudData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  return Array.isArray(data.habits) &&
    Array.isArray(data.goals) &&
    !!data.logs && typeof data.logs === "object" && !Array.isArray(data.logs) &&
    Array.isArray(data.recent);
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
      };
    };
  }
}
const THEME_OPTIONS: { id: ThemeChoice; label: string; icon: typeof Moon }[] = [
  { id: "dark", label: "Чёрный", icon: Moon },
  { id: "light", label: "Белый", icon: Sun },
  { id: "system", label: "Системный", icon: Monitor },
];
const TAB_ITEMS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Главная", icon: Home },
  { id: "tracking", label: "Отслеживание", icon: BarChart3 },
  { id: "create", label: "Создание", icon: Plus },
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
  const add = useHabitStore((state) => state.add);
  const addGoal = useHabitStore((state) => state.addGoal);
  const restore = useHabitStore((state) => state.restore);
  const setSticker = useHabitStore((state) => state.setSticker);
  const recent = useHabitStore((state) => state.recent ?? []);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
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
    return saved === "dark" || saved === "light" || saved === "system" ? saved : "system";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("cherta-theme", theme);
  }, [theme]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [activeCard, setActiveCard] = useState(0);
  const [habitFormOpen, setHabitFormOpen] = useState(false);
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftSticker, setDraftSticker] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [undo, setUndo] = useState<RemovedHabit | null>(null);
  const [picker, setPicker] = useState<null | { kind: "draft" } | { kind: "habit"; id: string }>(null);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalSteps, setGoalSteps] = useState("10");
  const [goalError, setGoalError] = useState<string | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    let unsubscribe: (() => void) | undefined;
    let saveTimer: ReturnType<typeof setTimeout> | undefined;

    const saveToCloud = async (data: HabitCloudData, initData: string) => {
      try {
        const response = await fetch("/api/sync", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `tma ${initData}`,
          },
          body: JSON.stringify({ data }),
        });
        if (!response.ok) {
          console.warn("[cherta-sync] Cloud save failed:", response.status);
        }
      } catch (error) {
        console.warn("[cherta-sync] Cloud save unavailable:", error);
      }
    };

    void (async () => {
      try {
        await Promise.resolve(useHabitStore.persist.rehydrate());
        if (!live) return;

        const initData = window.Telegram?.WebApp?.initData?.trim();
        if (initData) {
          try {
            const response = await fetch("/api/sync", {
              headers: { Authorization: `tma ${initData}` },
              cache: "no-store",
            });
            if (response.ok) {
              const result = await response.json() as { data?: unknown };
              if (isHabitCloudData(result.data)) {
                const cloud = result.data;
                const hasCloudData =
                  cloud.habits.length > 0 ||
                  cloud.goals.length > 0 ||
                  Object.keys(cloud.logs).length > 0;
                if (hasCloudData) {
                  useHabitStore.setState({
                    habits: cloud.habits,
                    goals: cloud.goals,
                    logs: cloud.logs,
                    recent: cloud.recent,
                  });
                } else {
                  await saveToCloud(getHabitCloudData(), initData);
                }
                if (!live) return;
                unsubscribe = useHabitStore.subscribe((state) => {
                  if (saveTimer) clearTimeout(saveTimer);
                  const data = getHabitCloudData(state);
                  saveTimer = setTimeout(() => {
                    void saveToCloud(data, initData);
                  }, 700);
                });
              } else {
                console.warn("[cherta-sync] Cloud data has an unexpected format.");
              }
            } else {
              console.warn("[cherta-sync] Cloud load failed:", response.status);
            }
          } catch (error) {
            console.warn("[cherta-sync] Cloud sync unavailable:", error);
          }
        }
      } finally {
        if (live) setReady(true);
      }
    })();

    return () => {
      live = false;
      unsubscribe?.();
      if (saveTimer) clearTimeout(saveTimer);
    };
  }, []);

  const today = useMemo(() => (ready ? new Date() : null), [ready]);
  const todayKey = today ? formatKey(today) : "";
  const weekStart = today ? addDays(startOfWeek(today), weekOffset * 7) : null;
  const weekDays = weekStart ? Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)) : [];
  const todayDone = habits.filter((habit) => logs[`${habit.id}|${todayKey}`]).length;
  const totalDone = Object.keys(logs).length;
  const deckItems = [...habits.map((habit) => ({ kind: "habit" as const, item: habit })), ...goals.map((goal) => ({ kind: "goal" as const, item: goal }))];
  const safeActiveCard = deckItems.length ? ((activeCard % deckItems.length) + deckItems.length) % deckItems.length : 0;
  const pickerHabit = picker?.kind === "habit" ? habits.find((habit) => habit.id === picker.id) : undefined;

  function submitHabit(name: string, sticker = draftSticker) {
    const result = add(name, sticker);
    const message = resultMessage(result);
    setFormError(message);
    if (result === "ok") {
      setDraft(""); setDraftSticker(""); setHabitFormOpen(false); setPicker(null);
      setActiveCard(habits.length); setUndo(null);
    }
  }

  function submitGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addGoal(goalTitle, goalDescription, goalDeadline, Number(goalSteps));
    const message = resultMessage(result);
    setGoalError(message);
    if (result === "ok") {
      setGoalTitle(""); setGoalDescription(""); setGoalDeadline(""); setGoalSteps("10");
      setGoalFormOpen(false); setGoalError(null); setActiveCard(habits.length + goals.length);
    }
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
    if (!cancelled && inside) setTheme(THEME_OPTIONS[Math.round(themeIndexAt(event.clientX))].id);
    suppressThemeClick.current = pointer.moved;
    themePointerRef.current = null;
    setThemeDragIndex(null);
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-lg px-3 pt-6 pb-28">
      <header className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-stamp text-on-stamp">
          <Check className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl leading-none font-semibold tracking-tight text-ink">Черта</h1>
          <p className="mt-1 text-sm text-muted">{today ? formatLong(today) : "Трекер привычек"}</p>
        </div>
      </header>

      {!ready || !today || !weekStart ? (
        <p className="mt-8 text-sm text-muted">Открываю отметки…</p>
      ) : (
        <>
          {tab === "home" ? (
            <section className="mt-6">
              <div className="flex items-center justify-between gap-2">
                <div><h2 className="font-display text-3xl font-semibold text-ink">Моя колода</h2><p className="mt-1 text-sm text-muted">Привычки и цели в одном месте.</p></div>
                <span className="text-xs text-muted">{deckItems.length} {deckItems.length === 1 ? "карточка" : "карточек"}</span>
              </div>
              {deckItems.length === 0 ? (
                <div className="rise mt-5 rounded-card bg-surface p-5 shadow-card">
                  <h3 className="font-display text-2xl font-semibold text-ink">Начни с малого</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">Создай привычку или цель — они появятся здесь в виде карточек.</p>
                  <button type="button" onClick={() => setTab("create")} className="mt-4 flex h-11 items-center gap-2 rounded-xl bg-stamp px-4 text-sm font-medium text-on-stamp"><Plus className="size-4" />Перейти к созданию</button>
                </div>
              ) : <>
                <div className="mt-4 flex items-center justify-between px-1"><p className="text-sm text-muted">Карточка {safeActiveCard + 1} из {deckItems.length}</p><span className="text-xs text-muted">Свайп для перелистывания</span></div>
                <div className="habit-deck relative mt-3 h-[310px]" onTouchStart={(event) => setTouchStart(event.touches[0]?.clientX ?? null)} onTouchEnd={(event) => { if (touchStart !== null) { const delta = event.changedTouches[0]?.clientX - touchStart; if (delta < -45) moveCard(1); else if (delta > 45) moveCard(-1); } setTouchStart(null); }}>
                  {[-2, -1, 0, 1, 2].map((offset) => {
                    const index = (safeActiveCard + offset + deckItems.length) % deckItems.length;
                    const entry = deckItems[index];
                    const isActive = offset === 0;
                    return <div key={`mixed-layer-${offset}`} className={`habit-layer ${isActive ? "habit-layer-active" : ""}`} style={{ zIndex: isActive ? 5 : 4 - Math.abs(offset), transform: `translate(${offset * 8}px, ${Math.abs(offset) * 9}px) scale(${isActive ? 1 : 0.97 - Math.abs(offset) * 0.012})`, opacity: 1 }}>
                      {isActive ? (entry.kind === "habit" ? <HabitCard habit={entry.item} logs={logs} todayKey={todayKey} weekDays={weekDays} onRemoved={setUndo} onSticker={() => setPicker({ kind: "habit", id: entry.item.id })} /> : <GoalCard goal={entry.item} />) : <div className="deck-back-card h-full" aria-hidden="true" />}
                    </div>;
                  })}
                </div>
                <p className="mt-2 text-center text-xs text-muted">Листайте колоду влево и вправо.</p>
              </>}
              {undo ? <div className="mt-3 flex items-center justify-between rounded-xl bg-surface px-3 py-2 shadow-card"><p className="truncate text-sm text-muted">«{undo.habit.name}» удалена</p><button type="button" onClick={() => { restore(undo); setUndo(null); }} className="h-9 px-2 text-sm font-medium text-stamp">Вернуть</button></div> : null}
            </section>
          ) : null}

          {tab === "tracking" ? <TrackingPanel habits={habits} logs={logs} todayKey={todayKey} weekDays={weekDays} /> : null}

          {tab === "create" ? (
            <section className="mt-6">
              <h2 className="font-display text-3xl font-semibold text-ink">Создание</h2>
              <p className="mt-1 text-sm text-muted">Добавляй привычки и цели — они появятся в колоде на главной.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => { setHabitFormOpen((v) => !v); setGoalFormOpen(false); setFormError(null); }} className={`flex min-h-24 flex-col items-start justify-between rounded-card p-4 text-left shadow-card ${habitFormOpen ? "bg-stamp text-on-stamp" : "bg-surface text-ink"}`}><Plus className="size-5" /><span className="font-medium">Создать привычку</span></button>
                <button type="button" onClick={() => { setGoalFormOpen((v) => !v); setHabitFormOpen(false); setGoalError(null); }} className={`flex min-h-24 flex-col items-start justify-between rounded-card p-4 text-left shadow-card ${goalFormOpen ? "bg-stamp text-on-stamp" : "bg-surface text-ink"}`}><GoalIcon className="size-5" /><span className="font-medium">Создать цель</span></button>
              </div>
              {habitFormOpen ? <section className="rise mt-4 rounded-card bg-surface p-4 shadow-card">
                <div className="mb-3 flex items-center justify-between"><h3 className="font-medium text-ink">Новая привычка</h3><button type="button" aria-label="Закрыть" onClick={() => setHabitFormOpen(false)} className="flex size-9 items-center justify-center rounded-full text-muted"><X className="size-4" /></button></div>
                <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submitHabit(draft); }}>
                  <button type="button" aria-label="Выбрать стикер" onClick={() => setPicker({ kind: "draft" })} className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-bg text-2xl">{draftSticker || <Smile className="size-5 text-muted" />}</button>
                  <input value={draft} maxLength={40} autoComplete="off" placeholder="Название привычки" onChange={(event) => { setDraft(event.target.value); setFormError(null); }} className="h-12 min-w-0 flex-1 rounded-xl bg-bg px-3 text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-stamp" />
                  <button type="submit" className="h-12 rounded-xl bg-stamp px-4 text-sm font-medium text-on-stamp">Сохранить</button>
                </form>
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

          {tab === "settings" ? <section className="mt-6"><h2 className="font-display text-3xl font-semibold text-ink">Настройки</h2>
            <div className="mt-4 rounded-card bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between gap-3"><div><p className="font-medium text-ink">Тема</p><p className="mt-1 text-sm text-muted">{THEME_OPTIONS.find((option) => option.id === theme)?.label}</p></div><span className="text-xs text-muted">Оформление</span></div>
              <div ref={themeSwitchRef} className={`theme-switch theme-switch-track mt-4 ${themeDragIndex !== null ? "is-dragging" : ""}`} role="group" aria-label="Выбор темы" onPointerDown={handleThemePointerDown} onPointerMove={handleThemePointerMove} onPointerUp={(event) => finishThemePointer(event)} onPointerCancel={(event) => finishThemePointer(event, true)} onClickCapture={(event) => { if (suppressThemeClick.current) { event.preventDefault(); event.stopPropagation(); suppressThemeClick.current = false; } }}>
                <span className="theme-switch-thumb" style={{ transform: `translateX(${(themeDragIndex ?? Math.max(0, THEME_OPTIONS.findIndex((option) => option.id === theme))) * 100}%)` }} aria-hidden="true" />
                {THEME_OPTIONS.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={theme === id} onClick={() => setTheme(id)} className={`theme-switch-option ${((themeDragIndex === null ? THEME_OPTIONS.findIndex((option) => option.id === theme) : Math.round(themeDragIndex)) === THEME_OPTIONS.findIndex((option) => option.id === id)) ? "is-selected" : ""}`}><Icon className="size-4" /><span>{label}</span></button>)}
              </div>
            </div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">Хранение данных</p><p className="mt-1 text-sm leading-relaxed text-muted">Привычки, отметки и цели сохраняются локально на этом устройстве. Регистрация и облачная синхронизация не требуются.</p></div>
            <div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="font-medium text-ink">О приложении</p><p className="mt-1 text-xs text-muted">Черта · Версия 1.0.0</p></div>
          </section> : null}
        </>
      )}

      {picker ? <div className="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-lg px-3"><div className="rounded-card bg-surface p-2 shadow-card"><StickerSheet title={picker.kind === "draft" ? "Стикер привычки" : `Стикер для «${pickerHabit?.name ?? "привычки"}»`} selected={picker.kind === "draft" ? draftSticker : (pickerHabit?.sticker ?? "")} recent={recent} onClose={() => setPicker(null)} onSelect={(sticker) => { if (picker.kind === "draft") setDraftSticker(sticker); else setSticker(picker.id, sticker); setPicker(null); }} /></div></div> : null}

      <nav className="bottom-nav-pad pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4" aria-label="Основная навигация">
        <div ref={navGridRef} className={`bottom-nav-track pointer-events-auto mx-auto grid w-full max-w-lg grid-cols-4 ${navDragIndex !== null ? "is-dragging" : ""}`} onPointerDown={handleNavPointerDown} onPointerMove={handleNavPointerMove} onPointerUp={(event) => finishNavPointer(event)} onPointerCancel={(event) => finishNavPointer(event, true)} onClickCapture={(event) => { if (suppressNavClick.current) { event.preventDefault(); event.stopPropagation(); suppressNavClick.current = false; } }}>
          <span className="bottom-nav-indicator" style={{ transform: `translateX(${(navDragIndex ?? Math.max(0, TAB_ITEMS.findIndex((item) => item.id === tab))) * 100}%)` }} aria-hidden="true" />
          {TAB_ITEMS.map(({ id, label, icon: Icon }, index) => { const selectedIndex = navDragIndex === null ? TAB_ITEMS.findIndex((item) => item.id === tab) : Math.round(navDragIndex); const selected = selectedIndex === index; return <button key={id} type="button" onClick={() => { setTab(id); setPicker(null); }} aria-current={tab === id ? "page" : undefined} className={`bottom-nav-item relative z-[1] flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] ${selected ? "font-semibold text-stamp" : "text-muted"}`}><Icon className="size-5" strokeWidth={selected ? 2.5 : 1.8} /><span>{label}</span></button>; })}
        </div>
      </nav>
    </main>
  );
}

function HabitCard({ habit, logs, todayKey, weekDays, onRemoved, onSticker }: {
  habit: Habit; logs: Record<string, true>; todayKey: string; weekDays: Date[];
  onRemoved: (snapshot: RemovedHabit) => void; onSticker: () => void;
}) {
  const rename = useHabitStore((state) => state.rename);
  const remove = useHabitStore((state) => state.remove);
  const toggle = useHabitStore((state) => state.toggle);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(habit.name);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const done = useMemo(() => doneDates(logs, habit.id), [logs, habit.id]);
  const streak = currentStreak(done, todayKey);
  const weekDone = weekDays.filter((day) => formatKey(day) <= todayKey && done.has(formatKey(day))).length;
  const weekPossible = weekDays.filter((day) => formatKey(day) <= todayKey).length;
  function save() { const result = rename(habit.id, name); if (result === "ok") { setEditing(false); setError(null); } else setError(resultMessage(result)); }
  return <article className="h-full rounded-card bg-surface p-3 shadow-card">
    <div className="flex items-start gap-2">
      <button type="button" onClick={onSticker} aria-label="Изменить стикер" className="flex size-11 shrink-0 items-center justify-center rounded-xl text-2xl">{habit.sticker || <span className="text-sm font-medium text-muted">{habit.name.slice(0, 1)}</span>}</button>
      <div className="min-w-0 flex-1 pt-1">{editing ? <form onSubmit={(e) => { e.preventDefault(); save(); }}><input value={name} autoFocus maxLength={40} onChange={(e) => { setName(e.target.value); setError(null); }} className="h-10 w-full rounded-lg bg-bg px-2 text-base text-ink outline-none" />{error ? <p className="text-xs text-today">{error}</p> : null}</form> : <><h3 className="truncate text-base font-semibold text-ink">{habit.name}</h3><p className="mt-0.5 flex items-center gap-1 text-sm text-stamp">{streak > 0 ? <><Flame className="size-4" />{streak} {daysWord(streak)} подряд</> : "Начните серию сегодня"}</p><p className="text-xs text-muted">{weekDone}/{weekPossible} на этой неделе</p></>}</div>
      <div className="flex shrink-0">{confirmDelete ? <><button type="button" onClick={() => { const snapshot = remove(habit.id); if (snapshot) onRemoved(snapshot); }} className="h-9 px-2 text-xs font-medium text-today">Удалить</button><button type="button" onClick={() => setConfirmDelete(false)} className="h-9 px-2 text-xs text-ink">Нет</button></> : <><button type="button" aria-label={editing ? "Сохранить" : "Переименовать"} onClick={() => { if (editing) save(); else { setName(habit.name); setEditing(true); } }} className="flex size-9 items-center justify-center rounded-full text-muted">{editing ? <Check className="size-4" /> : <Pencil className="size-4" />}</button><button type="button" aria-label="Удалить привычку" onClick={() => { setConfirmDelete(true); setEditing(false); }} className="flex size-9 items-center justify-center rounded-full text-muted"><Trash2 className="size-4" /></button></>}</div>
    </div>
    <div className="mt-4 grid grid-cols-7 gap-1">{weekDays.map((day) => { const key = formatKey(day); const future = key > todayKey; const marked = done.has(key); const isToday = key === todayKey; return <div key={key} className="flex flex-col items-center gap-1"><span className={`text-[10px] ${isToday ? "font-semibold text-today" : "text-muted"}`}>{weekdayLabel(day)}</span><button type="button" disabled={future} aria-pressed={marked} aria-label={`${habit.name}, ${formatLong(day)}: ${marked ? "выполнена" : "не выполнена"}`} onClick={() => toggle(habit.id, key)} className={`flex size-9 items-center justify-center rounded-full text-lg transition-transform active:scale-90 disabled:opacity-30 ${isToday ? "ring-2 ring-today" : ""}`}>{future ? <span className="size-1.5 rounded-full bg-line" /> : marked ? <span className="font-semibold text-done">✓</span> : <span className="text-muted">×</span>}</button></div>; })}</div>
    <button type="button" onClick={() => toggle(habit.id, todayKey)} className={`mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium transition-transform active:scale-[0.98] ${done.has(todayKey) ? "bg-bg text-stamp" : "bg-stamp text-on-stamp"}`}>{done.has(todayKey) ? <><Check className="size-4" />Выполнено сегодня · отменить</> : <><Check className="size-4" />Отметить выполнение</>}</button>
  </article>;
}

function GoalCard({ goal }: { goal: Goal }) {
  const completeGoalStep = useHabitStore((state) => state.completeGoalStep);
  const removeGoal = useHabitStore((state) => state.removeGoal);
  const percent = Math.round((goal.completedSteps / goal.targetSteps) * 100);
  const deadlineLabel = goal.deadline ? new Date(`${goal.deadline}T12:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "Без дедлайна";
  return <article className="rounded-card bg-surface p-4 shadow-card">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-lg font-semibold text-ink">{goal.title}</h3>{goal.description ? <p className="mt-1 text-sm text-muted">{goal.description}</p> : null}</div><button type="button" aria-label="Удалить цель" onClick={() => removeGoal(goal.id)} className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted"><Trash2 className="size-4" /></button></div>
    <p className="mt-3 flex items-center gap-1 text-xs text-muted"><CalendarDays className="size-3.5" />{deadlineLabel}</p>
    {goal.deadline ? <><div className="mt-3 flex items-center justify-between text-sm"><span className="text-muted">Выполнение</span><strong className="text-stamp">{percent}%</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-stamp transition-[width]" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-xs text-muted">{goal.completedSteps} из {goal.targetSteps} этапов</p></> : <p className="mt-3 text-sm text-muted">Выполнено этапов: <strong className="text-ink">{goal.completedSteps}</strong> из {goal.targetSteps}</p>}
    <button type="button" disabled={goal.completedSteps >= goal.targetSteps} onClick={() => completeGoalStep(goal.id)} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-stamp text-sm font-medium text-on-stamp disabled:bg-bg disabled:text-muted"><Plus className="size-4" />{goal.completedSteps >= goal.targetSteps ? "Цель достигнута" : "Отметить этап"}</button>
  </article>;
}

function TrackingPanel({ habits, logs, todayKey, weekDays }: { habits: Habit[]; logs: Record<string, true>; todayKey: string; weekDays: Date[] }) {
  const completedThisWeek = weekDays.filter((day) => formatKey(day) <= todayKey).reduce((sum, day) => sum + habits.filter((habit) => logs[`${habit.id}|${formatKey(day)}`]).length, 0);
  const possibleThisWeek = weekDays.filter((day) => formatKey(day) <= todayKey).length * habits.length;
  const percent = possibleThisWeek ? Math.round((completedThisWeek / possibleThisWeek) * 100) : 0;
  return <section className="mt-6"><h2 className="font-display text-3xl font-semibold text-ink">Отслеживание</h2><p className="mt-1 text-sm text-muted">Сводка по вашим привычкам.</p><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-card bg-surface p-4 shadow-card"><p className="text-sm text-muted">Отметок всего</p><p className="mt-1 font-display text-4xl font-semibold text-ink">{Object.keys(logs).length}</p></div><div className="rounded-card bg-surface p-4 shadow-card"><p className="text-sm text-muted">Привычек</p><p className="mt-1 font-display text-4xl font-semibold text-ink">{habits.length}</p></div></div><div className="mt-3 rounded-card bg-surface p-4 shadow-card"><p className="text-sm text-muted">Эта неделя</p><p className="mt-1 font-display text-4xl font-semibold text-ink">{percent}%</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-stamp" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-xs text-muted">{completedThisWeek} выполнений из {possibleThisWeek} возможных</p></div><div className="mt-3 rounded-card bg-surface p-4 shadow-card"><h3 className="font-medium text-ink">По дням</h3><div className="mt-4 grid grid-cols-7 gap-1">{weekDays.map((day) => { const count = habits.filter((habit) => logs[`${habit.id}|${formatKey(day)}`]).length; const ratio = habits.length ? count / habits.length : 0; return <div key={formatKey(day)} className="flex flex-col items-center gap-2"><div className="flex h-24 w-full items-end rounded-lg bg-bg p-1"><div className="w-full rounded-md bg-stamp" style={{ height: `${Math.max(ratio * 100, count ? 8 : 0)}%` }} /></div><span className="text-[10px] text-muted">{weekdayLabel(day)}</span></div>; })}</div></div></section>;
}
