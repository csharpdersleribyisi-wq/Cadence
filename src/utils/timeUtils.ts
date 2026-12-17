import { TimeBlock } from '../types/planner';

export const START_HOUR = 6; // 06:00
export const END_HOUR = 23; // 23:00 (slots up to 22:30 -> 23:00)
export const SLOT_MINUTES = 30;
export const HOUR_HEIGHT_PX = 68; // 34px per 30-minute slot

export function getTodayDateKey(): string {
  return formatDateKey(new Date());
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return formatDateKey(date);
}

export function formatReadableDate(dateKey: string): {
  weekday: string;
  monthDay: string;
  year: string;
  isToday: boolean;
} {
  const date = parseDateKey(dateKey);
  const todayKey = getTodayDateKey();
  return {
    weekday: date.toLocaleDateString('en-US', { weekday: 'long' }),
    monthDay: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    year: String(date.getFullYear()),
    isToday: dateKey === todayKey,
  };
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, totalMinutes));
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = hours24 >= 12 && hours24 < 24 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatHourLabel(hour24: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hours12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hours12} ${period}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = minutes / 60;
  return Number.isInteger(hrs) ? `${hrs}h` : `${hrs.toFixed(1)}h`;
}

export function formatDueLabel(dueIso?: string): {
  label: string;
  state: 'overdue' | 'today' | 'upcoming';
} | null {
  if (!dueIso) return null;
  const dueDatePart = dueIso.slice(0, 10);
  const todayKey = getTodayDateKey();

  if (dueDatePart < todayKey) {
    const d = parseDateKey(dueDatePart);
    return {
      label: `Overdue (${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`,
      state: 'overdue',
    };
  }
  if (dueDatePart === todayKey) {
    return { label: 'Due today', state: 'today' };
  }
  const d = parseDateKey(dueDatePart);
  return {
    label: `Due ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
    state: 'upcoming',
  };
}

export interface PositionedTimeBlock {
  block: TimeBlock;
  columnIndex: number;
  totalColumns: number;
}

/**
 * Computes side-by-side column indices for overlapping time blocks so
 * concurrent blocks remain cleanly legible without text clipping.
 */
export function layoutTimeBlocks(blocks: TimeBlock[]): PositionedTimeBlock[] {
  if (blocks.length === 0) return [];

  const sorted = [...blocks].sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
    return b.durationMinutes - a.durationMinutes;
  });

  const positioned: PositionedTimeBlock[] = [];
  let cluster: TimeBlock[] = [];
  let clusterEnd = -1;

  const flushCluster = (items: TimeBlock[]) => {
    if (items.length === 0) return;
    const columnEndTimes: number[] = [];
    const assignedCols: number[] = [];

    for (const item of items) {
      let col = columnEndTimes.findIndex((endTime) => endTime <= item.startMinutes);
      if (col === -1) {
        col = columnEndTimes.length;
        columnEndTimes.push(item.startMinutes + item.durationMinutes);
      } else {
        columnEndTimes[col] = item.startMinutes + item.durationMinutes;
      }
      assignedCols.push(col);
    }

    const totalColumns = columnEndTimes.length;
    items.forEach((block, idx) => {
      positioned.push({
        block,
        columnIndex: assignedCols[idx],
        totalColumns,
      });
    });
  };

  for (const block of sorted) {
    const end = block.startMinutes + block.durationMinutes;
    if (cluster.length === 0 || block.startMinutes < clusterEnd) {
      cluster.push(block);
      clusterEnd = Math.max(clusterEnd, end);
    } else {
      flushCluster(cluster);
      cluster = [block];
      clusterEnd = end;
    }
  }
  flushCluster(cluster);

  return positioned;
}

function getStorageKey(userId: string, dateKey: string): string {
  return `cadence_schedule_v1_${userId}_${dateKey}`;
}

export function loadScheduleForDate(userId: string, dateKey: string): TimeBlock[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId, dateKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TimeBlock =>
        item &&
        typeof item.id === 'string' &&
        typeof item.taskId === 'string' &&
        typeof item.listId === 'string' &&
        typeof item.startMinutes === 'number' &&
        typeof item.durationMinutes === 'number'
    );
  } catch {
    return [];
  }
}

export function saveScheduleForDate(
  userId: string,
  dateKey: string,
  blocks: TimeBlock[]
): void {
  try {
    localStorage.setItem(getStorageKey(userId, dateKey), JSON.stringify(blocks));
  } catch {
    // Ignore storage quota errors
  }
}
