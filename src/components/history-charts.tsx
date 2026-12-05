"use client";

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

const series = [
  { key: "energy", name: "Énergie", color: "#C4922E" },
  { key: "mental", name: "État psychique", color: "#5E9A86" },
  { key: "physical", name: "État physique", color: "#6A86B4" },
  { key: "sleep", name: "Sommeil", color: "#D4899E" },
] as const;

const IDEATION = "#E15D5D";
const MOMENT = "#7A4E86";
const LEVEL = "#7A3E6D";

type ChartPoint = HistoryPoint & { ideationMark: number | null; momentMark: number | null };

export function HistoryCharts({ points }: { points: HistoryPoint[] }) {
  const data: ChartPoint[] = points.map((point) => ({
    ...point,
    ideationMark: point.ideationPeak,
    momentMark: point.momentPeak,
  }));
  const hasNotes = data.some(
    (point) =>
      point.energy != null ||
      point.mental != null ||
      point.physical != null ||
      point.sleep != null ||
      point.ideationCount > 0 ||
      point.momentCount > 0,
  );
  const listed = hasNotes ? data.filter((point) => point.capacity != null || hasDayNotes(point)) : [];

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
            <YAxis
              yAxisId="notes"
              domain={[1, 10]}
              ticks={[1, 5, 10]}
              width={28}
              tick={{ fill: "currentColor", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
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
            <Tooltip
              content={<ChartTooltip />}
              contentStyle={{
                background: "oklch(0.995 0.006 320)",
                border: "1px solid oklch(0.9 0.02 322)",
                borderRadius: 16,
                color: "oklch(0.32 0.07 318)",
              }}
            />
            {series.map((item) => (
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
            ))}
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
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {series.map((item) => (
          <li key={item.key} className="flex items-center gap-2">
            <span className="inline-block size-2.5 rounded-full" style={{ background: item.color }} />
            {item.name}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-full" style={{ background: LEVEL }} />
          Niveau d&apos;énergie
        </li>
        <li className="flex items-center gap-2">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M5 0 L10 10 L0 10 Z" fill={IDEATION} />
          </svg>
          Idée suicidaire
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-full" style={{ background: MOMENT }} />
          Moment important
        </li>
      </ul>
      <p className="text-sm leading-6 text-muted-foreground">
        Le niveau d&apos;énergie suit l&apos;échelle de droite, de 0 à 100. C&apos;est la moyenne entre le niveau de la
        veille et le calcul du jour.
      </p>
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

function hasDayNotes(point: ChartPoint): boolean {
  return (
    point.energy != null ||
    point.mental != null ||
    point.physical != null ||
    point.sleep != null ||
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
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: unknown; name?: unknown; color?: string; value?: unknown; payload?: ChartPoint }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  const rows = payload.filter(
    (item) =>
      item.dataKey !== "ideationMark" &&
      item.dataKey !== "momentMark" &&
      item.dataKey !== "capacity" &&
      item.value != null,
  );
  return (
    <div className="space-y-1 rounded-xl bg-card px-3 py-2 text-sm text-card-foreground ring-1 ring-foreground/10">
      <p className="font-medium">{label}</p>
      {rows.map((item) => (
        <p key={String(item.dataKey)} style={{ color: item.color }}>
          {String(item.name)} : {String(item.value)}
        </p>
      ))}
      {point?.capacity != null ? (
        <p style={{ color: LEVEL }}>
          Niveau d&apos;énergie : {point.capacity}
          {point.capacityYesterday != null
            ? `, moyenne de ${point.capacityYesterday} et ${point.capacityToday}`
            : ""}
        </p>
      ) : null}
      {point && point.ideationCount > 0 ? (
        <p style={{ color: IDEATION }}>{ideationSummary(point.ideationCount, point.ideationPeak)}</p>
      ) : null}
      {point && point.momentCount > 0 ? (
        <p style={{ color: MOMENT }}>{momentSummary(point.momentCount, point.momentPeak)}</p>
      ) : null}
    </div>
  );
}
