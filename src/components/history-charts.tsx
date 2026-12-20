"use client";

import { useState, type ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ideationSummary, momentSummary, type HistoryPoint } from "@/lib/history-types";
import { MOODS, moodByValue, moodChartValue } from "@/lib/mood";

const series = [
  { key: "energy", name: "Énergie", color: "#C4922E" },
  { key: "mental", name: "État psychique", color: "#5E9A86" },
  { key: "physical", name: "État physique", color: "#6A86B4" },
  { key: "sleep", name: "Sommeil", color: "#D4899E" },
] as const;

const IDEATION = "#E15D5D";
const MOMENT = "#7A4E86";
const LEVEL = "#7A3E6D";
const MOOD_LINE = "#8E6E86";

type ChartPoint = HistoryPoint & {
  ideationMark: number | null;
  momentMark: number | null;
  moodMark: number | null;
};

type SeriesKey = "energy" | "mental" | "physical" | "sleep" | "mood" | "capacity" | "ideation" | "moment";

const NOTE_KEYS: SeriesKey[] = ["energy", "mental", "physical", "sleep", "mood", "ideation", "moment"];

export function HistoryCharts({ points }: { points: HistoryPoint[] }) {
  const data: ChartPoint[] = points.map((point) => ({
    ...point,
    ideationMark: point.ideationPeak,
    momentMark: point.momentPeak,
    moodMark: moodChartValue(point.mood),
  }));
  const hasNotes = data.some(
    (point) =>
      point.energy != null ||
      point.mental != null ||
      point.physical != null ||
      point.sleep != null ||
      point.mood != null ||
      point.moods.length > 0 ||
      point.emotions.length > 0 ||
      point.ideationCount > 0 ||
      point.momentCount > 0,
  );
  const listed = hasNotes ? data.filter((point) => point.capacity != null || hasDayNotes(point)) : [];
  const [hidden, setHidden] = useState<SeriesKey[]>([]);
  const shown = (key: SeriesKey) => !hidden.includes(key);
  const notesVisible = NOTE_KEYS.some(shown);

  function toggle(key: SeriesKey) {
    setHidden((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 18, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="oklch(0.78 0.03 322 / 55%)" vertical={false} />
            <XAxis
              dataKey="label"
              padding={{ left: 8, right: 16 }}
              tick={{ fill: "currentColor", fontSize: 11 }}
              interval="preserveStartEnd"
              tickLine={false}
              axisLine={false}
            />
            {notesVisible ? (
              <YAxis
                yAxisId="notes"
                domain={[1, 10]}
                ticks={[1, 5, 10]}
                width={28}
                tick={{ fill: "currentColor", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
            ) : (
              <YAxis yAxisId="notes" width={0} tick={false} axisLine={false} tickLine={false} />
            )}
            {shown("capacity") ? (
              <YAxis
                yAxisId="level"
                orientation="right"
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                width={40}
                tick={LevelTick}
                tickLine={false}
                axisLine={false}
              />
            ) : (
              <YAxis yAxisId="level" orientation="right" width={0} tick={false} axisLine={false} tickLine={false} />
            )}
            <Tooltip
              content={(props) => <ChartTooltip {...props} hidden={hidden} />}
              contentStyle={{
                background: "oklch(0.995 0.006 320)",
                border: "1px solid oklch(0.9 0.02 322)",
                borderRadius: 16,
                color: "oklch(0.32 0.07 318)",
              }}
            />
            {series.map((item) =>
              shown(item.key) ? (
                <Line
                  key={item.key}
                  yAxisId="notes"
                  type="monotone"
                  dataKey={item.key}
                  name={item.name}
                  stroke={item.color}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls={false}
                />
              ) : null,
            )}
            {shown("capacity") ? (
              <Line
                yAxisId="level"
                type="monotone"
                dataKey="capacity"
                name="Niveau d'énergie"
                stroke={LEVEL}
                strokeWidth={2.5}
                dot={{ r: 3, fill: LEVEL }}
                connectNulls={false}
              />
            ) : null}
            {shown("mood") ? (
              <Line
                yAxisId="notes"
                type="monotone"
                dataKey="moodMark"
                name="Humeur"
                stroke={MOOD_LINE}
                strokeWidth={2}
                dot={MoodDot}
                activeDot={MoodDot}
                connectNulls={false}
                isAnimationActive={false}
              />
            ) : null}
            {shown("ideation") ? (
              <Line
                yAxisId="notes"
                dataKey="ideationMark"
                name="Idée suicidaire"
                stroke="transparent"
                strokeWidth={0}
                connectNulls={false}
                dot={IdeationDot}
                activeDot={IdeationDot}
                isAnimationActive={false}
                legendType="none"
              />
            ) : null}
            {shown("moment") ? (
              <Line
                yAxisId="notes"
                dataKey="momentMark"
                name="Moment important"
                stroke="transparent"
                strokeWidth={0}
                connectNulls={false}
                dot={MomentDot}
                activeDot={MomentDot}
                isAnimationActive={false}
                legendType="none"
              />
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {series.map((item) => (
          <SeriesToggle key={item.key} shown={shown(item.key)} onClick={() => toggle(item.key)}>
            <span className="inline-block size-2.5 rounded-full" style={{ background: item.color }} />
            {item.name}
          </SeriesToggle>
        ))}
        <SeriesToggle shown={shown("mood")} onClick={() => toggle("mood")}>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            {MOODS.map((mood) => (
              <span
                key={mood.value}
                className="inline-block size-2 rounded-full"
                style={{ background: mood.color }}
              />
            ))}
          </span>
          Humeur
        </SeriesToggle>
        <SeriesToggle shown={shown("capacity")} onClick={() => toggle("capacity")}>
          <span className="inline-block size-2.5 rounded-full" style={{ background: LEVEL }} />
          Niveau d&apos;énergie
        </SeriesToggle>
        <SeriesToggle shown={shown("ideation")} onClick={() => toggle("ideation")}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M5 0 L10 10 L0 10 Z" fill={IDEATION} />
          </svg>
          Idée suicidaire
        </SeriesToggle>
        <SeriesToggle shown={shown("moment")} onClick={() => toggle("moment")}>
          <span className="inline-block size-2.5 rounded-full" style={{ background: MOMENT }} />
          Moment important
        </SeriesToggle>
      </ul>
      <p className="text-sm leading-6 text-muted-foreground">Un appui sur un nom masque sa courbe.</p>
      {shown("capacity") ? (
        <p className="text-sm leading-6 text-muted-foreground">
          Le niveau d&apos;énergie suit l&apos;échelle de droite, de 0 à 100. C&apos;est la moyenne entre le niveau de
          la veille et le calcul du jour.
        </p>
      ) : null}
      {listed.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune note sur cette période.</p>
      ) : (
        <ul className="space-y-2 text-sm leading-6">
          {[...listed].reverse().map((point) => (
            <li key={point.date}>
              <span className="font-medium">{point.label}</span>
              {" · "}
              {[
                point.energy != null ? `énergie ${point.energy}` : null,
                point.capacity != null ? `niveau ${point.capacity}` : null,
                point.mental != null ? `psychique ${point.mental}` : null,
                point.physical != null ? `physique ${point.physical}` : null,
                point.sleep != null ? `sommeil ${point.sleep}` : null,
                point.moods.length > 0 ? `humeur ${point.moods.join(", ")}` : null,
                point.emotions.length > 0 ? `émotions ${point.emotions.join(", ")}` : null,
                point.ideationCount > 0 ? ideationSummary(point.ideationCount, point.ideationPeak) : null,
                point.momentCount > 0 ? momentSummary(point.momentCount, point.momentPeak) : null,
              ]
                .filter(Boolean)
                .join(", ")}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SeriesToggle({
  shown,
  onClick,
  children,
}: {
  shown: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={shown}
        onClick={onClick}
        className={`flex items-center gap-2 rounded-full ${shown ? "" : "line-through opacity-40"}`}
      >
        {children}
      </button>
    </li>
  );
}

function hasDayNotes(point: ChartPoint): boolean {
  return (
    point.energy != null ||
    point.mental != null ||
    point.physical != null ||
    point.sleep != null ||
    point.mood != null ||
    point.moods.length > 0 ||
    point.emotions.length > 0 ||
    point.ideationCount > 0 ||
    point.momentCount > 0
  );
}

function LevelTick({
  x = 0,
  y = 0,
  payload,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: number };
}) {
  const value = payload?.value ?? "";
  const left = Number(x) + 6;
  const top = Number(y);
  return (
    <text x={left} y={value === 0 ? top - 6 : top} dy={4} fill={LEVEL} fontSize={11} textAnchor="start">
      {value}
    </text>
  );
}

function MoodDot(props: { cx?: number; cy?: number; payload?: ChartPoint }) {
  const { cx, cy, payload } = props;
  const mood = moodByValue(payload?.mood);
  if (!mood || cx == null || cy == null) return <g />;
  return <circle cx={cx} cy={cy} r={5} fill={mood.color} stroke="#fff" strokeWidth={1.5} />;
}

function IdeationDot(props: { cx?: number; cy?: number; payload?: ChartPoint }) {
  const { cx, cy, payload } = props;
  if (payload?.ideationPeak == null || cx == null || cy == null) return <g />;
  const height = 10;
  const half = 6;
  return (
    <path
      d={`M ${cx} ${cy - height / 2} L ${cx + half} ${cy + height / 2} L ${cx - half} ${cy + height / 2} Z`}
      fill={IDEATION}
    />
  );
}

function MomentDot(props: { cx?: number; cy?: number; payload?: ChartPoint }) {
  const { cx, cy, payload } = props;
  if (payload?.momentPeak == null || cx == null || cy == null) return <g />;
  return <circle cx={cx} cy={cy} r={5} fill={MOMENT} />;
}

function ChartTooltip({
  active,
  payload,
  label,
  hidden = [],
}: {
  active?: boolean;
  payload?: ReadonlyArray<{
    dataKey?: unknown;
    name?: unknown;
    color?: string;
    value?: unknown;
    payload?: ChartPoint;
  }>;
  label?: string | number;
  hidden?: SeriesKey[];
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  const visible = (key: SeriesKey) => !hidden.includes(key);
  const rows = payload.filter(
    (item) =>
      item.dataKey !== "ideationMark" &&
      item.dataKey !== "momentMark" &&
      item.dataKey !== "capacity" &&
      item.dataKey !== "moodMark" &&
      item.value != null &&
      visible(item.dataKey as SeriesKey),
  );
  return (
    <div className="space-y-1 rounded-xl bg-card px-3 py-2 text-sm text-card-foreground ring-1 ring-foreground/10">
      <p className="font-medium">{label}</p>
      {rows.map((item) => (
        <p key={String(item.dataKey)} style={{ color: item.color }}>
          {String(item.name)} : {String(item.value)}
        </p>
      ))}
      {point && visible("mood") && moodByValue(point.mood) ? (
        <p style={{ color: moodByValue(point.mood)?.color }}>Humeur : {moodByValue(point.mood)?.label}</p>
      ) : null}
      {visible("capacity") && point?.capacity != null ? (
        <p style={{ color: LEVEL }}>
          Niveau d&apos;énergie : {point.capacity}
          {point.capacityYesterday != null
            ? `, moyenne de ${point.capacityYesterday} et ${point.capacityToday}`
            : ""}
        </p>
      ) : null}
      {visible("ideation") && point && point.ideationCount > 0 ? (
        <p style={{ color: IDEATION }}>{ideationSummary(point.ideationCount, point.ideationPeak)}</p>
      ) : null}
      {visible("moment") && point && point.momentCount > 0 ? (
        <p style={{ color: MOMENT }}>{momentSummary(point.momentCount, point.momentPeak)}</p>
      ) : null}
    </div>
  );
}
