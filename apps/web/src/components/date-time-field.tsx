"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";

type Meridiem = "AM" | "PM";

interface DateTimeFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  ariaLabel: string;
}

interface ClockParts {
  date?: Date;
  hour12: number;
  minute: number;
  ampm: Meridiem;
}

const hours = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = Array.from({ length: 60 }, (_, index) => index);

function parseLocalDateTime(value: string): ClockParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour24 = Number(match[4]);
  const minute = Number(match[5]);
  if ([year, month, day, hour24, minute].some((part) => Number.isNaN(part))) return null;
  const ampm: Meridiem = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { date: new Date(year, month - 1, day), hour12, minute, ampm };
}

function to24Hour(hour12: number, ampm: Meridiem) {
  if (ampm === "AM") return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

function toLocalDateTime(date: Date, hour12: number, minute: number, ampm: Meridiem) {
  const hour = to24Hour(hour12, ampm);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatLabel(value: string) {
  const parts = parseLocalDateTime(value);
  if (!parts?.date) return "";
  const dateLabel = parts.date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${dateLabel}, ${parts.hour12}:${String(parts.minute).padStart(2, "0")} ${parts.ampm}`;
}

export function DateTimeField({ value, onChange, disabled, required, ariaLabel }: DateTimeFieldProps) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const parsed = parseLocalDateTime(value);
  const [hour12, setHour12] = useState(parsed?.hour12 ?? 7);
  const [minute, setMinute] = useState(parsed?.minute ?? 0);
  const [ampm, setAmpm] = useState<Meridiem>(parsed?.ampm ?? "PM");
  const [date, setDate] = useState<Date | undefined>(parsed?.date);

  useEffect(() => {
    const next = parseLocalDateTime(value);
    setDate(next?.date);
    setHour12(next?.hour12 ?? 7);
    setMinute(next?.minute ?? 0);
    setAmpm(next?.ampm ?? "PM");
  }, [value]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function commit(next: ClockParts) {
    setDate(next.date);
    setHour12(next.hour12);
    setMinute(next.minute);
    setAmpm(next.ampm);
    onChange(next.date ? toLocalDateTime(next.date, next.hour12, next.minute, next.ampm) : "");
  }

  const selectClass =
    "min-h-11 w-full rounded-[7px] border border-[#dcded7] bg-white px-2 font-dm text-sm text-bobal-teal outline-none focus:border-bobal-orange focus:outline-2 focus:outline-bobal-orange/35";

  return (
    <div className="relative" ref={rootRef}>
      <input
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={panelId}
        className="cursor-pointer"
        readOnly
        required={required}
        disabled={disabled}
        placeholder="Choose date and time"
        value={formatLabel(value)}
        onClick={() => {
          if (!disabled) setOpen(true);
        }}
        onFocus={() => {
          if (!disabled) setOpen(true);
        }}
      />
      {open && !disabled ? (
        <div
          id={panelId}
          className="absolute top-full left-0 z-30 mt-2 w-max max-w-[calc(100vw-48px)] rounded-bobal-card border border-[#dcded7] bg-white p-3 text-bobal-teal shadow-[0_8px_24px_rgba(1,65,66,0.16)]"
        >
          <DayPicker
            mode="single"
            selected={date}
            onSelect={(selected) => commit({ date: selected, hour12, minute, ampm })}
            className="font-dm text-bobal-teal"
            style={{
              "--rdp-accent-color": "#014142",
              "--rdp-accent-background-color": "#e7f3f3",
              "--rdp-today-color": "#fb620f",
            } as CSSProperties}
          />
          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#eee9df] pt-3">
            <div>
              <span className="mb-1 block font-dm text-[11px] font-bold text-[#40534b]">Hour</span>
              <select
                aria-label={`${ariaLabel} hour`}
                className={selectClass}
                value={hour12}
                onChange={(event) =>
                  commit({ date, hour12: Number(event.target.value), minute, ampm })
                }
              >
                {hours.map((hour) => (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1 block font-dm text-[11px] font-bold text-[#40534b]">Minute</span>
              <select
                aria-label={`${ariaLabel} minute`}
                className={selectClass}
                value={minute}
                onChange={(event) =>
                  commit({ date, hour12, minute: Number(event.target.value), ampm })
                }
              >
                {minutes.map((item) => (
                  <option key={item} value={item}>
                    {String(item).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1 block font-dm text-[11px] font-bold text-[#40534b]">AM/PM</span>
              <select
                aria-label={`${ariaLabel} meridiem`}
                className={selectClass}
                value={ampm}
                onChange={(event) =>
                  commit({ date, hour12, minute, ampm: event.target.value as Meridiem })
                }
              >
                <option value="AM">AM</option>
                <option value="PM">PM</option>
              </select>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
