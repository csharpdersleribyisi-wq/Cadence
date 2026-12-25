import { GoogleTaskList } from '../types/planner';

export interface ListColorTheme {
  id: string;
  label: string;
  swatchClass: string; // Small dot/square inside interactive tabs & labels
  blockBgClass: string;
  blockBorderClass: string;
  blockHoverBorderClass: string;
  blockCheckBorderClass: string;
  blockTitleClass: string;
  blockMetaClass: string;
  blockControlHoverClass: string;
  blockResizeHandleClass: string;
  selectedRingClass: string;
  sidebarHighlightBgClass: string;
  sidebarHighlightBorderClass: string;
  sidebarTextAccentClass: string;
}

const PALETTE: ListColorTheme[] = [
  {
    id: 'cobalt',
    label: 'Cobalt',
    swatchClass: 'bg-blue-500',
    blockBgClass: 'bg-blue-50/90',
    blockBorderClass: 'border-blue-200',
    blockHoverBorderClass: 'hover:border-blue-400',
    blockCheckBorderClass: 'border-blue-400 hover:border-blue-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-blue-900/70',
    blockControlHoverClass: 'hover:bg-blue-100/80',
    blockResizeHandleClass: 'bg-blue-300',
    selectedRingClass: 'ring-2 ring-blue-500/40 border-blue-500',
    sidebarHighlightBgClass: 'bg-blue-50/40',
    sidebarHighlightBorderClass: 'border-blue-200 hover:border-blue-300',
    sidebarTextAccentClass: 'text-blue-700',
  },
  {
    id: 'teal',
    label: 'Teal',
    swatchClass: 'bg-teal-500',
    blockBgClass: 'bg-teal-50/90',
    blockBorderClass: 'border-teal-200',
    blockHoverBorderClass: 'hover:border-teal-400',
    blockCheckBorderClass: 'border-teal-400 hover:border-teal-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-teal-900/70',
    blockControlHoverClass: 'hover:bg-teal-100/80',
    blockResizeHandleClass: 'bg-teal-300',
    selectedRingClass: 'ring-2 ring-teal-500/40 border-teal-500',
    sidebarHighlightBgClass: 'bg-teal-50/40',
    sidebarHighlightBorderClass: 'border-teal-200 hover:border-teal-300',
    sidebarTextAccentClass: 'text-teal-700',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    swatchClass: 'bg-indigo-500',
    blockBgClass: 'bg-indigo-50/90',
    blockBorderClass: 'border-indigo-200',
    blockHoverBorderClass: 'hover:border-indigo-400',
    blockCheckBorderClass: 'border-indigo-400 hover:border-indigo-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-indigo-900/70',
    blockControlHoverClass: 'hover:bg-indigo-100/80',
    blockResizeHandleClass: 'bg-indigo-300',
    selectedRingClass: 'ring-2 ring-indigo-500/40 border-indigo-500',
    sidebarHighlightBgClass: 'bg-indigo-50/40',
    sidebarHighlightBorderClass: 'border-indigo-200 hover:border-indigo-300',
    sidebarTextAccentClass: 'text-indigo-700',
  },
  {
    id: 'amber',
    label: 'Amber',
    swatchClass: 'bg-amber-500',
    blockBgClass: 'bg-amber-50/90',
    blockBorderClass: 'border-amber-200',
    blockHoverBorderClass: 'hover:border-amber-400',
    blockCheckBorderClass: 'border-amber-500 hover:border-amber-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-amber-900/70',
    blockControlHoverClass: 'hover:bg-amber-100/80',
    blockResizeHandleClass: 'bg-amber-300',
    selectedRingClass: 'ring-2 ring-amber-500/40 border-amber-500',
    sidebarHighlightBgClass: 'bg-amber-50/40',
    sidebarHighlightBorderClass: 'border-amber-200 hover:border-amber-300',
    sidebarTextAccentClass: 'text-amber-800',
  },
  {
    id: 'rose',
    label: 'Rose',
    swatchClass: 'bg-rose-500',
    blockBgClass: 'bg-rose-50/90',
    blockBorderClass: 'border-rose-200',
    blockHoverBorderClass: 'hover:border-rose-400',
    blockCheckBorderClass: 'border-rose-400 hover:border-rose-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-rose-900/70',
    blockControlHoverClass: 'hover:bg-rose-100/80',
    blockResizeHandleClass: 'bg-rose-300',
    selectedRingClass: 'ring-2 ring-rose-500/40 border-rose-500',
    sidebarHighlightBgClass: 'bg-rose-50/40',
    sidebarHighlightBorderClass: 'border-rose-200 hover:border-rose-300',
    sidebarTextAccentClass: 'text-rose-700',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatchClass: 'bg-emerald-500',
    blockBgClass: 'bg-emerald-50/90',
    blockBorderClass: 'border-emerald-200',
    blockHoverBorderClass: 'hover:border-emerald-400',
    blockCheckBorderClass: 'border-emerald-500 hover:border-emerald-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-emerald-900/70',
    blockControlHoverClass: 'hover:bg-emerald-100/80',
    blockResizeHandleClass: 'bg-emerald-300',
    selectedRingClass: 'ring-2 ring-emerald-500/40 border-emerald-500',
    sidebarHighlightBgClass: 'bg-emerald-50/40',
    sidebarHighlightBorderClass: 'border-emerald-200 hover:border-emerald-300',
    sidebarTextAccentClass: 'text-emerald-700',
  },
  {
    id: 'violet',
    label: 'Violet',
    swatchClass: 'bg-violet-500',
    blockBgClass: 'bg-violet-50/90',
    blockBorderClass: 'border-violet-200',
    blockHoverBorderClass: 'hover:border-violet-400',
    blockCheckBorderClass: 'border-violet-400 hover:border-violet-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-violet-900/70',
    blockControlHoverClass: 'hover:bg-violet-100/80',
    blockResizeHandleClass: 'bg-violet-300',
    selectedRingClass: 'ring-2 ring-violet-500/40 border-violet-500',
    sidebarHighlightBgClass: 'bg-violet-50/40',
    sidebarHighlightBorderClass: 'border-violet-200 hover:border-violet-300',
    sidebarTextAccentClass: 'text-violet-700',
  },
  {
    id: 'slate',
    label: 'Slate',
    swatchClass: 'bg-slate-500',
    blockBgClass: 'bg-slate-100/90',
    blockBorderClass: 'border-slate-300',
    blockHoverBorderClass: 'hover:border-slate-400',
    blockCheckBorderClass: 'border-slate-400 hover:border-slate-600',
    blockTitleClass: 'text-slate-900',
    blockMetaClass: 'text-slate-600',
    blockControlHoverClass: 'hover:bg-slate-200/80',
    blockResizeHandleClass: 'bg-slate-400',
    selectedRingClass: 'ring-2 ring-slate-500/35 border-slate-500',
    sidebarHighlightBgClass: 'bg-slate-50',
    sidebarHighlightBorderClass: 'border-slate-300 hover:border-slate-400',
    sidebarTextAccentClass: 'text-slate-700',
  },
];

export const DEFAULT_LIST_COLOR: ListColorTheme = PALETTE[0];

/**
 * Builds a deterministic map of Google Task List ID -> ListColorTheme.
 * Assigns palette slots sequentially by list order so visible lists stay distinct.
 */
export function buildListColorMap(
  lists: GoogleTaskList[]
): Map<string, ListColorTheme> {
  const map = new Map<string, ListColorTheme>();
  lists.forEach((list, idx) => {
    map.set(list.id, PALETTE[idx % PALETTE.length]);
  });
  return map;
}

export const DURATION_PRESETS = [15, 30, 60, 90, 120] as const;
