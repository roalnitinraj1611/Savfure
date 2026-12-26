import type { VaultCategory } from '../types/vault';

export const CATEGORY_COLOR_MAP: Record<
  VaultCategory['colorKey'],
  { stroke: string; bar: string; text: string; bgSoft: string }
> = {
  teal: {
    stroke: '#2DD4BF',
    bar: 'bg-teal-500 dark:bg-teal-400',
    text: 'text-teal-700 dark:text-teal-300',
    bgSoft: 'bg-teal-500/10',
  },
  sky: {
    stroke: '#38BDF8',
    bar: 'bg-sky-500 dark:bg-sky-400',
    text: 'text-sky-700 dark:text-sky-300',
    bgSoft: 'bg-sky-500/10',
  },
  indigo: {
    stroke: '#818CF8',
    bar: 'bg-indigo-500 dark:bg-indigo-400',
    text: 'text-indigo-700 dark:text-indigo-300',
    bgSoft: 'bg-indigo-500/10',
  },
  amber: {
    stroke: '#F59E0B',
    bar: 'bg-amber-500 dark:bg-amber-400',
    text: 'text-amber-700 dark:text-amber-300',
    bgSoft: 'bg-amber-500/10',
  },
  emerald: {
    stroke: '#34D399',
    bar: 'bg-emerald-500 dark:bg-emerald-400',
    text: 'text-emerald-700 dark:text-emerald-300',
    bgSoft: 'bg-emerald-500/10',
  },
  rose: {
    stroke: '#FB7185',
    bar: 'bg-rose-500 dark:bg-rose-400',
    text: 'text-rose-700 dark:text-rose-300',
    bgSoft: 'bg-rose-500/10',
  },
  slate: {
    stroke: '#94A3B8',
    bar: 'bg-slate-500 dark:bg-slate-400',
    text: 'text-slate-700 dark:text-slate-300',
    bgSoft: 'bg-slate-500/10',
  },
};

export const COLOR_KEY_OPTIONS: VaultCategory['colorKey'][] = [
  'teal',
  'sky',
  'indigo',
  'amber',
  'emerald',
  'rose',
  'slate',
];
