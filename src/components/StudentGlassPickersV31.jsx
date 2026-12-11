import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";

const pad = (value) => String(value).padStart(2, "0");
const keyOf = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dateFromKey = (value) => {
  const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(value || ""));
  return match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
    : new Date();
};
function useDismiss(isOpen, close, ref) {
  useEffect(() => {
    if (!isOpen) return;
    const key = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    const click = (e) => {
      if (!ref.current?.contains(e.target)) close();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", click);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", click);
    };
  }, [isOpen, close, ref]);
}

export function StudentGlassDatePickerV31({ value, onChange, label = "Date", min, max }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => dateFromKey(value));
  const ref = useRef(null);
  useDismiss(open, () => setOpen(false), ref);
  useEffect(() => {
    if (open) setMonth(dateFromKey(value));
  }, [open, value]);
  const days = useMemo(() => {
    const start = new Date(month.getFullYear(), month.getMonth(), 1, 12);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);
  const move = (offset) =>
    setMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + offset, 1, 12),
    );
  return (
    <div className={`ctv31-picker${open ? " is-open" : ""}`} ref={ref}>
      <button
        type="button"
        className="ctv31-picker-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="calendar" size={16} />
        <span>
          {value
            ? dateFromKey(value).toLocaleDateString("en-PH", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : "Choose a date"}
        </span>
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <div
          className="ctv31-picker-popup ctv31-date-popup"
          role="dialog"
          aria-label={`${label} selector`}
        >
          <div className="ctv31-date-head">
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Previous month"
            >
              <Icon name="chevron-right" className="ctv31-back" size={17} />
            </button>
            <strong>
              {month.toLocaleDateString("en-PH", {
                month: "long",
                year: "numeric",
              })}
            </strong>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Next month"
            >
              <Icon name="chevron-right" size={17} />
            </button>
          </div>
          <div className="ctv31-date-days">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="ctv31-date-grid">
            {days.map((date) => {
              const key = keyOf(date);
              return (
                <button
                  type="button"
                  key={key}
                  className={`${date.getMonth() !== month.getMonth() ? "is-other " : ""}${key === value ? "is-picked " : ""}${key === keyOf(new Date()) ? "is-today" : ""}`}
                  aria-pressed={key === value}
                  disabled={Boolean((min && key < min) || (max && key > max))}
                  aria-label={date.toLocaleDateString("en-PH", {dateStyle:"full"})}
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="ctv31-picker-today"
            disabled={Boolean((min && keyOf(new Date()) < min) || (max && keyOf(new Date()) > max))}
            onClick={() => {
              onChange(keyOf(new Date()));
              setOpen(false);
            }}
          >
            Choose today
          </button>
        </div>
      )}
    </div>
  );
}

const timeOptions = Array.from({ length: 48 }, (_, i) => {
  const minutes = i * 30;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return {
    value: `${pad(hour)}:${pad(minute)}`,
    label: `${hour % 12 || 12}:${pad(minute)} ${hour >= 12 ? "PM" : "AM"}`,
  };
});
const timeLabel = (value) => {
  const match = /^(\d{1,2}):(\d\d)/.exec(String(value || ""));
  if (!match) return "Choose a time";
  const h = Number(match[1]);
  return `${h % 12 || 12}:${match[2]} ${h >= 12 ? "PM" : "AM"}`;
};
export function StudentGlassTimePickerV31({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useDismiss(open, () => setOpen(false), ref);
  return (
    <div className={`ctv31-picker${open ? " is-open" : ""}`} ref={ref}>
      <button
        type="button"
        className="ctv31-picker-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="clock" size={16} />
        <span>{timeLabel(value)}</span>
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <div className="ctv31-picker-popup ctv31-time-popup">
          <strong className="ctv31-time-title">Select a time</strong>
          <div
            className="ctv31-time-options"
            role="listbox"
            aria-label="Time slots"
          >
            {timeOptions.map((opt) => (
              <button
                type="button"
                key={opt.value}
                role="option"
                aria-selected={value === opt.value}
                className={value === opt.value ? "is-picked" : ""}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <label className="ctv31-custom-time">
            Or enter a specific time
            <input
              type="time"
              value={value}
              onChange={(event) => onChange(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="ctv31-time-done"
            onClick={() => setOpen(false)}
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}
