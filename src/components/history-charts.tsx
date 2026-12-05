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

type ChartPoint = HistoryPoint & { ideationMark: number | null; momentMark: number | null };

export function HistoryCharts({ points }: { points: HistoryPoint[] }) {
  const data: ChartPoint[] = points.map((point) => ({
    ...point,
    ideationMark: point.ideationPeak,
    momentMark: point.momentPeak,
  }));
  const listed = data.filter(
    (point) =>
      point.energy != null ||
      point.mental != null ||
      point.physical != null ||
      point.sleep != null ||
      point.ideationCount > 0 ||
      point.momentCount > 0,
  );

  return (
    <div className="space-y-4">
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 18, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="oklch(0.78 0.03 322 / 55%)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "currentColor", fontSize: 11 }}
              interval="preserveStartEnd"
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={[1, 10]}
              ticks={[1, 5, 10]}
              width={28}
              tick={{ fill: "currentColor", fontSize: 11 }}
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
    (item) => item.dataKey !== "ideationMark" && item.dataKey !== "momentMark" && item.value != null,
  );
  return (
    <div className="space-y-1 rounded-xl bg-card px-3 py-2 text-sm text-card-foreground ring-1 ring-foreground/10">
      <p className="font-medium">{label}</p>
      {rows.map((item) => (
        <p key={String(item.dataKey)} style={{ color: item.color }}>
          {String(item.name)} : {String(item.value)}
        </p>
      ))}
      {point && point.ideationCount > 0 ? (
        <p style={{ color: IDEATION }}>{ideationSummary(point.ideationCount, point.ideationPeak)}</p>
      ) : null}
      {point && point.momentCount > 0 ? (
        <p style={{ color: MOMENT }}>{momentSummary(point.momentCount, point.momentPeak)}</p>
      ) : null}
    </div>
  );
}
