"use client";

import { useEffect, useMemo, useState } from "react";
import {
  dateKey,
  formatJalaliFull,
  gregorianToJalali,
  iranianWeekday,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  jalaliMonthDays,
  jalaliToGregorian,
  toFaDigits,
} from "@/lib/jalali";
import { pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

const TIME_WINDOWS = [
  { id: "express", label: "ارسال فوری (۳۰ تا ۴۵ دقیقه)", todayOnly: true },
  { id: "09-12", label: "بازه ۰۹:۰۰ تا ۱۲:۰۰", todayOnly: false },
  { id: "12-15", label: "بازه ۱۲:۰۰ تا ۱۵:۰۰", todayOnly: false },
  { id: "15-18", label: "بازه ۱۵:۰۰ تا ۱۸:۰۰", todayOnly: false },
  { id: "18-21", label: "بازه ۱۸:۰۰ تا ۲۱:۰۰", todayOnly: false },
  { id: "21-23", label: "بازه ۲۱:۰۰ تا ۲۳:۰۰", todayOnly: false },
] as const;

interface JalaliDeliveryPickerProps {
  value: string;
  onChange: (formattedSlot: string) => void;
  isStoreOpenNow: boolean;
  maxDaysAhead?: number;
}

export function JalaliDeliveryPicker({
  value,
  onChange,
  isStoreOpenNow,
  maxDaysAhead = 14,
}: JalaliDeliveryPickerProps) {
  const { lang } = useTiffany();

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const minDate = useMemo(() => {
    const d = new Date(today);
    // If store is currently closed, start default selection on tomorrow for convenience, while still letting user view today
    if (!isStoreOpenNow) d.setDate(d.getDate() + 1);
    return d;
  }, [today, isStoreOpenNow]);

  const maxDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + maxDaysAhead);
    return d;
  }, [today, maxDaysAhead]);

  const [selectedDate, setSelectedDate] = useState<Date>(() => minDate);
  const [selectedWindow, setSelectedWindow] = useState<string>(() => (isStoreOpenNow ? "express" : "09-12"));

  const [viewYear, setViewYear] = useState<number>(() => {
    const [jy] = gregorianToJalali(minDate.getFullYear(), minDate.getMonth() + 1, minDate.getDate());
    return jy;
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    const [, jm] = gregorianToJalali(minDate.getFullYear(), minDate.getMonth() + 1, minDate.getDate());
    return jm;
  });

  const isSelectedToday = dateKey(selectedDate) === dateKey(today);

  // Keep selectedWindow valid when switching between today and future dates or open/closed state
  useEffect(() => {
    if (selectedWindow === "express" && (!isSelectedToday || !isStoreOpenNow)) {
      setSelectedWindow("09-12");
    }
  }, [isSelectedToday, isStoreOpenNow, selectedWindow]);

  // Emit formatted Persian slot string whenever date or window changes
  useEffect(() => {
    const winObj = TIME_WINDOWS.find((w) => w.id === selectedWindow) || TIME_WINDOWS[1];
    const dateLabel = formatJalaliFull(selectedDate);
    const formatted =
      winObj.id === "express" && isSelectedToday
        ? `امروز (${dateLabel}) · ${winObj.label}`
        : `${dateLabel} · ${winObj.label}`;
    if (formatted !== value) {
      onChange(formatted);
    }
  }, [selectedDate, selectedWindow, isSelectedToday, onChange, value]);

  const [minJY, minJM] = gregorianToJalali(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const [maxJY, maxJM] = gregorianToJalali(maxDate.getFullYear(), maxDate.getMonth() + 1, maxDate.getDate());

  const canPrevMonth = viewYear > minJY || (viewYear === minJY && viewMonth > minJM);
  const canNextMonth = viewYear < maxJY || (viewYear === maxJY && viewMonth < maxJM);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  };

  // Build calendar cells for (viewYear, viewMonth)
  const cells = useMemo(() => {
    const daysCount = jalaliMonthDays(viewYear, viewMonth);
    const [gy, gm, gd] = jalaliToGregorian(viewYear, viewMonth, 1);
    const firstDate = new Date(gy, gm - 1, gd);
    const leadBlanks = iranianWeekday(firstDate);

    const out: Array<{ blank: true; key: string } | { blank: false; key: string; jd: number; date: Date; disabled: boolean; isToday: boolean; isSelected: boolean }> = [];
    for (let i = 0; i < leadBlanks; i++) {
      out.push({ blank: true, key: `b-${i}` });
    }
    const todayTs = today.getTime();
    const maxTs = maxDate.getTime();
    const selKey = dateKey(selectedDate);
    const todayKey = dateKey(today);

    for (let jd = 1; jd <= daysCount; jd++) {
      const [cy, cm, cd] = jalaliToGregorian(viewYear, viewMonth, jd);
      const d = new Date(cy, cm - 1, cd);
      d.setHours(0, 0, 0, 0);
      const ts = d.getTime();
      const k = dateKey(d);
      const isT = k === todayKey;
      const disabled = ts < todayTs || ts > maxTs || (isT && !isStoreOpenNow);
      out.push({
        blank: false,
        key: k,
        jd,
        date: d,
        disabled,
        isToday: isT,
        isSelected: k === selKey,
      });
    }
    return out;
  }, [viewYear, viewMonth, today, maxDate, selectedDate, isStoreOpenNow]);

  const availableWindows = TIME_WINDOWS.filter((w) => !w.todayOnly || (isSelectedToday && isStoreOpenNow));

  return (
    <div className="jcal-wrap">
      <div className="jcal-card">
        <div className="jcal-head">
          <button
            type="button"
            className="jcal-nav"
            disabled={!canPrevMonth}
            aria-label={pickText(lang, "ماه قبل", "Previous month", "Önceki ay")}
            onClick={() => shiftMonth(-1)}
          >
            <Icon name="chev" size={15} cls="back-ico" />
          </button>

          <strong className="jcal-month">
            {JALALI_MONTHS[viewMonth - 1]} {toFaDigits(viewYear)}
          </strong>

          <button
            type="button"
            className="jcal-nav"
            disabled={!canNextMonth}
            aria-label={pickText(lang, "ماه بعد", "Next month", "Sonraki ay")}
            onClick={() => shiftMonth(1)}
          >
            <Icon name="chevL" size={15} cls="chev" />
          </button>
        </div>

        <div className="jcal-weekdays">
          {JALALI_WEEKDAYS_SHORT.map((wd) => (
            <span key={wd}>{wd}</span>
          ))}
        </div>

        <div className="jcal-grid">
          {cells.map((cell) =>
            cell.blank ? (
              <span key={cell.key} className="jcal-blank" />
            ) : (
              <button
                key={cell.key}
                type="button"
                disabled={cell.disabled}
                className={`jcal-day${cell.isSelected ? " is-sel" : ""}${cell.isToday ? " is-today" : ""}`}
                onClick={() => setSelectedDate(cell.date)}
              >
                <span>{toFaDigits(cell.jd)}</span>
              </button>
            )
          )}
        </div>
      </div>

      <div className="jcal-slots-col">
        <div className="jcal-selected-banner">
          <Icon name="clock" size={15} />
          <div>
            <small>{pickText(lang, "تاریخ انتخاب‌شده:", "Selected date:", "Seçilen tarih:")}</small>
            <b>{formatJalaliFull(selectedDate)}</b>
          </div>
        </div>

        <p className="eyebrow" style={{ margin: "12px 0 8px" }}>
          {pickText(lang, "انتخاب بازه ساعتی تحویل", "Select time window", "Saat aralığı")}
        </p>

        <div className="jcal-windows">
          {availableWindows.map((w) => {
            const active = selectedWindow === w.id;
            return (
              <button
                key={w.id}
                type="button"
                className={`dk-slot${active ? " on" : ""}`}
                onClick={() => setSelectedWindow(w.id)}
              >
                <Icon name={w.id === "express" ? "truck" : "clock"} size={14} />
                <span>{w.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
