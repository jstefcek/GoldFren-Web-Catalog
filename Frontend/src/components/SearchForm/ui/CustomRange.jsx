import { useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import { useTranslation } from "react-i18next";
import { Input } from "../../ui/shadcn/input";

function roundToStep(value, min, step) {
  const decimals = String(step).split(".")[1]?.length ?? 0;
  return Number((min + Math.round((value - min) / step) * step).toFixed(decimals));
}

function RangeInput({ value, label, min, max, step, disabled, onCommit }) {
  const [draft, setDraft] = useState(null);

  function commit(valueAsNumber) {
    if (!Number.isFinite(valueAsNumber)) return;
    const next = Math.min(max, Math.max(min, roundToStep(valueAsNumber, min, step)));
    if (next !== value) onCommit(next);
  }

  return (
    <Input
      type="number"
      aria-label={label}
      className="h-10 w-20 px-2 text-center tabular-nums"
      value={draft ?? value}
      onChange={(event) => {
        setDraft(event.currentTarget.value);
        if (event.currentTarget.validity.valid) commit(event.currentTarget.valueAsNumber);
      }}
      onBlur={(event) => {
        if (draft !== null) commit(event.currentTarget.valueAsNumber);
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && draft !== null) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
    />
  );
}

export function CustomRangeSlider({ label, min, max, step = 1, valueMin, valueMax, disabled, onChange }) {
  const { t } = useTranslation();
  const title = t(label);
  const minLabel = t("search.range_min", { label: title });
  const maxLabel = t("search.range_max", { label: title });
  const minBound = roundToStep(valueMin + step, min, step);
  const maxBound = roundToStep(valueMax - step, min, step);
  const thumbClass = "block size-6 rounded-full border-2 border-white bg-brand shadow-md hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-disabled:bg-gray-300";

  return (
    <div role="group" aria-label={title} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-gray-800">{title}</span>
        <div className="flex items-center gap-2">
          <RangeInput value={valueMin} label={minLabel} min={min} max={maxBound} step={step} disabled={disabled} onCommit={(value) => onChange([value, valueMax])} />
          <span aria-hidden="true" className="text-gray-400">–</span>
          <RangeInput value={valueMax} label={maxLabel} min={minBound} max={max} step={step} disabled={disabled} onCommit={(value) => onChange([valueMin, value])} />
        </div>
      </div>
      <Slider.Root
        value={[valueMin, valueMax]}
        onValueChange={onChange}
        min={min}
        max={max}
        step={step}
        minStepsBetweenThumbs={1}
        preserveThumbOrder
        disabled={disabled}
        className="relative flex h-9 touch-none items-center select-none"
      >
        <Slider.Track className="relative h-2 grow overflow-hidden rounded-full bg-gray-200">
          <Slider.Range className="absolute h-full rounded-full bg-brand data-disabled:bg-gray-300" />
        </Slider.Track>
        <Slider.Thumb aria-label={minLabel} aria-valuemax={maxBound} aria-disabled={disabled || undefined} className={thumbClass} />
        <Slider.Thumb aria-label={maxLabel} aria-valuemin={minBound} aria-disabled={disabled || undefined} className={thumbClass} />
      </Slider.Root>
      <div className="flex justify-between text-xs text-gray-500" aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
