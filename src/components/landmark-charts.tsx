"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  axisDomain,
  defaultAxes,
  listDailyMetrics,
  metricValue,
  type DailyMetric,
  type MetricGroup,
} from "@/lib/landmarks";
import type { HistoryPoint, WindowDays } from "@/lib/history-types";

const LEFT_COLOR = "#C4922E";
const RIGHT_COLOR = "#5E9A86";
const GROUPS: MetricGroup[] = ["Notes", "Activités", "Questions", "Événements"];

const selectClass =
  "h-12 w-full rounded-lg border border-input bg-card px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function LandmarkCharts({
  points,
  days,
  leftId,
  rightId,
}: {
  points: HistoryPoint[];
  days: WindowDays;
  leftId?: string;
  rightId?: string;
}) {
  const router = useRouter();
  const metrics = useMemo(() => listDailyMetrics(points), [points]);
  const defaults = useMemo(() => defaultAxes(metrics, points), [metrics, points]);
  const chosenLeft = leftId && metrics.some((metric) => metric.id === leftId) ? leftId : defaults.left;
  const chosenRight = rightId && metrics.some((metric) => metric.id === rightId) ? rightId : defaults.right;

  if (metrics.length === 0) return null;
  const left = metrics.find((metric) => metric.id === chosenLeft) ?? metrics[0];
  const right = metrics.find((metric) => metric.id === chosenRight) ?? left;
  if (!left || !right) return null;

  const rows = points.map((point) => ({
    label: point.label,
    left: metricValue(point, left.id),
    right: metricValue(point, right.id),
  }));

  function choose(side: "left" | "right", id: string) {
    const params = new URLSearchParams();
    if (days === 30) params.set("days", "30");
    params.set("left", side === "left" ? id : left.id);
    params.set("right", side === "right" ? id : right.id);
    router.replace(`/historique?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">
        Chaque axe porte une mesure du quotidien. Les deux courbes partagent les jours, chacune avec son échelle.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <AxisSelect label="Axe gauche" value={left.id} metrics={metrics} onChange={(id) => choose("left", id)} />
        <AxisSelect label="Axe droit" value={right.id} metrics={metrics} onChange={(id) => choose("right", id)} />
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 18, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="oklch(0.78 0.03 322 / 55%)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "currentColor", fontSize: 11 }}
              interval="preserveStartEnd"
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              yAxisId="left"
              orientation="left"
              domain={axisDomain(rows.map((row) => row.left))}
              width={36}
              allowDecimals={false}
              tick={{ fill: LEFT_COLOR, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={axisDomain(rows.map((row) => row.right))}
              width={36}
              allowDecimals={false}
              tick={{ fill: RIGHT_COLOR, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              content={<AxisTooltip left={left} right={right} />}
              contentStyle={{
                background: "oklch(0.995 0.006 320)",
                border: "1px solid oklch(0.9 0.02 322)",
                borderRadius: 16,
                color: "oklch(0.32 0.07 318)",
              }}
            />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="left"
              name={left.name}
              stroke={LEFT_COLOR}
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
            />
            {right.id === left.id ? null : (
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="right"
                name={right.name}
                stroke={RIGHT_COLOR}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-full" style={{ background: LEFT_COLOR }} />
          {left.name}
        </li>
        {right.id === left.id ? null : (
          <li className="flex items-center gap-2">
            <span className="inline-block size-2.5 rounded-full" style={{ background: RIGHT_COLOR }} />
            {right.name}
          </li>
        )}
      </ul>
    </div>
  );
}

function AxisSelect({
  label,
  value,
  metrics,
  onChange,
}: {
  label: string;
  value: string;
  metrics: DailyMetric[];
  onChange: (id: string) => void;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm">
      {label}
      <select className={selectClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {GROUPS.map((group) => {
          const items = metrics.filter((metric) => metric.group === group);
          if (items.length === 0) return null;
          return (
            <optgroup key={group} label={group}>
              {items.map((metric) => (
                <option key={metric.id} value={metric.id}>
                  {metric.name}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );
}

function AxisTooltip({
  active,
  payload,
  label,
  left,
  right,
}: {
  active?: boolean;
  payload?: Array<{ dataKey?: unknown; value?: unknown }>;
  label?: string | number;
  left: DailyMetric;
  right: DailyMetric;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((item) => item.value != null);
  if (rows.length === 0) return null;
  return (
    <div className="space-y-1 rounded-xl bg-card px-3 py-2 text-sm text-card-foreground ring-1 ring-foreground/10">
      <p className="font-medium">{label}</p>
      {rows.map((item) => {
        const metric = item.dataKey === "right" ? right : left;
        const color = item.dataKey === "right" ? RIGHT_COLOR : LEFT_COLOR;
        return (
          <p key={String(item.dataKey)} style={{ color }}>
            {formatMetric(metric, item.value)}
          </p>
        );
      })}
    </div>
  );
}

function formatMetric(metric: DailyMetric, value: unknown): string {
  const number = String(value);
  if (metric.unit === "min") {
    return metric.detail ? `${metric.name} : ${number} min, ${metric.detail}` : `${metric.name} : ${number} min`;
  }
  return `${metric.name} : ${number}`;
}
