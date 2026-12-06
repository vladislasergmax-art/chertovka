import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { STICKER_GROUPS, normalizeSticker, searchStickers } from "@/lib/habits/stickers";

export function StickerSheet({
  title,
  selected,
  recent,
  onSelect,
  onClose,
}: {
  title: string;
  selected: string;
  recent: string[];
  onSelect: (sticker: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [groupId, setGroupId] = useState(STICKER_GROUPS[0]?.id ?? "");
  const found = useMemo(() => searchStickers(query), [query]);
  const browsing = query.trim().length === 0;
  const group = STICKER_GROUPS.find((item) => item.id === groupId) ?? STICKER_GROUPS[0];
  const items = browsing ? (group?.items ?? []) : found;

  function takeCustom(value: string) {
    const next = normalizeSticker(value);
    if (next) onSelect(next);
  }

  return (
    <section className="mb-2 rounded-card bg-surface p-3 shadow-card" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-sm font-medium text-ink">{title}</h2>
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full text-muted transition-transform duration-150 ease-out active:scale-[0.96]"
          aria-label="Закрыть стикеры"
          onClick={onClose}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <label className="sr-only" htmlFor="custom-sticker">
        Свой стикер
      </label>
      <input
        id="custom-sticker"
        maxLength={16}
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Любой стикер с клавиатуры"
        onChange={(event) => {
          takeCustom(event.target.value);
          event.target.value = "";
        }}
        className="h-11 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
      />
      <label className="sr-only" htmlFor="sticker-search">
        Найти стикер
      </label>
      <input
        id="sticker-search"
        value={query}
        autoComplete="off"
        placeholder="Найти: вода, сон, книга"
        onChange={(event) => setQuery(event.target.value)}
        className="mt-2 h-11 w-full rounded-xl bg-bg px-3 text-base text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stamp"
      />
      {browsing && recent.length > 0 ? (
        <div className="mt-3">
          <p className="text-xs text-muted">Недавние</p>
          <div className="mt-1 flex gap-1 overflow-x-auto">
            {recent.map((emoji) => (
              <StickerButton key={emoji} emoji={emoji} selected={emoji === selected} onSelect={onSelect} />
            ))}
          </div>
        </div>
      ) : null}
      {browsing ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {STICKER_GROUPS.map((item) => {
            const active = item.id === group?.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setGroupId(item.id)}
                className={`h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-transform duration-150 ease-out active:scale-[0.96] ${
                  active ? "bg-stamp text-on-stamp" : "bg-bg text-ink ring-2 ring-line"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">
          {items.length === 0 ? "В наборе нет — вставьте свой выше" : "Нашлось в наборе"}
        </p>
      )}
      <div className="mt-2 grid max-h-52 grid-cols-6 gap-1 overflow-y-auto">
        {browsing ? (
          <button
            type="button"
            aria-pressed={selected === ""}
            aria-label="Без стикера"
            onClick={() => onSelect("")}
            className={`flex size-11 items-center justify-center rounded-xl text-xs font-medium text-muted transition-transform duration-150 ease-out active:scale-[0.96] ${
              selected === "" ? "ring-2 ring-stamp" : "ring-2 ring-line"
            }`}
          >
            Нет
          </button>
        ) : null}
        {items.map((emoji) => (
          <StickerButton key={emoji} emoji={emoji} selected={emoji === selected} onSelect={onSelect} />
        ))}
      </div>
    </section>
  );
}

function StickerButton({
  emoji,
  selected,
  onSelect,
}: {
  emoji: string;
  selected: boolean;
  onSelect: (emoji: string) => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Стикер ${emoji}`}
      aria-pressed={selected}
      onClick={() => onSelect(emoji)}
      className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-2xl leading-none transition-transform duration-150 ease-out active:scale-[0.96] ${
        selected ? "ring-2 ring-stamp" : ""
      }`}
    >
      {emoji}
    </button>
  );
}
