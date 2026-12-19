import "server-only";

import { getPrisma } from "@/lib/prisma";
import {
  THOUGHT_LIMIT,
  cleanThoughtText,
  linkPlan,
  thoughtId,
  thoughtPoint,
  thoughtArrowTone,
  thoughtRoute,
  thoughtShape,
  thoughtSide,
  thoughtSize,
  thoughtTone,
  type ThoughtLink,
  type ThoughtNode,
  type ThoughtShape,
  type ThoughtTone,
} from "@/lib/thought-map";

export async function loadThoughtMap(userId: string): Promise<{ nodes: ThoughtNode[]; links: ThoughtLink[] }> {
  const prisma = getPrisma();
  const [nodes, links] = await Promise.all([
    prisma.thoughtNode.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.thoughtLink.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
  ]);
  return {
    nodes: nodes.map((node) => ({
      id: node.id,
      text: node.text,
      x: node.x,
      y: node.y,
      tone: thoughtTone(node.tone) ?? "lilac",
      shape: thoughtShape(node.shape) ?? "card",
      w: node.w == null ? null : thoughtSize(node.w),
      h: node.h == null ? null : thoughtSize(node.h),
    })),
    links: links.map((link) => ({
      id: link.id,
      fromId: link.fromId,
      toId: link.toId,
      fromSide: thoughtSide(link.fromSide) ?? "bottom",
      toSide: thoughtSide(link.toSide) ?? "top",
      both: link.both,
      route: thoughtRoute(link.route) ?? "elbow",
      tone: thoughtArrowTone(link.tone) ?? "plum",
    })),
  };
}

export async function createThoughtNode(
  userId: string,
  raw: { id: string; text: string; x: number; y: number; tone: string; shape: string; w?: number | null; h?: number | null },
): Promise<{ id: string } | { error: string }> {
  const id = thoughtId(raw.id);
  const text = cleanThoughtText(raw.text);
  const x = thoughtPoint(raw.x);
  const y = thoughtPoint(raw.y);
  const tone = thoughtTone(raw.tone);
  const shape = thoughtShape(raw.shape);
  const w = raw.w == null ? null : thoughtSize(raw.w);
  const h = raw.h == null ? null : thoughtSize(raw.h);
  if (!id) return { error: "La carte n'a pas reconnu cette pensée." };
  if ("error" in text) return text;
  if (x == null || y == null) return { error: "Cet endroit est hors de la carte." };
  if (!tone) return { error: "Cette teinte n'est pas disponible." };
  if (!shape) return { error: "Cette forme n'est pas disponible." };
  if ((raw.w != null || raw.h != null) && (w == null || h == null)) return { error: "Cette taille n'est pas disponible." };

  const prisma = getPrisma();
  const count = await prisma.thoughtNode.count({ where: { userId } });
  if (count >= THOUGHT_LIMIT) return { error: "La carte garde 80 pensées." };
  await prisma.thoughtNode.create({ data: { id, userId, text: text.text, x, y, tone, shape, w, h } });
  return { id };
}

export async function updateThoughtNode(
  userId: string,
  raw: { id: string; text?: string; x?: number; y?: number; tone?: string; shape?: string; w?: number; h?: number },
): Promise<{ ok: true } | { error: string }> {
  const id = thoughtId(raw.id);
  if (!id) return { error: "La carte n'a pas reconnu cette pensée." };
  const data: { text?: string; x?: number; y?: number; tone?: ThoughtTone; shape?: ThoughtShape; w?: number; h?: number } = {};
  if (raw.text !== undefined) {
    const text = cleanThoughtText(raw.text);
    if ("error" in text) return text;
    data.text = text.text;
  }
  if (raw.x !== undefined || raw.y !== undefined) {
    const x = thoughtPoint(raw.x ?? Number.NaN);
    const y = thoughtPoint(raw.y ?? Number.NaN);
    if (x == null || y == null) return { error: "Cet endroit est hors de la carte." };
    data.x = x;
    data.y = y;
  }
  if (raw.tone !== undefined) {
    const tone = thoughtTone(raw.tone);
    if (!tone) return { error: "Cette teinte n'est pas disponible." };
    data.tone = tone;
  }
  if (raw.shape !== undefined) {
    const shape = thoughtShape(raw.shape);
    if (!shape) return { error: "Cette forme n'est pas disponible." };
    data.shape = shape;
  }
  if (raw.w !== undefined || raw.h !== undefined) {
    const w = thoughtSize(raw.w ?? Number.NaN);
    const h = thoughtSize(raw.h ?? Number.NaN);
    if (w == null || h == null) return { error: "Cette taille n'est pas disponible." };
    data.w = w;
    data.h = h;
  }
  if (Object.keys(data).length === 0) return { ok: true };
  const updated = await getPrisma().thoughtNode.updateMany({ where: { id, userId }, data });
  if (updated.count === 0) return { error: "La carte ne trouve pas cette pensée." };
  return { ok: true };
}

export async function removeThoughtNode(userId: string, rawId: string): Promise<{ ok: true } | { error: string }> {
  const id = thoughtId(rawId);
  if (!id) return { error: "La carte n'a pas reconnu cette pensée." };
  await getPrisma().thoughtNode.deleteMany({ where: { id, userId } });
  return { ok: true };
}

export async function createThoughtLink(
  userId: string,
  raw: { id: string; fromId: string; toId: string; fromSide: string; toSide: string },
): Promise<{ id: string } | { error: string }> {
  const id = thoughtId(raw.id);
  const fromId = thoughtId(raw.fromId);
  const toId = thoughtId(raw.toId);
  const fromSide = thoughtSide(raw.fromSide);
  const toSide = thoughtSide(raw.toSide);
  if (!id || !fromId || !toId) return { error: "La carte n'a pas reconnu ce lien." };
  if (!fromSide || !toSide) return { error: "Ce côté n'est pas disponible." };

  const prisma = getPrisma();
  const [nodes, links] = await Promise.all([
    prisma.thoughtNode.findMany({ where: { userId }, select: { id: true } }),
    prisma.thoughtLink.findMany({ where: { userId }, select: { id: true, fromId: true, toId: true, both: true } }),
  ]);
  const plan = linkPlan(nodes, links, fromId, toId);
  if ("error" in plan) return plan;
  if (plan.action === "both") {
    await prisma.thoughtLink.updateMany({ where: { id: plan.id, userId }, data: { both: true } });
    return { id: plan.id };
  }
  await prisma.thoughtLink.create({ data: { id, userId, fromId, toId, fromSide, toSide, both: false } });
  return { id };
}

export async function updateThoughtLink(
  userId: string,
  raw: { id: string; both?: boolean; invert?: boolean; route?: string; tone?: string },
): Promise<{ ok: true } | { error: string }> {
  const id = thoughtId(raw.id);
  if (!id) return { error: "La carte n'a pas reconnu ce lien." };
  const prisma = getPrisma();
  const link = await prisma.thoughtLink.findFirst({ where: { id, userId } });
  if (!link) return { error: "La carte ne trouve pas ce lien." };
  if (raw.invert) {
    const clash = await prisma.thoughtLink.findFirst({
      where: { userId, fromId: link.toId, toId: link.fromId, NOT: { id } },
    });
    if (clash) return { error: "Ce lien est déjà posé." };
    await prisma.thoughtLink.update({
      where: { id },
      data: {
        fromId: link.toId,
        toId: link.fromId,
        fromSide: link.toSide,
        toSide: link.fromSide,
        ...(typeof raw.both === "boolean" ? { both: raw.both } : {}),
      },
    });
    return { ok: true };
  }
  if (typeof raw.both === "boolean" || raw.route !== undefined || raw.tone !== undefined) {
    const route = raw.route === undefined ? undefined : thoughtRoute(raw.route);
    const tone = raw.tone === undefined ? undefined : thoughtArrowTone(raw.tone);
    if (raw.route !== undefined && !route) return { error: "Ce tracé n'est pas disponible." };
    if (raw.tone !== undefined && !tone) return { error: "Cette teinte n'est pas disponible." };
    await prisma.thoughtLink.updateMany({
      where: { id, userId },
      data: {
        ...(typeof raw.both === "boolean" ? { both: raw.both } : {}),
        ...(route ? { route } : {}),
        ...(tone ? { tone } : {}),
      },
    });
  }
  return { ok: true };
}

export async function removeThoughtLink(userId: string, rawId: string): Promise<{ ok: true } | { error: string }> {
  const id = thoughtId(rawId);
  if (!id) return { error: "La carte n'a pas reconnu ce lien." };
  await getPrisma().thoughtLink.deleteMany({ where: { id, userId } });
  return { ok: true };
}
