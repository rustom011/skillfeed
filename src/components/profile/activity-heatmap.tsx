"use client";

import { useMemo, useState } from "react";
import {
  formatDateUTC,
  formatPrettyDate,
  parseDateUTC,
  shiftDateString,
  formatLocalDate,
} from "@/lib/dates";
import type { DailyActivity } from "@/types/database";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function levelFromCount(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

const HEAT_BG: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "var(--heat-0)",
  1: "var(--heat-1)",
  2: "var(--heat-2)",
  3: "var(--heat-3)",
  4: "var(--heat-4)",
};

export function ActivityHeatmap({
  activities,
}: {
  activities: DailyActivity[];
}) {
  const [hovered, setHovered] = useState<{
    date: string;
    count: number;
  } | null>(null);

  const { weeks, totalContributions, monthTicks } = useMemo(() => {
    const countMap = new Map<string, number>();
    let total = 0;
    for (const row of activities) {
      countMap.set(row.activity_date, row.count);
      total += row.count;
    }

    const todayStr = formatLocalDate();
    const todayUtc = parseDateUTC(todayStr);
    // Build 53 weeks (approx 12 months) ending on today's Saturday column
    const startRaw = shiftDateString(todayStr, -364);
    const startDt = parseDateUTC(startRaw);
    // Align start backward to Sunday (getUTCDay() === 0)
    const startAligned = shiftDateString(startRaw, -startDt.getUTCDay());

    const endPadding = 6 - todayUtc.getUTCDay();
    const endAligned = shiftDateString(todayStr, endPadding);

    const weekCols: Array<Array<{ date: string; count: number; isFuture: boolean }>> = [];
    let cursor = startAligned;
    while (cursor <= endAligned) {
      const col: Array<{ date: string; count: number; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        col.push({
          date: cursor,
          count: countMap.get(cursor) ?? 0,
          isFuture: cursor > todayStr,
        });
        cursor = shiftDateString(cursor, 1);
      }
      weekCols.push(col);
    }

    const ticks: Array<{ colIndex: number; label: string }> = [];
    let lastMonth = -1;
    weekCols.forEach((col, colIndex) => {
      const firstDay = parseDateUTC(col[0].date);
      const month = firstDay.getUTCMonth();
      if (month !== lastMonth) {
        ticks.push({ colIndex, label: MONTH_LABELS[month] });
        lastMonth = month;
      }
    });

    // Also verify UTC formatting usage
    void formatDateUTC;

    return {
      weeks: weekCols,
      totalContributions: total,
      monthTicks: ticks,
    };
  }, [activities]);

  // Mobile displays last 26 weeks (~6 months) cleanly without crowding
  const mobileWeeks = weeks.slice(-26);

  return (
    <div className="sf-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-text">Activity Heatmap</h3>
          <p className="text-xs text-text-secondary">
            <span className="font-semibold text-text tabular-nums">
              {totalContributions}
            </span>{" "}
            total activities in the past 12 months
          </p>
        </div>

        <div className="text-xs text-text-secondary min-h-[18px]">
          {hovered ? (
            <span>
              <strong className="text-text tabular-nums">{hovered.count}</strong>{" "}
              {hovered.count === 1 ? "activity" : "activities"} on{" "}
              <strong className="text-text">{formatPrettyDate(hovered.date)}</strong>
            </span>
          ) : (
            <span className="text-text-muted">Hover a square for details</span>
          )}
        </div>
      </div>

      {/* Desktop 12-month grid */}
      <div className="hidden sm:block overflow-x-auto pb-1">
        <div className="inline-block min-w-max">
          <div className="relative h-4 mb-1 ml-7">
            {monthTicks.map((tick) => (
              <span
                key={`${tick.label}-${tick.colIndex}`}
                className="absolute text-[10px] text-text-muted"
                style={{ left: `${tick.colIndex * 14}px` }}
              >
                {tick.label}
              </span>
            ))}
          </div>
          <div className="flex gap-1">
            <div className="flex flex-col justify-between pr-1.5 text-[9px] text-text-muted py-[14px] h-[94px]">
              <span>Mon</span>
              <span>Wed</span>
              <span>Fri</span>
            </div>
            <div className="flex gap-[3px]">
              {weeks.map((week, wi) => (
                <div key={wi} className="flex flex-col gap-[3px]">
                  {week.map((cell) => {
                    if (cell.isFuture) {
                      return (
                        <div
                          key={cell.date}
                          className="h-[11px] w-[11px] rounded-[2px] opacity-0"
                        />
                      );
                    }
                    const lvl = levelFromCount(cell.count);
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onMouseEnter={() =>
                          setHovered({ date: cell.date, count: cell.count })
                        }
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() =>
                          setHovered({ date: cell.date, count: cell.count })
                        }
                        title={`${cell.count} activities on ${formatPrettyDate(cell.date)}`}
                        className="h-[11px] w-[11px] rounded-[2px] transition-transform hover:scale-125 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                        style={{ backgroundColor: HEAT_BG[lvl] }}
                        aria-label={`${cell.count} activities on ${formatPrettyDate(cell.date)}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile 6-month grid */}
      <div className="sm:hidden overflow-x-auto pb-1">
        <div className="flex gap-[3px] min-w-max">
          {mobileWeeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((cell) => {
                if (cell.isFuture) {
                  return (
                    <div
                      key={cell.date}
                      className="h-[10px] w-[10px] rounded-[2px] opacity-0"
                    />
                  );
                }
                const lvl = levelFromCount(cell.count);
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() =>
                      setHovered({ date: cell.date, count: cell.count })
                    }
                    className="h-[10px] w-[10px] rounded-[2px] cursor-pointer"
                    style={{ backgroundColor: HEAT_BG[lvl] }}
                    aria-label={`${cell.count} activities on ${formatPrettyDate(cell.date)}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] text-text-muted">
          Showing last 6 months • Tap any square to inspect
        </p>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-end gap-1.5 text-[10px] text-text-muted pt-1">
        <span>Less</span>
        {([0, 1, 2, 3, 4] as const).map((lvl) => (
          <span
            key={lvl}
            className="h-[10px] w-[10px] rounded-[2px] inline-block"
            style={{ backgroundColor: HEAT_BG[lvl] }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
