export const THOUGHT_TONES = [
  { id: "lilac", label: "Lilas", fill: "oklch(0.97 0.02 318)", ink: "oklch(0.36 0.08 322)" },
  { id: "rose", label: "Rose", fill: "oklch(0.97 0.02 15)", ink: "oklch(0.4 0.08 18)" },
  { id: "red", label: "Rouge", fill: "oklch(0.96 0.035 27)", ink: "oklch(0.42 0.14 27)" },
  { id: "sage", label: "Sauge", fill: "oklch(0.97 0.02 160)", ink: "oklch(0.36 0.06 165)" },
  { id: "sand", label: "Sable", fill: "oklch(0.97 0.025 85)", ink: "oklch(0.4 0.06 70)" },
] as const;

export type ThoughtTone = (typeof THOUGHT_TONES)[number]["id"];

export const THOUGHT_SHAPES = [
  { id: "card", label: "Carte" },
  { id: "square", label: "Carré" },
  { id: "round", label: "Rond" },
  { id: "diamond", label: "Losange" },
] as const;

export type ThoughtShape = (typeof THOUGHT_SHAPES)[number]["id"];

export type ThoughtNode = {
  id: string;
  text: string;
  x: number;
  y: number;
  tone: ThoughtTone;
  shape: ThoughtShape;
  w: number | null;
  h: number | null;
};

export const THOUGHT_SIDES = ["top", "right", "bottom", "left"] as const;

export type ThoughtSide = (typeof THOUGHT_SIDES)[number];

export const THOUGHT_ROUTES = [
  { id: "elbow", label: "Coude" },
  { id: "straight", label: "Droite" },
  { id: "round", label: "Arrondie" },
] as const;

export type ThoughtRoute = (typeof THOUGHT_ROUTES)[number]["id"];

export const THOUGHT_ARROW_TONES = [
  { id: "plum", label: "Prune", stroke: "oklch(0.4 0.08 326)", selected: "oklch(0.42 0.11 328)" },
  { id: "lilac", label: "Lilas", stroke: "oklch(0.4 0.08 318)", selected: "oklch(0.44 0.1 318)" },
  { id: "rose", label: "Rose", stroke: "oklch(0.46 0.1 18)", selected: "oklch(0.5 0.12 18)" },
  { id: "red", label: "Rouge", stroke: "oklch(0.46 0.16 27)", selected: "oklch(0.5 0.18 27)" },
  { id: "sage", label: "Sauge", stroke: "oklch(0.4 0.07 165)", selected: "oklch(0.44 0.09 165)" },
  { id: "sand", label: "Sable", stroke: "oklch(0.44 0.07 70)", selected: "oklch(0.48 0.09 70)" },
] as const;

export type ThoughtArrowTone = (typeof THOUGHT_ARROW_TONES)[number]["id"];

export type ThoughtLink = {
  id: string;
  fromId: string;
  toId: string;
  fromSide: ThoughtSide;
  toSide: ThoughtSide;
  both: boolean;
  route: ThoughtRoute;
  tone: ThoughtArrowTone;
};

export type LinkPlan = { action: "create" } | { action: "both"; id: string } | { error: string };

export const THOUGHT_LIMIT = 80;
export const LINK_LIMIT = 160;
const TEXT_LIMIT = 240;
const POINT_LIMIT = 20_000;

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function thoughtId(value: string): string | null {
  return ID_PATTERN.test(value) ? value.toLowerCase() : null;
}

export function thoughtTone(value: string): ThoughtTone | null {
  return THOUGHT_TONES.some((tone) => tone.id === value) ? (value as ThoughtTone) : null;
}

export function toneById(value: string) {
  return THOUGHT_TONES.find((tone) => tone.id === value) ?? THOUGHT_TONES[0];
}

export function thoughtArrowTone(value: string): ThoughtArrowTone | null {
  return THOUGHT_ARROW_TONES.some((tone) => tone.id === value) ? (value as ThoughtArrowTone) : null;
}

export function arrowToneById(value: string) {
  return THOUGHT_ARROW_TONES.find((tone) => tone.id === value) ?? THOUGHT_ARROW_TONES[0];
}

export function thoughtShape(value: string): ThoughtShape | null {
  return THOUGHT_SHAPES.some((shape) => shape.id === value) ? (value as ThoughtShape) : null;
}

export function thoughtSide(value: string): ThoughtSide | null {
  return THOUGHT_SIDES.some((side) => side === value) ? (value as ThoughtSide) : null;
}

export function thoughtRoute(value: string): ThoughtRoute | null {
  return THOUGHT_ROUTES.some((route) => route.id === value) ? (value as ThoughtRoute) : null;
}

export function roundControls(
  start: { x: number; y: number },
  fromSide: ThoughtSide,
  end: { x: number; y: number },
  toSide: ThoughtSide,
) {
  const distance = Math.max(36, Math.hypot(end.x - start.x, end.y - start.y) * 0.42);
  return {
    c1: shift(start, fromSide, distance),
    c2: shift(end, toSide, distance),
  };
}

export function sidePoint(
  x: number,
  y: number,
  width: number,
  height: number,
  side: ThoughtSide,
): { x: number; y: number } {
  if (side === "top") return { x, y: y - height / 2 };
  if (side === "right") return { x: x + width / 2, y };
  if (side === "bottom") return { x, y: y + height / 2 };
  return { x: x - width / 2, y };
}

export function nearestSide(x: number, y: number, width: number, height: number, px: number, py: number): ThoughtSide {
  const dx = (px - x) / (width / 2 || 1);
  const dy = (py - y) / (height / 2 || 1);
  if (Math.abs(dx) > Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "bottom" : "top";
}

type RoutePoint = { x: number; y: number };

function axis(side: ThoughtSide) {
  if (side === "left") return { x: -1, y: 0 };
  if (side === "right") return { x: 1, y: 0 };
  if (side === "top") return { x: 0, y: -1 };
  return { x: 0, y: 1 };
}

function shift(point: RoutePoint, side: ThoughtSide, distance: number): RoutePoint {
  const vector = axis(side);
  return { x: point.x + vector.x * distance, y: point.y + vector.y * distance };
}

function trimRoute(points: RoutePoint[]) {
  const result: RoutePoint[] = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (last && Math.hypot(last.x - point.x, last.y - point.y) < 0.6) continue;
    const previous = result[result.length - 2];
    if (last && previous) {
      const sameX = Math.abs(previous.x - last.x) < 0.6 && Math.abs(last.x - point.x) < 0.6;
      const sameY = Math.abs(previous.y - last.y) < 0.6 && Math.abs(last.y - point.y) < 0.6;
      if (sameX || sameY) {
        const dot = (last.x - previous.x) * (point.x - last.x) + (last.y - previous.y) * (point.y - last.y);
        if (dot >= 0) result.pop();
      }
    }
    result.push(point);
  }
  return result;
}

export function elbowRoute(
  start: RoutePoint,
  fromSide: ThoughtSide,
  end: RoutePoint,
  toSide: ThoughtSide,
): RoutePoint[] {
  const from = axis(fromSide);
  const to = axis(toSide);
  const ahead = (end.x - start.x) * from.x + (end.y - start.y) * from.y;
  const opposite = from.x === -to.x && from.y === -to.y;
  if (opposite && ahead > 4) {
    if (from.y !== 0) {
      const mid = (start.y + end.y) / 2;
      return trimRoute([start, { x: start.x, y: mid }, { x: end.x, y: mid }, end]);
    }
    const mid = (start.x + end.x) / 2;
    return trimRoute([start, { x: mid, y: start.y }, { x: mid, y: end.y }, end]);
  }

  const stub = 36;
  const vertical = from.y !== 0;
  const entryVertical = to.y !== 0;
  if (vertical && entryVertical) {
    const channel = from.y > 0 ? Math.max(start.y, end.y) + stub : Math.min(start.y, end.y) - stub;
    const entry = end.y + to.y * stub;
    const crosses = (channel - end.y) * (entry - end.y) < 0;
    if (!crosses) return trimRoute([start, { x: start.x, y: channel }, { x: end.x, y: channel }, { x: end.x, y: entry }, end]);
    const lane = end.x + (start.x <= end.x ? stub : -stub);
    return trimRoute([
      start,
      { x: start.x, y: channel },
      { x: lane, y: channel },
      { x: lane, y: entry },
      { x: end.x, y: entry },
      end,
    ]);
  }
  if (!vertical && !entryVertical) {
    const channel = from.x > 0 ? Math.max(start.x, end.x) + stub : Math.min(start.x, end.x) - stub;
    const entry = end.x + to.x * stub;
    const crosses = (channel - end.x) * (entry - end.x) < 0;
    if (!crosses) return trimRoute([start, { x: channel, y: start.y }, { x: channel, y: end.y }, { x: entry, y: end.y }, end]);
    const lane = end.y + (start.y <= end.y ? stub : -stub);
    return trimRoute([
      start,
      { x: channel, y: start.y },
      { x: channel, y: lane },
      { x: entry, y: lane },
      { x: entry, y: end.y },
      end,
    ]);
  }
  const entry = shift(end, toSide, stub);
  if (vertical) {
    const leaves = (entry.y - start.y) * from.y > 4;
    const into = (end.x - start.x) * -to.x > 4;
    if (leaves && into) return trimRoute([start, { x: start.x, y: end.y }, end]);
    const out = shift(start, fromSide, stub);
    return trimRoute([start, out, { x: entry.x, y: out.y }, entry, end]);
  }
  const leaves = (entry.x - start.x) * from.x > 4;
  const into = (end.y - start.y) * -to.y > 4;
  if (leaves && into) return trimRoute([start, { x: end.x, y: start.y }, end]);
  const out = shift(start, fromSide, stub);
  return trimRoute([start, out, { x: out.x, y: entry.y }, entry, end]);
}

export function facingSides(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): { fromSide: ThoughtSide; toSide: ThoughtSide } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? { fromSide: "right", toSide: "left" } : { fromSide: "left", toSide: "right" };
  }
  return dy >= 0 ? { fromSide: "bottom", toSide: "top" } : { fromSide: "top", toSide: "bottom" };
}

export function cleanThoughtText(value: string): { text: string } | { error: string } {
  const text = value.trim();
  if (!text) return { error: "Écrivez la pensée." };
  if (text.length > TEXT_LIMIT) return { error: "240 caractères au plus." };
  return { text };
}

export function thoughtPoint(value: number): number | null {
  if (!Number.isFinite(value) || value < -POINT_LIMIT || value > POINT_LIMIT) return null;
  return Math.round(value * 10) / 10;
}

export const THOUGHT_MIN_W = 72;
export const THOUGHT_MIN_H = 56;
export const THOUGHT_MAX_SIZE = 640;

export function thoughtSize(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value * 10) / 10;
  if (rounded < 48 || rounded > THOUGHT_MAX_SIZE) return null;
  return rounded;
}

export function defaultThoughtSize(shape: ThoughtShape): { w: number; h: number } {
  if (shape === "card") return { w: 176, h: 80 };
  return { w: 160, h: 160 };
}

export const THOUGHT_RESIZE = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;

export type ThoughtResize = (typeof THOUGHT_RESIZE)[number];

export function thoughtResize(value: string): ThoughtResize | null {
  return THOUGHT_RESIZE.some((corner) => corner === value) ? (value as ThoughtResize) : null;
}

export function resizeThoughtBox(
  box: { left: number; top: number; right: number; bottom: number },
  corner: ThoughtResize,
  x: number,
  y: number,
) {
  let left = corner.includes("w") ? x : box.left;
  let right = corner.includes("e") ? x : box.right;
  let top = corner.includes("n") ? y : box.top;
  let bottom = corner.includes("s") ? y : box.bottom;
  if (left > right) [left, right] = [right, left];
  if (top > bottom) [top, bottom] = [bottom, top];
  if (right - left < THOUGHT_MIN_W) {
    if (corner.includes("w")) left = right - THOUGHT_MIN_W;
    else right = left + THOUGHT_MIN_W;
  }
  if (bottom - top < THOUGHT_MIN_H) {
    if (corner.includes("n")) top = bottom - THOUGHT_MIN_H;
    else bottom = top + THOUGHT_MIN_H;
  }
  const w = Math.min(THOUGHT_MAX_SIZE, right - left);
  const h = Math.min(THOUGHT_MAX_SIZE, bottom - top);
  if (corner.includes("w")) left = right - w;
  else right = left + w;
  if (corner.includes("n")) top = bottom - h;
  else bottom = top + h;
  return {
    x: Math.round(((left + right) / 2) * 10) / 10,
    y: Math.round(((top + bottom) / 2) * 10) / 10,
    w: Math.round(w * 10) / 10,
    h: Math.round(h * 10) / 10,
  };
}

export function thoughtDragBox(sx: number, sy: number, x: number, y: number) {
  const w = Math.min(THOUGHT_MAX_SIZE, Math.max(THOUGHT_MIN_W, Math.abs(x - sx)));
  const h = Math.min(THOUGHT_MAX_SIZE, Math.max(THOUGHT_MIN_H, Math.abs(y - sy)));
  const left = x >= sx ? sx : sx - w;
  const top = y >= sy ? sy : sy - h;
  return {
    x: Math.round((left + w / 2) * 10) / 10,
    y: Math.round((top + h / 2) * 10) / 10,
    w: Math.round(w * 10) / 10,
    h: Math.round(h * 10) / 10,
  };
}

export function linkPlan(
  nodes: { id: string }[],
  links: { id: string; fromId: string; toId: string; both: boolean }[],
  fromId: string,
  toId: string,
): LinkPlan {
  if (fromId === toId) return { error: "Une pensée ne se relie pas à elle-même." };
  if (!nodes.some((node) => node.id === fromId) || !nodes.some((node) => node.id === toId)) {
    return { error: "La carte ne trouve pas cette pensée." };
  }
  if (links.some((link) => link.fromId === fromId && link.toId === toId)) {
    return { error: "Ce lien est déjà posé." };
  }
  const reverse = links.find((link) => link.fromId === toId && link.toId === fromId);
  if (reverse?.both) return { error: "Ce lien est déjà posé." };
  if (reverse) return { action: "both", id: reverse.id };
  if (links.length >= LINK_LIMIT) return { error: "La carte garde 160 liens." };
  return { action: "create" };
}
