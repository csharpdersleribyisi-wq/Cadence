import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Clock,
  CornerDownLeft,
  GripVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  CalendarPlus,
  AlertCircle,
} from 'lucide-react';
import {
  DragPayload,
  GoogleTask,
  GoogleTaskList,
  TaskSortMode,
  TimeBlock,
} from '../types/planner';
import { formatDueLabel, formatMinutesTo12h } from '../utils/timeUtils';
import { DEFAULT_LIST_COLOR, ListColorTheme } from '../utils/listColors';

interface TaskSidebarProps {
  lists: GoogleTaskList[];
  tasks: GoogleTask[];
  listColorMap: Map<string, ListColorTheme>;
  selectedListId: string;
  onSelectListId: (listId: string) => void;
  scheduleBlocks: TimeBlock[];
  isLoading: boolean;
  error: string | null;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onRetrySync: () => void;
  onOpenNewTask: () => void;
  onQuickAddTask: (title: string, listId: string) => void;
  onOpenEditTask: (task: GoogleTask) => void;
  onRequestDeleteTask: (task: GoogleTask) => void;
  onRequestToggleTask: (task: GoogleTask) => void;
  onQuickScheduleTask: (task: GoogleTask) => void;
}

type StatusFilter = 'active' | 'completed' | 'all';

export const TaskSidebar: React.FC<TaskSidebarProps> = ({
  lists,
  tasks,
  listColorMap,
  selectedListId,
  onSelectListId,
  scheduleBlocks,
  isLoading,
  error,
  searchInputRef,
  onRetrySync,
  onOpenNewTask,
  onQuickAddTask,
  onOpenEditTask,
  onRequestDeleteTask,
  onRequestToggleTask,
  onQuickScheduleTask,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [sortMode, setSortMode] = useState<TaskSortMode>('due');
  const [quickAddTitle, setQuickAddTitle] = useState('');

  const quickAddTargetList = useMemo(() => {
    if (selectedListId !== 'all') {
      return lists.find((l) => l.id === selectedListId) || lists[0] || null;
    }
    return lists[0] || null;
  }, [lists, selectedListId]);

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickAddTitle.trim();
    if (!trimmed || !quickAddTargetList) return;
    onQuickAddTask(trimmed, quickAddTargetList.id);
    setQuickAddTitle('');
  };

  // Map taskId -> earliest scheduled startMinutes today
  const scheduledMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const block of scheduleBlocks) {
      const existing = map.get(block.taskId);
      if (existing === undefined || block.startMinutes < existing) {
        map.set(block.taskId, block.startMinutes);
      }
    }
    return map;
  }, [scheduleBlocks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = tasks.filter((task) => {
      if (selectedListId !== 'all' && task.listId !== selectedListId) {
        return false;
      }
      if (statusFilter === 'active' && task.status === 'completed') {
        return false;
      }
      if (statusFilter === 'completed' && task.status !== 'completed') {
        return false;
      }
      if (q) {
        const matchTitle = task.title.toLowerCase().includes(q);
        const matchNotes = task.notes?.toLowerCase().includes(q);
        const matchList = task.listTitle.toLowerCase().includes(q);
        if (!matchTitle && !matchNotes && !matchList) {
          return false;
        }
      }
      return true;
    });

    if (sortMode === 'title') {
      return [...matches].sort((a, b) => a.title.localeCompare(b.title));
    }

    if (sortMode === 'due') {
      return [...matches].sort((a, b) => {
        const aDue = a.due ? a.due.slice(0, 10) : '';
        const bDue = b.due ? b.due.slice(0, 10) : '';
        if (aDue && bDue) {
          if (aDue !== bDue) return aDue.localeCompare(bDue);
          return a.title.localeCompare(b.title);
        }
        if (aDue && !bDue) return -1;
        if (!aDue && bDue) return 1;
        return a.title.localeCompare(b.title);
      });
    }

    return matches;
  }, [tasks, selectedListId, statusFilter, searchQuery, sortMode]);

  const activeCountInScope = useMemo(() => {
    return tasks.filter(
      (t) =>
        (selectedListId === 'all' || t.listId === selectedListId) &&
        t.status === 'needsAction'
    ).length;
  }, [tasks, selectedListId]);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, task: GoogleTask) => {
    const payload: DragPayload = {
      kind: 'sidebar-task',
      taskId: task.id,
      listId: task.listId,
      durationMinutes: 60,
    };
    e.dataTransfer.setData('application/json', JSON.stringify(payload));
    e.dataTransfer.setData('text/plain', task.title);
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  return (
    <aside className="w-full lg:w-[350px] xl:w-[370px] shrink-0 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden lg:h-[calc(100vh-6.5rem)]">
      {/* Sidebar Header */}
      <div className="px-5 pt-5 pb-4 border-b border-slate-200 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Google Task Lists
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {activeCountInScope} open task{activeCountInScope === 1 ? '' : 's'} · Drag onto schedule
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewTask}
            disabled={lists.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        </div>

        {/* Inline Quick-Add Bar */}
        <form onSubmit={handleQuickAddSubmit} className="relative flex items-center gap-1.5">
          <input
            type="text"
            value={quickAddTitle}
            onChange={(e) => setQuickAddTitle(e.target.value)}
            disabled={!quickAddTargetList}
            placeholder={
              quickAddTargetList
                ? `Quick add to ${quickAddTargetList.title}…`
                : 'Quick add a task…'
            }
            aria-label="Quick add task"
            className="flex-1 min-w-0 pl-3 pr-9 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={!quickAddTitle.trim() || !quickAddTargetList}
            aria-label="Add task"
            title="Review and add task (Enter)"
            className="absolute right-1.5 p-1.5 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* List Selector with Color Swatches */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 workspace-scroll">
          <button
            type="button"
            onClick={() => onSelectListId('all')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedListId === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          >
            All Lists
          </button>
          {lists.map((list) => {
            const theme = listColorMap.get(list.id) || DEFAULT_LIST_COLOR;
            return (
              <button
                key={list.id}
                type="button"
                onClick={() => onSelectListId(list.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 max-w-[148px] ${
                  selectedListId === list.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
                title={list.title}
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-xs shrink-0 ${theme.swatchClass}`}
                />
                <span className="truncate">{list.title}</span>
              </button>
            );
          })}
        </div>

        {/* Search, Sort & Status Segmented Filter */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter tasks… (/)"
                aria-label="Filter Google Tasks"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="relative shrink-0">
              <ArrowUpDown className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as TaskSortMode)}
                aria-label="Sort tasks by"
                className="pl-7 pr-2 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
              >
                <option value="due">Due date</option>
                <option value="order">List order</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['active', 'completed', 'all'] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'active'
                  ? 'Incomplete'
                  : status === 'completed'
                  ? 'Completed'
                  : 'All'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Task List Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 workspace-scroll">
        {isLoading ? (
          <div className="space-y-2" aria-label="Loading Google Tasks">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="border border-slate-200 rounded-lg p-3 bg-white animate-pulse"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded bg-slate-200 mt-0.5 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 bg-slate-200 rounded w-3/4" />
                    <div className="h-2.5 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-4 border border-red-200 bg-red-50 rounded-lg text-center space-y-3">
            <AlertCircle className="w-5 h-5 text-red-600 mx-auto" />
            <p className="text-xs text-red-800 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Sync</span>
            </button>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">
              {searchQuery
                ? 'No matching tasks found'
                : statusFilter === 'completed'
                ? 'No completed tasks yet'
                : 'Your task list is clear'}
            </p>
            <p className="text-xs text-slate-500 max-w-[240px] mx-auto leading-relaxed">
              {searchQuery
                ? 'Try clearing your filter or switching task lists.'
                : 'Add a task to Google Tasks and drag it onto today’s hourly timeline.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
              >
                Clear Filter
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenNewTask}
                disabled={lists.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Task</span>
              </button>
            )}
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const dueInfo = formatDueLabel(task.due);
            const scheduledStart = scheduledMap.get(task.id);
            const isScheduled = scheduledStart !== undefined;
            const theme = listColorMap.get(task.listId) || DEFAULT_LIST_COLOR;

            return (
              <div
                key={`${task.listId}:${task.id}`}
                draggable
                onDragStart={(e) => handleDragStart(e, task)}
                className={`group border rounded-lg p-3 transition-colors cursor-grab active:cursor-grabbing ${
                  isScheduled
                    ? `${theme.sidebarHighlightBgClass} ${theme.sidebarHighlightBorderClass}`
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onRequestToggleTask(task)}
                    aria-label={
                      isCompleted
                        ? `Mark "${task.title}" incomplete`
                        : `Mark "${task.title}" completed`
                    }
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      isCompleted
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : `bg-white ${theme.blockCheckBorderClass}`
                    }`}
                  >
                    {isCompleted && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-sm font-medium leading-snug break-words ${
                          isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      <GripVertical
                        className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    </div>

                    {task.notes && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {task.notes}
                      </p>
                    )}

                    {/* Zero-pill clean unboxed metadata row */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-xs shrink-0 ${theme.swatchClass}`}
                        />
                        <span className="truncate max-w-[110px]">{task.listTitle}</span>
                      </span>
                      {(dueInfo || isScheduled) && (
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                      )}

                      {dueInfo && (
                        <>
                          <span
                            className={
                              dueInfo.state === 'overdue'
                                ? 'text-red-600 font-medium'
                                : dueInfo.state === 'today'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {dueInfo.label}
                          </span>
                          {isScheduled && (
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                          )}
                        </>
                      )}

                      {isScheduled && (
                        <span
                          className={`inline-flex items-center gap-1 font-medium font-mono tabular-nums ${theme.sidebarTextAccentClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{formatMinutesTo12h(scheduledStart)}</span>
                        </span>
                      )}
                    </div>

                    {/* Action Row (visible on hover/focus) */}
                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onQuickScheduleTask(task)}
                        className={`inline-flex items-center gap-1 text-[11px] font-medium hover:underline underline-offset-2 whitespace-nowrap ${theme.sidebarTextAccentClass}`}
                      >
                        <CalendarPlus className="w-3 h-3" />
                        <span>{isScheduled ? 'Schedule Again' : 'Add to Schedule'}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenEditTask(task)}
                          aria-label={`Edit "${task.title}"`}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteTask(task)}
                          aria-label={`Delete "${task.title}"`}
                          className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
