"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { createThought, linkThoughts, removeThought, unlinkThoughts, updateThought, updateThoughtArrow } from "@/lib/thought-actions";
import {
  THOUGHT_ARROW_TONES,
  THOUGHT_ROUTES,
  THOUGHT_SHAPES,
  THOUGHT_TONES,
  cleanThoughtText,
  elbowRoute,
  facingSides,
  linkPlan,
  nearestSide,
  roundControls,
  sidePoint,
  arrowToneById,
  type ThoughtArrowTone,
  type ThoughtRoute,
  resizeThoughtBox,
  thoughtDragBox,
  thoughtResize,
  type ThoughtResize,
  toneById,
  type ThoughtLink,
  type ThoughtNode,
  type ThoughtShape,
  type ThoughtSide,
} from "@/lib/thought-map";

type Selection = { kind: "node" | "link"; id: string };

type Drag =
  | { kind: "pan"; pointerId: number; sx: number; sy: number; ox: number; oy: number }
  | {
      kind: "node";
      pointerId: number;
      id: string;
      sx: number;
      sy: number;
      ox: number;
      oy: number;
      x: number;
      y: number;
      moved: boolean;
      wasSelected: boolean;
    }
  | { kind: "link"; pointerId: number; fromId: string; fromSide: ThoughtSide }
  | {
      kind: "resize";
      pointerId: number;
      id: string;
      corner: ThoughtResize;
      left: number;
      top: number;
      right: number;
      bottom: number;
      x: number;
      y: number;
      w: number;
      h: number;
      moved: boolean;
    }
  | {
      kind: "draw";
      pointerId: number;
      id: string;
      sx: number;
      sy: number;
      moved: boolean;
      shape: ThoughtShape;
      x: number;
      y: number;
      w: number;
      h: number;
    };

type Tool = ThoughtShape | "arrow";

const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: "card", label: "Carte", key: "R" },
  { id: "square", label: "Carré", key: "C" },
  { id: "diamond", label: "Losange", key: "D" },
  { id: "round", label: "Rond", key: "O" },
  { id: "arrow", label: "Flèche", key: "A" },
];

const MIN_ZOOM = 0.45;
const MAX_ZOOM = 1.8;
const RESIZE_HANDLES: { corner: ThoughtResize; label: string; className: string }[] = [
  { corner: "nw", label: "Redimensionner depuis le coin haut gauche", className: "top-0 left-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize" },
  { corner: "n", label: "Redimensionner depuis le haut", className: "top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize" },
  { corner: "ne", label: "Redimensionner depuis le coin haut droit", className: "top-0 right-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize" },
  { corner: "e", label: "Redimensionner depuis la droite", className: "top-1/2 right-0 translate-x-1/2 -translate-y-1/2 cursor-ew-resize" },
  { corner: "se", label: "Redimensionner depuis le coin bas droit", className: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize" },
  { corner: "s", label: "Redimensionner depuis le bas", className: "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize" },
  { corner: "sw", label: "Redimensionner depuis le coin bas gauche", className: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize" },
  { corner: "w", label: "Redimensionner depuis la gauche", className: "top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize" },
];

export function ThoughtCanvas({
  initialNodes,
  initialLinks,
}: {
  initialNodes: ThoughtNode[];
  initialLinks: ThoughtLink[];
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{
    distance: number;
    zoom: number;
    panX: number;
    panY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const pending = useRef(new Map<string, Promise<unknown>>());
  const savedText = useRef(new Map(initialNodes.map((node) => [node.id, node.text])));
  const boxes = useRef(new Map<string, { w: number; h: number }>());
  const view = useRef({ panX: 0, panY: 0, zoom: 1 });
  const [nodes, setNodes] = useState(initialNodes);
  const [links, setLinks] = useState(initialLinks);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null);
  const [panel, setPanel] = useState<"shape" | "color" | null>(null);
  const [draft, setDraft] = useState<{ fromId: string; fromSide: ThoughtSide; x: number; y: number } | null>(null);
  const [measured, setMeasured] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const nodesRef = useRef(nodes);
  const linksRef = useRef(links);
  const selectionRef = useRef(selection);
  const linkingRef = useRef(linking);
  const toolRef = useRef(tool);
  nodesRef.current = nodes;
  linksRef.current = links;
  selectionRef.current = selection;
  linkingRef.current = linking || tool === "arrow";
  toolRef.current = tool;
  view.current = { panX: pan.x, panY: pan.y, zoom };

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const place = () => {
      if (placed.current) return;
      const rect = node.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      placed.current = true;
      if (initialNodes.length === 0) {
        setPan({ x: rect.width / 2, y: rect.height / 2 });
        return;
      }
      const cx = initialNodes.reduce((sum, item) => sum + item.x, 0) / initialNodes.length;
      const cy = initialNodes.reduce((sum, item) => sum + item.y, 0) / initialNodes.length;
      setPan({ x: rect.width / 2 - cx, y: rect.height / 2 - cy });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(node);
    return () => observer.disconnect();
  }, [initialNodes]);

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { panX, panY, zoom: current } = view.current;
      const rect = node.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        const next = clamp(current * (event.deltaY > 0 ? 0.92 : 1.08), MIN_ZOOM, MAX_ZOOM);
        const worldX = (event.clientX - rect.left - panX) / current;
        const worldY = (event.clientY - rect.top - panY) / current;
        setZoom(next);
        setPan({ x: event.clientX - rect.left - worldX * next, y: event.clientY - rect.top - worldY * next });
        return;
      }
      setPan({ x: panX - event.deltaX, y: panY - event.deltaY });
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (!editing) return;
    const field = document.getElementById(`thought-${editing}`);
    if (field instanceof HTMLTextAreaElement) {
      field.focus();
      field.select();
    }
  }, [editing]);

  useLayoutEffect(() => {
    const root = viewport.current;
    if (!root) return;
    let changed = false;
    const seen = new Set<string>();
    root.querySelectorAll<HTMLElement>("[data-thought]").forEach((element) => {
      const id = element.dataset.thought;
      if (!id) return;
      seen.add(id);
      const next = { w: element.offsetWidth, h: element.offsetHeight };
      if (next.w < 1 || next.h < 1) return;
      const previous = boxes.current.get(id);
      if (!previous || previous.w !== next.w || previous.h !== next.h) {
        boxes.current.set(id, next);
        changed = true;
      }
    });
    for (const id of boxes.current.keys()) {
      if (!seen.has(id)) {
        boxes.current.delete(id);
        changed = true;
      }
    }
    if (changed) setMeasured((value) => value + 1);
  }, [nodes, editing, selection]);

  function toWorld(clientX: number, clientY: number) {
    const rect = viewport.current?.getBoundingClientRect();
    const { panX, panY, zoom: current } = view.current;
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - panX) / current,
      y: (clientY - rect.top - panY) / current,
    };
  }

  function pinchPoints() {
    const points = [...pointers.current.values()];
    if (points.length < 2) return null;
    const [first, second] = points;
    return {
      distance: Math.hypot(second.x - first.x, second.y - first.y),
      midX: (first.x + second.x) / 2,
      midY: (first.y + second.y) / 2,
    };
  }

  function cancelGesture() {
    const current = drag.current;
    drag.current = null;
    setDraft(null);
    if (!current) return;
    if (current.kind === "draw" && current.moved) {
      setNodes((items) => items.filter((node) => node.id !== current.id));
      setSelection(null);
      return;
    }
    if (current.kind === "node" && current.moved) {
      setNodes((items) =>
        items.map((node) => (node.id === current.id ? { ...node, x: current.ox, y: current.oy } : node)),
      );
    }
  }

  function beginPinch() {
    const points = pinchPoints();
    if (!points || points.distance < 8) return;
    cancelGesture();
    const { panX, panY, zoom: current } = view.current;
    pinch.current = { ...points, zoom: current, panX, panY };
  }

  function applyPinch() {
    const start = pinch.current;
    const points = pinchPoints();
    const node = viewport.current;
    if (!start || !points || !node || start.distance < 8) return;
    const rect = node.getBoundingClientRect();
    const next = clamp(start.zoom * (points.distance / start.distance), MIN_ZOOM, MAX_ZOOM);
    const worldX = (start.midX - rect.left - start.panX) / start.zoom;
    const worldY = (start.midY - rect.top - start.panY) / start.zoom;
    setZoom(next);
    setPan({
      x: points.midX - rect.left - worldX * next,
      y: points.midY - rect.top - worldY * next,
    });
  }

  function remember(id: string, job: Promise<unknown>) {
    const tracked = job.finally(() => pending.current.delete(id));
    pending.current.set(id, tracked);
    return tracked;
  }

  async function whenSaved(id: string) {
    await pending.current.get(id);
  }

  function addAt(x: number, y: number, shape: ThoughtShape = "card", size?: { w: number; h: number }) {
    const id = crypto.randomUUID();
    const node: ThoughtNode = {
      id,
      text: "Une pensée",
      x,
      y,
      tone: "lilac",
      shape,
      w: size?.w ?? null,
      h: size?.h ?? null,
    };
    savedText.current.set(id, node.text);
    setNodes((current) => [...current, node]);
    setSelection({ kind: "node", id });
    setEditing(id);
    setLinking(false);
    setTool(null);
    setError(null);
    remember(
      id,
      createThought(node).then((result) => {
        if ("error" in result) {
          setNodes((current) => current.filter((item) => item.id !== id));
          setLinks((current) => current.filter((link) => link.fromId !== id && link.toId !== id));
          setError(result.error ?? "La carte n'a pas pu être enregistrée.");
          if (selectionRef.current?.id === id) setSelection(null);
        }
      }),
    );
    return id;
  }

  function beginDraw(shape: ThoughtShape, world: { x: number; y: number }, pointerId: number) {
    setSelection(null);
    setEditing(null);
    setLinking(false);
    setError(null);
    drag.current = {
      kind: "draw",
      pointerId,
      id: crypto.randomUUID(),
      sx: world.x,
      sy: world.y,
      moved: false,
      shape,
      x: world.x,
      y: world.y,
      w: 0,
      h: 0,
    };
  }

  function finishDraw(drawn: Extract<Drag, { kind: "draw" }>) {
    if (!drawn.moved) return;
    const placed: ThoughtNode = {
      id: drawn.id,
      text: "Une pensée",
      x: drawn.x,
      y: drawn.y,
      tone: "lilac",
      shape: drawn.shape,
      w: drawn.w,
      h: drawn.h,
    };
    savedText.current.set(placed.id, placed.text);
    setNodes((current) =>
      current.some((item) => item.id === drawn.id)
        ? current.map((item) => (item.id === drawn.id ? placed : item))
        : [...current, placed],
    );
    setTool(null);
    setEditing(drawn.id);
    remember(
      drawn.id,
      createThought(placed).then((result) => {
        if ("error" in result) {
          setNodes((current) => current.filter((item) => item.id !== drawn.id));
          setLinks((current) => current.filter((link) => link.fromId !== drawn.id && link.toId !== drawn.id));
          setError(result.error ?? "La carte n'a pas pu être enregistrée.");
          if (selectionRef.current?.id === drawn.id) setSelection(null);
        }
      }),
    );
  }

  async function connect(fromId: string, toId: string, fromSide: ThoughtSide, toSide: ThoughtSide) {
    await whenSaved(fromId);
    await whenSaved(toId);
    const plan = linkPlan(nodesRef.current, linksRef.current, fromId, toId);
    if ("error" in plan) {
      setError(plan.error);
      return;
    }
    if (plan.action === "both") {
      setLinks((current) => current.map((link) => (link.id === plan.id ? { ...link, both: true } : link)));
      setSelection({ kind: "link", id: plan.id });
      setError(null);
      const result = await updateThoughtArrow({ id: plan.id, both: true });
      if ("error" in result) {
        setLinks((current) => current.map((link) => (link.id === plan.id ? { ...link, both: false } : link)));
        setError(result.error ?? "La carte n'a pas pu être enregistrée.");
      }
      return;
    }
    const id = crypto.randomUUID();
    const link: ThoughtLink = { id, fromId, toId, fromSide, toSide, both: false, route: "elbow", tone: "plum" };
    setLinks((current) => [...current, link]);
    setSelection({ kind: "link", id });
    setError(null);
    const result = await linkThoughts(link);
    if ("error" in result) {
      setLinks((current) => current.filter((item) => item.id !== id));
      setError(result.error ?? "La carte n'a pas pu être enregistrée.");
      setSelection(null);
      return;
    }
    if (result.id !== id) {
      setLinks((current) =>
        current
          .filter((item) => item.id !== id)
          .map((item) => (item.id === result.id ? { ...item, both: true } : item)),
      );
      setSelection({ kind: "link", id: result.id });
    }
  }

  async function setArrow(both: boolean) {
    const current = selectionRef.current;
    if (current?.kind !== "link") return;
    const previous = linksRef.current.find((link) => link.id === current.id);
    if (!previous || previous.both === both) return;
    setLinks((items) => items.map((link) => (link.id === previous.id ? { ...link, both } : link)));
    setError(null);
    const result = await updateThoughtArrow({ id: previous.id, both });
    if ("error" in result) {
      setLinks((items) => items.map((link) => (link.id === previous.id ? previous : link)));
      setError(result.error ?? "La carte n'a pas pu être enregistrée.");
    }
  }

  async function setRoute(route: ThoughtRoute) {
    const current = selectionRef.current;
    if (current?.kind !== "link") return;
    const previous = linksRef.current.find((link) => link.id === current.id);
    if (!previous || previous.route === route) return;
    setLinks((items) => items.map((link) => (link.id === previous.id ? { ...link, route } : link)));
    setError(null);
    const result = await updateThoughtArrow({ id: previous.id, route });
    if ("error" in result) {
      setLinks((items) => items.map((link) => (link.id === previous.id ? previous : link)));
      setError(result.error ?? "La carte n'a pas pu être enregistrée.");
    }
  }

  async function setLinkTone(tone: ThoughtArrowTone) {
    const current = selectionRef.current;
    if (current?.kind !== "link") return;
    const previous = linksRef.current.find((link) => link.id === current.id);
    if (!previous || previous.tone === tone) return;
    setLinks((items) => items.map((link) => (link.id === previous.id ? { ...link, tone } : link)));
    setError(null);
    const result = await updateThoughtArrow({ id: previous.id, tone });
    if ("error" in result) {
      setLinks((items) => items.map((link) => (link.id === previous.id ? previous : link)));
      setError(result.error ?? "La carte n'a pas pu être enregistrée.");
    }
  }

  async function invertArrow() {
    const current = selectionRef.current;
    if (current?.kind !== "link") return;
    const previous = linksRef.current.find((link) => link.id === current.id);
    if (!previous || previous.both) return;
    const flipped: ThoughtLink = {
      ...previous,
      fromId: previous.toId,
      toId: previous.fromId,
      fromSide: previous.toSide,
      toSide: previous.fromSide,
    };
    setLinks((items) => items.map((link) => (link.id === previous.id ? flipped : link)));
    setError(null);
    const result = await updateThoughtArrow({ id: previous.id, invert: true });
    if ("error" in result) {
      setLinks((items) => items.map((link) => (link.id === previous.id ? previous : link)));
      setError(result.error ?? "La carte n'a pas pu être enregistrée.");
    }
  }

  async function commitText(id: string, value: string) {
    const cleaned = cleanThoughtText(value);
    const previous = savedText.current.get(id) ?? "Une pensée";
    if ("error" in cleaned) {
      setNodes((current) => current.map((node) => (node.id === id ? { ...node, text: previous } : node)));
      setError(cleaned.error);
      return;
    }
    if (cleaned.text === previous) return;
    savedText.current.set(id, cleaned.text);
    setNodes((current) => current.map((node) => (node.id === id ? { ...node, text: cleaned.text } : node)));
    setError(null);
    await whenSaved(id);
    const result = await updateThought({ id, text: cleaned.text });
    if ("error" in result) {
      savedText.current.set(id, previous);
      setNodes((current) => current.map((node) => (node.id === id ? { ...node, text: previous } : node)));
      setError(result.error ?? "La carte n'a pas pu être enregistrée.");
    }
  }

  async function dropSelection() {
    if (!selection) return;
    if (selection.kind === "node") {
      const id = selection.id;
      setNodes((current) => current.filter((node) => node.id !== id));
      setLinks((current) => current.filter((link) => link.fromId !== id && link.toId !== id));
      setSelection(null);
      setEditing(null);
      await whenSaved(id);
      const result = await removeThought(id);
      if ("error" in result) setError(result.error ?? "La carte n'a pas pu être enregistrée.");
      return;
    }
    const id = selection.id;
    setLinks((current) => current.filter((link) => link.id !== id));
    setSelection(null);
    const result = await unlinkThoughts(id);
    if ("error" in result) setError(result.error ?? "La carte n'a pas pu être enregistrée.");
  }

  function pointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2) {
      beginPinch();
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("textarea")) return;
    const resize = target.closest<HTMLElement>("[data-resize]");
    const thought = target.closest<HTMLElement>("[data-thought]");
    const link = target.closest<HTMLElement>("[data-link]");
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Certains pointeurs refusent la capture. Le geste continue quand même.
    }

    if (resize) {
      const id = resize.dataset.resize ?? "";
      const corner = thoughtResize(resize.dataset.corner ?? "");
      const node = nodesRef.current.find((item) => item.id === id);
      if (!node || !corner) return;
      const box = nodeBox(node);
      drag.current = {
        kind: "resize",
        pointerId: event.pointerId,
        id,
        corner,
        left: node.x - box.w / 2,
        top: node.y - box.h / 2,
        right: node.x + box.w / 2,
        bottom: node.y + box.h / 2,
        x: node.x,
        y: node.y,
        w: box.w,
        h: box.h,
        moved: false,
      };
      setSelection({ kind: "node", id });
      setEditing(null);
      setTool(null);
      return;
    }

    if (thought && toolRef.current === "arrow") {
      const id = thought.dataset.thought ?? "";
      const node = nodesRef.current.find((item) => item.id === id);
      if (!node) return;
      const world = toWorld(event.clientX, event.clientY);
      const box = nodeBox(node);
      const fromSide = nearestSide(node.x, node.y, box.w, box.h, world.x, world.y);
      drag.current = { kind: "link", pointerId: event.pointerId, fromId: id, fromSide };
      setDraft({ fromId: id, fromSide, x: world.x, y: world.y });
      setSelection({ kind: "node", id });
      setEditing(null);
      return;
    }

    if (thought && linkingRef.current) {
      const id = thought.dataset.thought ?? "";
      const from = selectionRef.current?.kind === "node" ? selectionRef.current.id : null;
      setLinking(false);
      if (from && from !== id) {
        const source = nodesRef.current.find((node) => node.id === from);
        const target = nodesRef.current.find((node) => node.id === id);
        const sides =
          source && target ? facingSides(source.x, source.y, target.x, target.y) : { fromSide: "right" as const, toSide: "left" as const };
        void connect(from, id, sides.fromSide, sides.toSide);
      }
      return;
    }

    if (thought) {
      const id = thought.dataset.thought ?? "";
      const node = nodesRef.current.find((item) => item.id === id);
      if (!node) return;
      const wasSelected = selectionRef.current?.kind === "node" && selectionRef.current.id === id;
      setSelection({ kind: "node", id });
      setEditing(null);
      drag.current = {
        kind: "node",
        pointerId: event.pointerId,
        id,
        sx: event.clientX,
        sy: event.clientY,
        ox: node.x,
        oy: node.y,
        x: node.x,
        y: node.y,
        moved: false,
        wasSelected,
      };
      return;
    }

    if (link) {
      setSelection({ kind: "link", id: link.dataset.link ?? "" });
      setEditing(null);
      setLinking(false);
      return;
    }

    setSelection(null);
    setEditing(null);
    setLinking(false);
    const active = toolRef.current;
    if (active && active !== "arrow") {
      beginDraw(active, toWorld(event.clientX, event.clientY), event.pointerId);
      return;
    }
    drag.current = {
      kind: "pan",
      pointerId: event.pointerId,
      sx: event.clientX,
      sy: event.clientY,
      ox: view.current.panX,
      oy: view.current.panY,
    };
  }

  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (pinch.current) {
      applyPinch();
      return;
    }
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.kind === "pan") {
      setPan({ x: current.ox + event.clientX - current.sx, y: current.oy + event.clientY - current.sy });
      return;
    }
    if (current.kind === "resize") {
      const world = toWorld(event.clientX, event.clientY);
      const next = resizeThoughtBox(current, current.corner, world.x, world.y);
      if (Math.hypot(next.w - current.w, next.h - current.h) > 1 || Math.hypot(next.x - current.x, next.y - current.y) > 1) {
        current.moved = true;
      }
      current.x = next.x;
      current.y = next.y;
      current.w = next.w;
      current.h = next.h;
      setNodes((items) => items.map((node) => (node.id === current.id ? { ...node, x: next.x, y: next.y, w: next.w, h: next.h } : node)));
      return;
    }
    if (current.kind === "draw") {
      const world = toWorld(event.clientX, event.clientY);
      if (Math.hypot(world.x - current.sx, world.y - current.sy) > 6) current.moved = true;
      if (!current.moved) return;
      const box = thoughtDragBox(current.sx, current.sy, world.x, world.y);
      current.x = box.x;
      current.y = box.y;
      current.w = box.w;
      current.h = box.h;
      setNodes((items) => {
        if (items.some((node) => node.id === current.id)) {
          return items.map((node) => (node.id === current.id ? { ...node, x: box.x, y: box.y, w: box.w, h: box.h } : node));
        }
        return [
          ...items,
          { id: current.id, text: "Une pensée", x: box.x, y: box.y, tone: "lilac", shape: current.shape, w: box.w, h: box.h },
        ];
      });
      setSelection({ kind: "node", id: current.id });
      return;
    }
    if (current.kind === "link") {
      const world = toWorld(event.clientX, event.clientY);
      setDraft({ fromId: current.fromId, fromSide: current.fromSide, x: world.x, y: world.y });
      return;
    }
    const { zoom: currentZoom } = view.current;
    const x = current.ox + (event.clientX - current.sx) / currentZoom;
    const y = current.oy + (event.clientY - current.sy) / currentZoom;
    if (Math.hypot(event.clientX - current.sx, event.clientY - current.sy) > 4) current.moved = true;
    current.x = x;
    current.y = y;
    setNodes((items) => items.map((node) => (node.id === current.id ? { ...node, x, y } : node)));
  }

  function pointerUp(event: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pinch.current) {
      if (pointers.current.size < 2) pinch.current = null;
      return;
    }
    const current = drag.current;
    drag.current = null;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.kind === "link") {
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      const thought = hit?.closest<HTMLElement>("[data-thought]");
      const toId = thought?.dataset.thought ?? "";
      setDraft(null);
      if (!toId || toId === current.fromId) return;
      const target = nodesRef.current.find((node) => node.id === toId);
      if (!target) return;
      const world = toWorld(event.clientX, event.clientY);
      const box = nodeBox(target);
      const toSide = nearestSide(target.x, target.y, box.w, box.h, world.x, world.y);
      void connect(current.fromId, toId, current.fromSide, toSide);
      if (toolRef.current === "arrow") setTool(null);
      return;
    }
    if (current.kind === "draw") {
      finishDraw(current);
      return;
    }
    if (current.kind === "resize") {
      if (!current.moved) return;
      void whenSaved(current.id).then(async () => {
        const result = await updateThought({ id: current.id, x: current.x, y: current.y, w: current.w, h: current.h });
        if ("error" in result) setError(result.error ?? "La carte n'a pas pu être enregistrée.");
      });
      return;
    }
    if (current.kind !== "node") return;
    if (!current.moved) {
      if (current.wasSelected) setEditing(current.id);
      return;
    }
    void whenSaved(current.id).then(async () => {
      const result = await updateThought({ id: current.id, x: current.x, y: current.y });
      if ("error" in result) setError(result.error ?? "La carte n'a pas pu être enregistrée.");
    });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("textarea, input")) return;
      if (event.key === "Escape") {
        if (panel) {
          setPanel(null);
          return;
        }
        const drawing = drag.current?.kind === "draw" ? drag.current : null;
        if (drawing) {
          drag.current = null;
          if (drawing.moved) {
            setNodes((current) => current.filter((node) => node.id !== drawing.id));
            setSelection(null);
          }
        }
        setLinking(false);
        setTool(null);
        setDraft(null);
        setEditing(null);
        return;
      }
      const shortcut = TOOLS.find((item) => item.key.toLowerCase() === event.key.toLowerCase());
      if (shortcut && !event.metaKey && !event.ctrlKey && !event.altKey) {
        setTool((current) => (current === shortcut.id ? null : shortcut.id));
        setLinking(false);
        setError(null);
      }
      if ((event.key === "Backspace" || event.key === "Delete") && selectionRef.current) {
        event.preventDefault();
        void dropSelection();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function nodeBox(node: ThoughtNode) {
    void measured;
    if (node.w && node.h) return { w: node.w, h: node.h };
    return boxes.current.get(node.id) ?? (node.shape === "card" ? { w: 176, h: 72 } : { w: 176, h: 176 });
  }

  const selectedNode = selection?.kind === "node" ? nodes.find((node) => node.id === selection.id) : null;
  const selectedLink = selection?.kind === "link" ? (links.find((link) => link.id === selection.id) ?? null) : null;
  const openPanel = selection ? panel : null;
  const dot = 28 * zoom;

  return (
    <div className="app-lock relative min-h-0 flex-1">
      <div
        ref={viewport}
        className={`absolute inset-0 touch-none overflow-hidden ${tool ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
        aria-label="Système de pensée"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
        onDoubleClick={(event) => {
          if (toolRef.current) return;
          const target = event.target as HTMLElement;
          if (target.closest("[data-thought], [data-link], [data-resize]")) return;
          const world = toWorld(event.clientX, event.clientY);
          addAt(world.x, world.y);
        }}
        style={{
          backgroundImage: "radial-gradient(circle, oklch(0.55 0.06 322 / 0.28) 1.1px, transparent 1.2px)",
          backgroundSize: `${dot}px ${dot}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        <div
          className="absolute top-0 left-0"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0" }}
        >
          <svg className="pointer-events-none absolute overflow-visible" width="1" height="1" aria-hidden="true">
            {links.map((link) => {
              const from = nodes.find((node) => node.id === link.fromId);
              const to = nodes.find((node) => node.id === link.toId);
              if (!from || !to) return null;
              const fromBox = nodeBox(from);
              const toBox = nodeBox(to);
              const start = sidePoint(from.x, from.y, fromBox.w, fromBox.h, link.fromSide);
              const end = sidePoint(to.x, to.y, toBox.w, toBox.h, link.toSide);
              const drawn = linkPath(start, link.fromSide, end, link.toSide, link.route, link.id);
              const d = drawn.d;
              const rough = drawn.rough;
              const selected = selection?.kind === "link" && selection.id === link.id;
              const tone = arrowToneById(link.tone);
              const color = selected ? tone.selected : tone.stroke;
              const into = drawn.into;
              const outOf = drawn.outOf;
              return (
                <g key={link.id}>
                  <path
                    data-link={link.id}
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="18"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    className="pointer-events-auto"
                    style={{ pointerEvents: "stroke" }}
                  />
                  <path d={d} fill="none" stroke={color} strokeWidth={selected ? 2.15 : 1.7} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  <path d={rough} fill="none" stroke={color} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  <path d={arrowStroke(end, into, zoom)} fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  {link.both ? (
                    <path d={arrowStroke(start, outOf, zoom)} fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  ) : null}
                </g>
              );
            })}
            {draft
              ? (() => {
                  const from = nodes.find((node) => node.id === draft.fromId);
                  const fromBox = from ? nodeBox(from) : null;
                  const start = from && fromBox ? sidePoint(from.x, from.y, fromBox.w, fromBox.h, draft.fromSide) : { x: draft.x, y: draft.y };
                  const points = elbowDraft(start, draft.fromSide, { x: draft.x, y: draft.y });
                  const d = pathOf(points, false);
                  const into = points[points.length - 2] ?? start;
                  return (
                    <g>
                      <path d={d} fill="none" stroke="oklch(0.4 0.08 326)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                      <path d={arrowStroke({ x: draft.x, y: draft.y }, into, zoom)} fill="none" stroke="oklch(0.4 0.08 326)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    </g>
                  );
                })()
              : null}
          </svg>
          {nodes.map((node) => {
            const tone = toneById(node.tone);
            const selected = selection?.kind === "node" && selection.id === node.id;
            const box = nodeBox(node);
            const drawn = sketchShape(node.shape, box.w, box.h, node.id);
            const ink = selected ? "oklch(0.42 0.11 328)" : tone.ink;
            return (
              <article
                key={node.id}
                data-thought={node.id}
                className={
                  node.w && node.h
                    ? "absolute flex items-center justify-center px-3.5 py-3"
                    : node.shape === "card"
                      ? "absolute flex w-44 items-center px-3.5 py-3"
                      : "absolute flex size-44 items-center justify-center px-8"
                }
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.w ?? undefined,
                  height: node.h ?? undefined,
                  transform: "translate(-50%, -50%)",
                  color: tone.ink,
                  zIndex: selected ? 2 : 1,
                }}
              >
                <svg
                  aria-hidden="true"
                  viewBox={`0 0 ${box.w} ${box.h}`}
                  className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                >
                  <path d={drawn.fill} fill={tone.fill} stroke={ink} strokeWidth={selected ? 2.2 : 1.7} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  <path d={drawn.rough} fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
                <div
                  className={
                    node.shape === "diamond"
                      ? "relative w-[54%] text-center"
                      : node.shape === "round"
                        ? "relative w-[72%] text-center"
                        : node.shape === "square"
                          ? "relative w-[78%] text-center"
                          : "relative w-full text-center"
                  }
                >
                  {editing === node.id ? (
                    <textarea
                      id={`thought-${node.id}`}
                      value={node.text}
                      rows={node.shape === "round" || node.shape === "diamond" ? 2 : 3}
                      maxLength={240}
                      aria-label="Texte de la pensée"
                      className="w-full resize-none bg-transparent text-center text-base font-medium outline-none"
                      onPointerDown={(event) => event.stopPropagation()}
                      onChange={(event) => {
                        const value = event.target.value;
                        setNodes((current) => current.map((item) => (item.id === node.id ? { ...item, text: value } : item)));
                      }}
                      onBlur={(event) => {
                        setEditing(null);
                        void commitText(node.id, event.currentTarget.value);
                      }}
                    />
                  ) : (
                    <p className="line-clamp-4 text-center text-base font-medium whitespace-pre-wrap">{node.text}</p>
                  )}
                </div>
                {selected && editing !== node.id
                  ? RESIZE_HANDLES.map((handle) => (
                      <button
                        key={handle.corner}
                        type="button"
                        data-resize={node.id}
                        data-corner={handle.corner}
                        aria-label={handle.label}
                        className={`absolute z-10 size-3.5 rounded-[3px] border-2 border-primary bg-card ${handle.className}`}
                      />
                    ))
                  : null}
              </article>
            );
          })}
        </div>
        {nodes.length === 0 ? (
          <p className="pointer-events-none absolute top-1/2 right-6 left-6 -translate-y-1/2 text-center text-sm leading-6 text-muted-foreground">
            Choisissez une forme, puis glissez pour lui donner sa taille.
          </p>
        ) : null}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-0.5 rounded-2xl bg-card p-1"
            role="toolbar"
            aria-label="Outils"
            style={{ boxShadow: "0 1px 2px oklch(0.4 0.04 322 / 0.08), inset 0 0 0 1px oklch(0.7 0.04 322 / 0.28)" }}
          >
            {TOOLS.map((item) => {
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  aria-pressed={active}
                  title={`${item.label} (${item.key})`}
                  className="relative flex size-11 items-center justify-center rounded-xl"
                  style={{ background: active ? "oklch(0.94 0.03 318)" : "transparent", color: "oklch(0.32 0.04 322)" }}
                  onClick={() => {
                    setTool((current) => (current === item.id ? null : item.id));
                    setLinking(false);
                    setPanel(null);
                    setError(null);
                  }}
                >
                  <ToolIcon tool={item.id} />
                  <span className="absolute right-1 bottom-0.5 text-[0.58rem] leading-none text-muted-foreground">{item.key}</span>
                </button>
              );
            })}
          </div>
          {selection ? (
            <button
              type="button"
              aria-label="Retirer"
              title="Retirer"
              className="flex size-11 items-center justify-center rounded-2xl bg-card"
              style={{
                boxShadow: "0 1px 2px oklch(0.4 0.04 322 / 0.08), inset 0 0 0 1px oklch(0.7 0.04 322 / 0.28)",
              }}
              onClick={() => void dropSelection()}
            >
              <X className="size-5" />
            </button>
          ) : null}
          {selection ? (
            <>
              <button
                type="button"
                aria-label={selectedLink ? "Tracé" : "Forme"}
                title={selectedLink ? "Tracé" : "Forme"}
                aria-expanded={openPanel === "shape"}
                className="flex size-11 items-center justify-center rounded-2xl bg-card"
                style={{
                  boxShadow:
                    openPanel === "shape"
                      ? "inset 0 0 0 2px oklch(0.42 0.11 328)"
                      : "0 1px 2px oklch(0.4 0.04 322 / 0.08), inset 0 0 0 1px oklch(0.7 0.04 322 / 0.28)",
                }}
                onClick={() => setPanel((current) => (current === "shape" ? null : "shape"))}
              >
                {selectedNode ? (
                  <span aria-hidden="true" className="size-5 bg-primary" style={shapeFace(selectedNode.shape, true)} />
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 7h8v10h8" />
                    <path d="M15 13.5 20 17l-5 3.5" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                aria-label="Couleurs"
                title="Couleurs"
                aria-expanded={openPanel === "color"}
                className="flex size-11 items-center justify-center rounded-2xl bg-card"
                style={{
                  boxShadow:
                    openPanel === "color"
                      ? "inset 0 0 0 2px oklch(0.42 0.11 328)"
                      : "0 1px 2px oklch(0.4 0.04 322 / 0.08), inset 0 0 0 1px oklch(0.7 0.04 322 / 0.28)",
                }}
                onClick={() => setPanel((current) => (current === "color" ? null : "color"))}
              >
                <span
                  aria-hidden="true"
                  className="size-5 rounded-full"
                  style={{
                    background: selectedNode
                      ? toneById(selectedNode.tone).fill
                      : selectedLink
                        ? arrowToneById(selectedLink.tone).stroke
                        : "transparent",
                    boxShadow: "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.45)",
                  }}
                />
              </button>
            </>
          ) : null}
        </div>
        {openPanel === "shape" && selectedNode ? (
          <div className="pointer-events-auto flex gap-1" role="group" aria-label="Forme">
            {THOUGHT_SHAPES.map((shape) => (
              <button
                key={shape.id}
                type="button"
                aria-label={shape.label}
                aria-pressed={selectedNode.shape === shape.id}
                className="flex size-11 items-center justify-center rounded-2xl bg-card"
                style={{
                  boxShadow:
                    selectedNode.shape === shape.id
                      ? "inset 0 0 0 2px oklch(0.42 0.11 328)"
                      : "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.4)",
                }}
                onClick={() => {
                  setNodes((current) =>
                    current.map((node) => (node.id === selectedNode.id ? { ...node, shape: shape.id } : node)),
                  );
                  void whenSaved(selectedNode.id).then(async () => {
                    const result = await updateThought({ id: selectedNode.id, shape: shape.id });
                    if ("error" in result) setError(result.error ?? "La carte n'a pas pu être enregistrée.");
                  });
                }}
              >
                <span aria-hidden="true" className="size-5 bg-primary" style={shapeFace(shape.id, true)} />
              </button>
            ))}
          </div>
        ) : null}
        {openPanel === "color" && selectedNode ? (
          <div className="pointer-events-auto flex gap-1" role="group" aria-label="Teinte">
            {THOUGHT_TONES.map((tone) => (
              <button
                key={tone.id}
                type="button"
                aria-label={tone.label}
                aria-pressed={selectedNode.tone === tone.id}
                className="size-11 rounded-full"
                style={{
                  background: tone.fill,
                  boxShadow:
                    selectedNode.tone === tone.id
                      ? "inset 0 0 0 2px oklch(0.42 0.11 328)"
                      : "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.4)",
                }}
                onClick={() => {
                  setNodes((current) =>
                    current.map((node) => (node.id === selectedNode.id ? { ...node, tone: tone.id } : node)),
                  );
                  void whenSaved(selectedNode.id).then(async () => {
                    const result = await updateThought({ id: selectedNode.id, tone: tone.id });
                    if ("error" in result) setError(result.error ?? "La carte n'a pas pu être enregistrée.");
                  });
                }}
              />
            ))}
          </div>
        ) : null}
        {openPanel === "shape" && selectedLink ? (
          <div className="pointer-events-auto flex flex-wrap gap-1">
            <div className="flex gap-1" role="group" aria-label="Tracé de la flèche">
              {THOUGHT_ROUTES.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  aria-pressed={selectedLink.route === route.id}
                  className="h-11 rounded-2xl bg-card px-3 text-sm font-medium"
                  style={{
                    boxShadow:
                      selectedLink.route === route.id
                        ? "inset 0 0 0 2px oklch(0.42 0.11 328)"
                        : "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.4)",
                  }}
                  onClick={() => void setRoute(route.id)}
                >
                  {route.label}
                </button>
              ))}
            </div>
            <div className="flex gap-1" role="group" aria-label="Sens de la flèche">
              {(
                [
                  { both: false, label: "Un sens" },
                  { both: true, label: "Deux sens" },
                ] as const
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={selectedLink.both === item.both}
                  className="h-11 rounded-2xl bg-card px-3 text-sm font-medium"
                  style={{
                    boxShadow:
                      selectedLink.both === item.both
                        ? "inset 0 0 0 2px oklch(0.42 0.11 328)"
                        : "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.4)",
                  }}
                  onClick={() => void setArrow(item.both)}
                >
                  {item.label}
                </button>
              ))}
              {selectedLink.both ? null : (
                <button
                  type="button"
                  className="h-11 rounded-2xl bg-card px-3 text-sm font-medium"
                  style={{ boxShadow: "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.4)" }}
                  onClick={() => void invertArrow()}
                >
                  Inverser
                </button>
              )}
            </div>
          </div>
        ) : null}
        {openPanel === "color" && selectedLink ? (
          <div className="pointer-events-auto flex gap-1" role="group" aria-label="Teinte de la flèche">
            {THOUGHT_ARROW_TONES.map((tone) => (
              <button
                key={tone.id}
                type="button"
                aria-label={tone.label}
                aria-pressed={selectedLink.tone === tone.id}
                className="size-11 rounded-full"
                style={{
                  background: tone.stroke,
                  boxShadow:
                    selectedLink.tone === tone.id
                      ? "inset 0 0 0 2px oklch(0.99 0.01 320), 0 0 0 2px oklch(0.42 0.11 328)"
                      : "inset 0 0 0 1px oklch(0.7 0.04 322 / 0.4)",
                }}
                onClick={() => void setLinkTone(tone.id)}
              />
            ))}
          </div>
        ) : null}
        {tool && tool !== "arrow" ? (
          <p className="pointer-events-none text-sm text-muted-foreground">Glissez pour poser la forme et choisir sa taille.</p>
        ) : null}
        {tool === "arrow" || linking ? (
          <p className="pointer-events-none text-sm text-muted-foreground">Glissez d'une pensée à une autre.</p>
        ) : null}
        {error ? <p className="pointer-events-none text-sm">{error}</p> : null}
      </div>
    </div>
  );
}

function ToolIcon({ tool }: { tool: Tool }) {
  if (tool === "arrow") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12h14" />
        <path d="M13 6.5 19.5 12 13 17.5" />
      </svg>
    );
  }
  if (tool === "diamond") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
        <path d="M12 3.5 20.5 12 12 20.5 3.5 12Z" />
      </svg>
    );
  }
  if (tool === "round") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="12" cy="12" r="7.5" />
      </svg>
    );
  }
  if (tool === "square") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="5" y="5" width="14" height="14" rx="2.2" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3.5" y="6.5" width="17" height="11" rx="3.2" />
    </svg>
  );
}

function shapeFace(shape: ThoughtShape, glyph = false): { borderRadius?: string; clipPath?: string } {
  if (shape === "round") return { borderRadius: "999px" };
  if (shape === "diamond") return { clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)" };
  if (shape === "square") return { borderRadius: glyph ? "4px" : "0.7rem" };
  return { borderRadius: glyph ? "6px" : "1.5rem" };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

type Point = { x: number; y: number };

function hashSeed(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pathOf(points: Point[], close: boolean) {
  const d = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  return close ? `${d} Z` : d;
}

function roughen(points: Point[], seed: number, amount: number, lockEnds: boolean) {
  if (points.length < 3) return points;
  return points.map((point, index) => {
    if (lockEnds && (index === 0 || index === points.length - 1)) return point;
    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.hypot(dx, dy) || 1;
    const turn = (index / points.length) * Math.PI * 2;
    const phase = (seed % 1000) / 80;
    const wave = Math.sin(turn * 4 + phase) * 0.7 + Math.sin(turn * 9 + phase * 0.5) * 0.3;
    return {
      x: point.x + (-dy / length) * wave * amount,
      y: point.y + (dx / length) * wave * amount,
    };
  });
}

function dedupe(points: Point[]) {
  const result: Point[] = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (!last || Math.hypot(last.x - point.x, last.y - point.y) > 0.4) result.push(point);
  }
  return result;
}

function segment(from: Point, to: Point, steps: number) {
  const points: Point[] = [];
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    points.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
  }
  return points;
}

function arc(cx: number, cy: number, radius: number, start: number, end: number, steps: number) {
  const points: Point[] = [];
  for (let index = 0; index <= steps; index++) {
    const angle = start + ((end - start) * index) / steps;
    points.push({ x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
  }
  return points;
}

function roundedOutline(width: number, height: number, radius: number) {
  const r = Math.max(4, Math.min(radius, width / 2 - 1, height / 2 - 1));
  return dedupe([
    ...segment({ x: r, y: 1.5 }, { x: width - r, y: 1.5 }, 3),
    ...arc(width - r, r, r - 1.5, -Math.PI / 2, 0, 4).slice(1),
    ...segment({ x: width - 1.5, y: r }, { x: width - 1.5, y: height - r }, 3).slice(1),
    ...arc(width - r, height - r, r - 1.5, 0, Math.PI / 2, 4).slice(1),
    ...segment({ x: width - r, y: height - 1.5 }, { x: r, y: height - 1.5 }, 3).slice(1),
    ...arc(r, height - r, r - 1.5, Math.PI / 2, Math.PI, 4).slice(1),
    ...segment({ x: 1.5, y: height - r }, { x: 1.5, y: r }, 3).slice(1),
    ...arc(r, r, r - 1.5, Math.PI, Math.PI * 1.5, 4).slice(1),
  ]);
}

function ellipseOutline(width: number, height: number) {
  const points: Point[] = [];
  const steps = 40;
  for (let index = 0; index < steps; index++) {
    const angle = (index / steps) * Math.PI * 2;
    points.push({
      x: width / 2 + Math.cos(angle) * (width / 2 - 1.5),
      y: height / 2 + Math.sin(angle) * (height / 2 - 1.5),
    });
  }
  return points;
}

function bow(from: Point, to: Point, ox: number, oy: number) {
  const points: Point[] = [];
  const control = { x: (from.x + to.x) / 2 + ox, y: (from.y + to.y) / 2 + oy };
  const steps = 7;
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const u = 1 - t;
    points.push({
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
    });
  }
  return points;
}

function diamondOutline(width: number, height: number) {
  const top = { x: width / 2, y: 2 };
  const right = { x: width - 2, y: height / 2 };
  const bottom = { x: width / 2, y: height - 2 };
  const left = { x: 2, y: height / 2 };
  const amount = Math.min(width, height) * 0.04;
  return dedupe([
    ...bow(top, right, amount, -amount),
    ...bow(right, bottom, amount, amount).slice(1),
    ...bow(bottom, left, -amount, amount).slice(1),
    ...bow(left, top, -amount, -amount).slice(1),
  ]);
}

function sketchShape(shape: ThoughtShape, width: number, height: number, seedKey: string) {
  const seed = hashSeed(seedKey);
  const clean =
    shape === "round"
      ? ellipseOutline(width, height)
      : shape === "diamond"
        ? diamondOutline(width, height)
        : roundedOutline(width, height, shape === "square" ? 18 : Math.min(16, height * 0.22));
  const fill = roughen(clean, seed, 2.6, false);
  const rough = roughen(clean, seed + 23, 3.6, false);
  if (fill.length > 1) fill[fill.length - 1] = fill[0];
  if (rough.length > 1) rough[rough.length - 1] = rough[0];
  return { fill: pathOf(fill, true), rough: pathOf(rough, true) };
}

function outward(point: Point, side: ThoughtSide, distance: number) {
  if (side === "top") return { x: point.x, y: point.y - distance };
  if (side === "bottom") return { x: point.x, y: point.y + distance };
  if (side === "left") return { x: point.x - distance, y: point.y };
  return { x: point.x + distance, y: point.y };
}

function elbow(start: Point, fromSide: ThoughtSide, end: Point, toSide: ThoughtSide) {
  return elbowRoute(start, fromSide, end, toSide);
}

function cubicPoint(start: Point, c1: Point, c2: Point, end: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * u * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * end.x,
    y: u * u * u * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * end.y,
  };
}

function linkPath(
  start: Point,
  fromSide: ThoughtSide,
  end: Point,
  toSide: ThoughtSide,
  route: ThoughtRoute,
  id: string,
) {
  if (route === "straight") {
    const points = [start, end];
    return {
      d: pathOf(points, false),
      rough: pathOf(roughen([start, { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }, end], hashSeed(id), 2.2, true), false),
      into: start,
      outOf: end,
    };
  }
  if (route === "round") {
    const { c1, c2 } = roundControls(start, fromSide, end, toSide);
    const points = Array.from({ length: 17 }, (_, index) => cubicPoint(start, c1, c2, end, index / 16));
    return {
      d: `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`,
      rough: pathOf(roughen(points, hashSeed(id), 2.2, true), false),
      into: cubicPoint(start, c1, c2, end, 0.92),
      outOf: cubicPoint(start, c1, c2, end, 0.08),
    };
  }
  const points = elbow(start, fromSide, end, toSide);
  return {
    d: pathOf(points, false),
    rough: pathOf(roughen(points, hashSeed(id), 2.2, true), false),
    into: points[points.length - 2] ?? start,
    outOf: points[1] ?? end,
  };
}

function elbowDraft(start: Point, side: ThoughtSide, end: Point) {
  const horizontal = side === "left" || side === "right";
  const outwardMove = horizontal ? (end.x - start.x) * (side === "right" ? 1 : -1) : (end.y - start.y) * (side === "bottom" ? 1 : -1);
  if (outwardMove > 4) {
    const corner = horizontal ? { x: end.x, y: start.y } : { x: start.x, y: end.y };
    return dedupe([start, corner, end]);
  }
  const a = outward(start, side, 32);
  const corner = horizontal ? { x: end.x, y: a.y } : { x: a.x, y: end.y };
  return dedupe([start, a, corner, end]);
}

function arrowStroke(tip: Point, from: Point, zoom: number) {
  const dx = tip.x - from.x;
  const dy = tip.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const size = Math.min(16 / zoom, len * 0.75);
  const wing = size * 0.62;
  const bx = tip.x - ux * size;
  const by = tip.y - uy * size;
  return `M ${(bx - uy * wing).toFixed(1)} ${(by + ux * wing).toFixed(1)} L ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${(bx + uy * wing).toFixed(1)} ${(by - ux * wing).toFixed(1)}`;
}
