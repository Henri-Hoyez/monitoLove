"use server";

import { getCurrentUser } from "@/lib/auth";
import {
  createThoughtLink,
  createThoughtNode,
  removeThoughtLink,
  removeThoughtNode,
  updateThoughtLink,
  updateThoughtNode,
} from "@/lib/thought-data";

export async function createThought(raw: {
  id: string;
  text: string;
  x: number;
  y: number;
  tone: string;
  shape: string;
  w?: number | null;
  h?: number | null;
}) {
  const user = await getCurrentUser();
  return createThoughtNode(user.id, raw);
}

export async function updateThought(raw: {
  id: string;
  text?: string;
  x?: number;
  y?: number;
  tone?: string;
  shape?: string;
  w?: number;
  h?: number;
}) {
  const user = await getCurrentUser();
  return updateThoughtNode(user.id, raw);
}

export async function removeThought(id: string) {
  const user = await getCurrentUser();
  return removeThoughtNode(user.id, id);
}

export async function linkThoughts(raw: {
  id: string;
  fromId: string;
  toId: string;
  fromSide: string;
  toSide: string;
}) {
  const user = await getCurrentUser();
  return createThoughtLink(user.id, raw);
}

export async function updateThoughtArrow(raw: { id: string; both?: boolean; invert?: boolean; route?: string; tone?: string }) {
  const user = await getCurrentUser();
  return updateThoughtLink(user.id, raw);
}

export async function unlinkThoughts(id: string) {
  const user = await getCurrentUser();
  return removeThoughtLink(user.id, id);
}
