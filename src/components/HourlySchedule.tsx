import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Keyboard,
  Minus,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { DragPayload, GoogleTask, TimeBlock } from '../types/planner';
import {
  END_HOUR,
  HOUR_HEIGHT_PX,
  SLOT_MINUTES,
  START_HOUR,
  formatDuration,
  formatHourLabel,
  formatMinutesTo12h,
  formatReadableDate,
  layoutTimeBlocks,
} from '../utils/timeUtils';
import {
  DEFAULT_LIST_COLOR,
  DURATION_PRESETS,
  ListColorTheme,
} from '../utils/listColors';

interface HourlyScheduleProps {
  dateKey: string;
  onJumpToToday: () => void;
  onShiftDate: (delta: number) => void;
  blocks: TimeBlock[];
  taskLookup: Map<string, GoogleTask>;
  listColorMap: Map<string, ListColorTheme>;
  unscheduledActiveTasks: GoogleTask[];
  selectedBlockId: string | null;
  onSelectBlock: (blockId: string | null) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenShortcuts: () => void;
  onScheduleTaskAt: (taskId: string, listId: string, startMinutes: number, durationMinutes?: number) => void;
  onMoveBlock: (blockId: string, nextStartMinutes: number) => void;
  onResizeBlock: (blockId: string, nextDurationMinutes: number) => void;
  onResizeBlockPreview: (blockId: string, nextDurationMinutes: number) => void;
  onResizeBlockCommit: (blockId: string, initialDuration: number, finalDuration: number) => void;
  onRemoveBlock: (blockId: string) => void;
  onClearCompletedBlocks: () => void;
  onRolloverUnfinished: () => void;
  onRequestToggleTask: (task: GoogleTask) => void;
  onOpenNewTaskAtSlot: (startMinutes: number) => void;
}

export const HourlySchedule: React.FC<HourlyScheduleProps> = ({
  dateKey,
  onJumpToToday,
  onShiftDate,
  blocks,
  taskLookup,
  listColorMap,
  unscheduledActiveTasks,
  selectedBlockId,
  onSelectBlock,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenShortcuts,
  onScheduleTaskAt,
  onMoveBlock,
  onResizeBlock,
  onResizeBlockPreview,
  onResizeBlockCommit,
  onRemoveBlock,
  onClearCompletedBlocks,
  onRolloverUnfinished,
  onRequestToggleTask,
  onOpenNewTaskAtSlot,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [hoverSlotMinutes, setHoverSlotMinutes] = useState<number | null>(null);
  const [hoverDurationMinutes, setHoverDurationMinutes] = useState<number>(60);
  const [slotPickerMinutes, setSlotPickerMinutes] = useState<number | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  // Update live current-time marker every 30s
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    };
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  // Scroll to current hour (or 8 AM) on initial mount
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const now = new Date();
    const targetHour = Math.max(START_HOUR, Math.min(END_HOUR - 4, now.getHours() - 1));
    const offset = (targetHour - START_HOUR) * HOUR_HEIGHT_PX;
    container.scrollTop = Math.max(0, offset);
  }, []);

  const dateInfo = useMemo(() => formatReadableDate(dateKey), [dateKey]);

  const positionedBlocks = useMemo(() => layoutTimeBlocks(blocks), [blocks]);

  const stats = useMemo(() => {
    let totalMinutes = 0;
    let completedCount = 0;
    let unfinishedCount = 0;
    for (const block of blocks) {
      totalMinutes += block.durationMinutes;
      const task = taskLookup.get(`${block.listId}:${block.taskId}`);
      if (task?.status === 'completed') {
        completedCount += 1;
      } else {
        unfinishedCount += 1;
      }
    }
    return {
      totalHoursLabel: formatDuration(totalMinutes),
      blockCount: blocks.length,
      completedCount,
      unfinishedCount,
    };
  }, [blocks, taskLookup]);

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = START_HOUR; h < END_HOUR; h += 1) {
      list.push(h);
    }
    return list;
  }, []);

  const slots = useMemo(() => {
    const list: number[] = [];
    for (let m = START_HOUR * 60; m < END_HOUR * 60; m += SLOT_MINUTES) {
      list.push(m);
    }
    return list;
  }, []);

  const pxPerMinute = HOUR_HEIGHT_PX / 60;
  const totalGridHeight = (END_HOUR - START_HOUR) * HOUR_HEIGHT_PX;

  const parseDragPayload = (e: React.DragEvent): DragPayload | null => {
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return null;
      return JSON.parse(raw) as DragPayload;
    } catch {
      return null;
    }
  };

  const handleSlotDragOver = (e: React.DragEvent, slotMinutes: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (hoverSlotMinutes !== slotMinutes) {
      setHoverSlotMinutes(slotMinutes);
    }
  };

  const handleSlotDrop = (e: React.DragEvent, slotMinutes: number) => {
    e.preventDefault();
    setHoverSlotMinutes(null);
    setHoverDurationMinutes(60);
    const payload = parseDragPayload(e);
    if (!payload) return;

    if (payload.kind === 'sidebar-task') {
      onScheduleTaskAt(
        payload.taskId,
        payload.listId,
        slotMinutes,
        payload.durationMinutes || 60
      );
    } else if (payload.kind === 'schedule-block' && payload.blockId) {
      onMoveBlock(payload.blockId, slotMinutes);
    }
  };

  const handleBlockDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    block: TimeBlock
  ) => {
    const payload: DragPayload = {
      kind: 'schedule-block',
      taskId: block.taskId,
      listId: block.listId,
      blockId: block.id,
      durationMinutes: block.durationMinutes,
    };
    setHoverDurationMinutes(block.durationMinutes);
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    block: TimeBlock
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    const initialDuration = block.durationMinutes;
    let latestDuration = initialDuration;
    const maxAllowed = END_HOUR * 60 - block.startMinutes;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const deltaMinutes = Math.round(deltaY / pxPerMinute / 15) * 15;
      latestDuration = Math.max(
        15,
        Math.min(maxAllowed, initialDuration + deltaMinutes)
      );
      onResizeBlockPreview(block.id, latestDuration);
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (latestDuration !== initialDuration) {
        onResizeBlockCommit(block.id, initialDuration, latestDuration);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const showNowLine =
    dateInfo.isToday &&
    nowMinutes >= START_HOUR * 60 &&
    nowMinutes <= END_HOUR * 60;
  const nowTopPx = (nowMinutes - START_HOUR * 60) * pxPerMinute;

  return (
    <section className="flex-1 min-w-0 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden lg:h-[calc(100vh-6.5rem)]">
      {/* Schedule Toolbar */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => onShiftDate(-1)}
              aria-label="Previous day"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onJumpToToday}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                dateInfo.isToday
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onShiftDate(1)}
              aria-label="Next day"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-tight">
              {dateInfo.weekday}, {dateInfo.monthDay}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {dateInfo.year} · {dateInfo.isToday ? 'Today’s schedule' : 'Planned schedule'}
            </p>
          </div>
        </div>

        {/* Clean Unboxed Tabular Summary & Schedule Actions */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
            <span>{stats.totalHoursLabel} planned</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              {stats.blockCount} block{stats.blockCount === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-emerald-700 font-medium">
              {stats.completedCount}/{stats.blockCount} done
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {stats.unfinishedCount > 0 && (
              <button
                type="button"
                onClick={onRolloverUnfinished}
                title={`Move ${stats.unfinishedCount} unfinished block${stats.unfinishedCount === 1 ? '' : 's'} to the next day`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
              >
                <CalendarArrowUp className="w-3.5 h-3.5" />
                <span>Roll Over ({stats.unfinishedCount})</span>
              </button>
            )}

            {stats.completedCount > 0 && (
              <button
                type="button"
                onClick={onClearCompletedBlocks}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Clear Done
              </button>
            )}

            <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200 ml-0.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo schedule change (Ctrl/⌘ + Z)"
                aria-label="Undo schedule change"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent transition-colors"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo schedule change (Ctrl/⌘ + Shift + Z)"
                aria-label="Redo schedule change"
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent transition-colors"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenShortcuts}
                title="Keyboard shortcuts (?)"
                aria-label="Show keyboard shortcuts"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <Keyboard className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Hourly Timeline Grid */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto relative workspace-scroll bg-white"
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setHoverSlotMinutes(null);
          }
        }}
      >
        <div
          className="flex relative select-none"
          style={{ height: `${totalGridHeight}px` }}
        >
          {/* Left Hour Axis */}
          <div className="w-20 shrink-0 border-r border-slate-200 bg-slate-50/50 relative">
            {hours.map((hour) => (
              <div
                key={hour}
                style={{ height: `${HOUR_HEIGHT_PX}px` }}
                className="relative pr-3 text-right"
              >
                <span className="font-mono tabular-nums text-[11px] font-medium text-slate-400 -top-2 relative">
                  {formatHourLabel(hour)}
                </span>
              </div>
            ))}

            {showNowLine && (
              <div
                className="absolute right-2 -translate-y-1/2 z-20 pointer-events-none"
                style={{ top: `${nowTopPx}px` }}
              >
                <span className="font-mono tabular-nums text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                  {formatMinutesTo12h(nowMinutes)}
                </span>
              </div>
            )}
          </div>

          {/* Right Schedule Slots & Positioned Time Blocks */}
          <div
            className="flex-1 relative"
            onClick={() => {
              if (slotPickerMinutes !== null) setSlotPickerMinutes(null);
              if (selectedBlockId !== null) onSelectBlock(null);
            }}
          >
            {/* Hour & Half-Hour Drop Target Rows */}
            {slots.map((slotMin) => {
              const isHourBoundary = slotMin % 60 === 0;
              const isHovered = hoverSlotMinutes === slotMin;

              return (
                <div
                  key={slotMin}
                  onDragOver={(e) => handleSlotDragOver(e, slotMin)}
                  onDrop={(e) => handleSlotDrop(e, slotMin)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlotPickerMinutes(
                      slotPickerMinutes === slotMin ? null : slotMin
                    );
                  }}
                  style={{ height: `${SLOT_MINUTES * pxPerMinute}px` }}
                  className={`group relative transition-colors cursor-pointer ${
                    isHourBoundary
                      ? 'border-t border-slate-200'
                      : 'border-t border-dashed border-slate-100'
                  } ${
                    isHovered
                      ? 'bg-blue-50/70'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-mono tabular-nums pointer-events-none">
                    + {formatMinutesTo12h(slotMin)}
                  </span>
                </div>
              );
            })}

            {/* Drag Drop Ghost Preview */}
            {hoverSlotMinutes !== null && (
              <div
                className="absolute left-2 right-2 z-10 pointer-events-none rounded-lg border border-dashed border-blue-500 bg-blue-50/80 px-3 py-1.5 flex items-center justify-between"
                style={{
                  top: `${(hoverSlotMinutes - START_HOUR * 60) * pxPerMinute + 2}px`,
                  height: `${Math.max(28, hoverDurationMinutes * pxPerMinute - 4)}px`,
                }}
              >
                <span className="text-xs font-medium text-blue-800">
                  Drop to schedule
                </span>
                <span className="font-mono tabular-nums text-[11px] text-blue-700">
                  {formatMinutesTo12h(hoverSlotMinutes)} –{' '}
                  {formatMinutesTo12h(hoverSlotMinutes + hoverDurationMinutes)}
                </span>
              </div>
            )}

            {/* Quick Click-to-Schedule Popover on Empty Slot */}
            {slotPickerMinutes !== null && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-3 right-3 sm:right-auto sm:w-80 z-30 bg-white border border-slate-200 rounded-xl shadow-lg p-3 space-y-2.5"
                style={{
                  top: `${Math.min(
                    totalGridHeight - 230,
                    Math.max(8, (slotPickerMinutes - START_HOUR * 60) * pxPerMinute)
                  )}px`,
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-900 font-mono tabular-nums">
                    Schedule at {formatMinutesTo12h(slotPickerMinutes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSlotPickerMinutes(null)}
                    className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                    aria-label="Close slot picker"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {unscheduledActiveTasks.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto space-y-1 workspace-scroll">
                    {unscheduledActiveTasks.slice(0, 8).map((task) => {
                      const theme = listColorMap.get(task.listId) || DEFAULT_LIST_COLOR;
                      return (
                        <button
                          key={`${task.listId}:${task.id}`}
                          type="button"
                          onClick={() => {
                            onScheduleTaskAt(task.id, task.listId, slotPickerMinutes, 60);
                            setSlotPickerMinutes(null);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors flex items-center justify-between gap-2"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`w-2 h-2 rounded-xs shrink-0 ${theme.swatchClass}`}
                            />
                            <span className="text-xs font-medium text-slate-800 truncate">
                              {task.title}
                            </span>
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0 truncate max-w-[80px]">
                            {task.listTitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-1">
                    No unscheduled open tasks left.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const targetSlot = slotPickerMinutes;
                    setSlotPickerMinutes(null);
                    onOpenNewTaskAtSlot(targetSlot);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New task at {formatMinutesTo12h(slotPickerMinutes)}</span>
                </button>
              </div>
            )}

            {/* Live Current-Time Line */}
            {showNowLine && (
              <div
                className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                style={{ top: `${nowTopPx}px` }}
              >
                <div className="w-2 h-2 rounded-full bg-blue-600 -ml-1" />
                <div className="flex-1 h-[1.5px] bg-blue-600" />
              </div>
            )}

            {/* Positioned Scheduled Time Blocks */}
            {positionedBlocks.map(({ block, columnIndex, totalColumns }) => {
              const task = taskLookup.get(`${block.listId}:${block.taskId}`);
              const isCompleted = task?.status === 'completed';
              const isSelected = selectedBlockId === block.id;
              const theme = listColorMap.get(block.listId) || DEFAULT_LIST_COLOR;
              const topPx = (block.startMinutes - START_HOUR * 60) * pxPerMinute + 2;
              const heightPx = Math.max(26, block.durationMinutes * pxPerMinute - 4);
              const widthPercent = 100 / totalColumns;
              const leftPercent = columnIndex * widthPercent;
              const isCompact = block.durationMinutes <= 30;
              const popoverTopPx =
                topPx + heightPx + 42 > totalGridHeight
                  ? Math.max(4, topPx - 40)
                  : topPx + heightPx + 4;

              return (
                <React.Fragment key={block.id}>
                  <div
                    draggable
                    onDragStart={(e) => handleBlockDragStart(e, block)}
                    onDragEnd={() => {
                      setHoverSlotMinutes(null);
                      setHoverDurationMinutes(60);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlotPickerMinutes(null);
                      onSelectBlock(isSelected ? null : block.id);
                    }}
                    style={{
                      top: `${topPx}px`,
                      height: `${heightPx}px`,
                      left: `calc(${leftPercent}% + 6px)`,
                      width: `calc(${widthPercent}% - 12px)`,
                    }}
                    className={`group absolute rounded-lg border px-3 py-1.5 flex flex-col justify-between transition-shadow cursor-grab active:cursor-grabbing overflow-hidden ${
                      isSelected ? 'z-20 shadow-sm' : 'z-10'
                    } ${
                      isCompleted
                        ? `bg-slate-50 border-slate-200 text-slate-500 ${
                            isSelected ? 'ring-2 ring-slate-400/40 border-slate-400' : ''
                          }`
                        : `${theme.blockBgClass} ${theme.blockBorderClass} ${theme.blockHoverBorderClass} hover:shadow-xs ${theme.blockTitleClass} ${
                            isSelected ? theme.selectedRingClass : ''
                          }`
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="flex items-start gap-2 min-w-0">
                        <button
                          type="button"
                          disabled={!task}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (task) onRequestToggleTask(task);
                          }}
                          aria-label={
                            task
                              ? isCompleted
                                ? `Mark "${task.title}" incomplete`
                                : `Mark "${task.title}" completed`
                              : 'Task unavailable'
                          }
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            isCompleted
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : `bg-white ${theme.blockCheckBorderClass}`
                          }`}
                        >
                          {isCompleted && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </button>

                        <div className="min-w-0">
                          <p
                            className={`text-xs sm:text-sm font-semibold leading-snug truncate ${
                              isCompleted ? 'line-through text-slate-400' : theme.blockTitleClass
                            }`}
                          >
                            {task ? task.title : 'Task removed from Google Tasks'}
                          </p>

                          {!isCompact && (
                            <div
                              className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-mono tabular-nums truncate ${
                                isCompleted ? 'text-slate-400' : theme.blockMetaClass
                              }`}
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {formatMinutesTo12h(block.startMinutes)} –{' '}
                                {formatMinutesTo12h(
                                  block.startMinutes + block.durationMinutes
                                )}
                              </span>
                              <span aria-hidden="true" className="opacity-50">
                                ·
                              </span>
                              <span>{formatDuration(block.durationMinutes)}</span>
                              {task && (
                                <>
                                  <span aria-hidden="true" className="opacity-50">
                                    ·
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-sans truncate">
                                    <span
                                      aria-hidden="true"
                                      className={`w-1.5 h-1.5 rounded-xs shrink-0 ${
                                        isCompleted ? 'bg-slate-300' : theme.swatchClass
                                      }`}
                                    />
                                    <span className="truncate">{task.listTitle}</span>
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Quick Block Controls */}
                      <div
                        className={`flex items-center gap-0.5 transition-opacity shrink-0 ${
                          isSelected
                            ? 'opacity-100'
                            : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onResizeBlock(
                              block.id,
                              Math.max(15, block.durationMinutes - 15)
                            );
                          }}
                          disabled={block.durationMinutes <= 15}
                          title="Shorten by 15 minutes"
                          aria-label="Shorten block by 15 minutes"
                          className={`p-1 rounded text-slate-600 hover:text-slate-900 disabled:opacity-30 ${theme.blockControlHoverClass}`}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onResizeBlock(
                              block.id,
                              Math.min(
                                END_HOUR * 60 - block.startMinutes,
                                block.durationMinutes + 15
                              )
                            );
                          }}
                          disabled={
                            block.startMinutes + block.durationMinutes >= END_HOUR * 60
                          }
                          title="Extend by 15 minutes"
                          aria-label="Extend block by 15 minutes"
                          className={`p-1 rounded text-slate-600 hover:text-slate-900 disabled:opacity-30 ${theme.blockControlHoverClass}`}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveBlock(block.id);
                          }}
                          title="Remove from today's schedule"
                          aria-label="Unschedule block"
                          className="p-1 rounded text-slate-600 hover:text-red-600 hover:bg-red-50/90"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Bottom Resize Handle */}
                    <div
                      onPointerDown={(e) => handleResizePointerDown(e, block)}
                      title="Drag to resize duration"
                      className={`h-1.5 w-full cursor-ns-resize flex items-center justify-center transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <div
                        className={`w-8 h-0.5 rounded-full ${
                          isCompleted ? 'bg-slate-300' : theme.blockResizeHandleClass
                        }`}
                      />
                    </div>
                  </div>

                  {/* Quick Duration Presets Bar for Selected Block */}
                  {isSelected && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        top: `${popoverTopPx}px`,
                        left: `calc(${leftPercent}% + 6px)`,
                      }}
                      className="absolute z-30 flex items-center gap-1 bg-white border border-slate-200 rounded-lg shadow-md px-2 py-1"
                    >
                      <span className="text-[10px] font-medium text-slate-400 pr-1 whitespace-nowrap">
                        Duration
                      </span>
                      {DURATION_PRESETS.map((preset) => {
                        const maxAllowed = END_HOUR * 60 - block.startMinutes;
                        const active = block.durationMinutes === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            disabled={preset > maxAllowed}
                            onClick={() => onResizeBlock(block.id, preset)}
                            className={`px-2 py-0.5 text-[11px] font-mono tabular-nums font-medium rounded transition-colors whitespace-nowrap disabled:opacity-35 ${
                              active
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            {formatDuration(preset)}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => onSelectBlock(null)}
                        aria-label="Close duration presets"
                        className="ml-0.5 p-0.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
