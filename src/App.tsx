import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, RefreshCw, Undo2, X } from 'lucide-react';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import {
  ApiAuthError,
  createGoogleTask,
  deleteGoogleTask,
  fetchAllListsAndTasks,
  patchTaskStatus,
  updateGoogleTask,
} from './services/googleTasks';
import {
  GoogleTask,
  GoogleTaskList,
  PendingGoogleTaskMutation,
  ScheduleHistoryEntry,
  TimeBlock,
  ToastNotification,
} from './types/planner';
import {
  END_HOUR,
  START_HOUR,
  formatReadableDate,
  getTodayDateKey,
  loadScheduleForDate,
  saveScheduleForDate,
  shiftDateKey,
} from './utils/timeUtils';
import { buildListColorMap } from './utils/listColors';
import { SignedOutLanding } from './components/SignedOutLanding';
import { TaskSidebar } from './components/TaskSidebar';
import { HourlySchedule } from './components/HourlySchedule';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { TaskFormModal } from './components/TaskFormModal';
import { ShortcutsModal } from './components/ShortcutsModal';

const MAX_HISTORY = 40;

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Google Tasks State
  const [lists, setLists] = useState<GoogleTaskList[]>([]);
  const [tasks, setTasks] = useState<GoogleTask[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('all');
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);

  // Daily Schedule State
  const [dateKey, setDateKey] = useState<string>(() => getTodayDateKey());
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  // Schedule Undo / Redo & Toast State
  const [undoStack, setUndoStack] = useState<ScheduleHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<ScheduleHistoryEntry[]>([]);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  // Modals & Mutation Confirmation State
  const [taskModalState, setTaskModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit';
    editingTask: GoogleTask | null;
    autoScheduleStartMinutes?: number;
  }>({
    isOpen: false,
    mode: 'create',
    editingTask: null,
  });

  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [pendingMutation, setPendingMutation] =
    useState<PendingGoogleTaskMutation | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      'Your Google session expired. Please sign in again to continue syncing Google Tasks.'
    );
  }, []);

  const syncGoogleTasks = useCallback(
    async (activeToken: string) => {
      setIsLoadingTasks(true);
      setTasksError(null);
      try {
        const result = await fetchAllListsAndTasks(activeToken);
        setLists(result.lists);
        setTasks(result.tasks);
      } catch (err) {
        if (err instanceof ApiAuthError) {
          handleAuthExpired();
        } else {
          setTasksError(
            err instanceof Error
              ? err.message
              : 'Unable to load Google Tasks right now.'
          );
        }
      } finally {
        setIsLoadingTasks(false);
      }
    },
    [handleAuthExpired]
  );

  // Load tasks when token becomes available
  useEffect(() => {
    if (!needsAuth && token) {
      syncGoogleTasks(token);
    }
  }, [needsAuth, token, syncGoogleTasks]);

  // Load day's schedule blocks from localStorage when user or date changes
  useEffect(() => {
    setSelectedBlockId(null);
    if (!user?.uid) {
      setBlocks([]);
      return;
    }
    setBlocks(loadScheduleForDate(user.uid, dateKey));
  }, [user?.uid, dateKey]);

  // Auto-dismiss toast after 5 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message: string, canUndo = false) => {
    setToast({ id: Date.now(), message, canUndo });
  }, []);

  const commitScheduleEntry = useCallback(
    (entry: ScheduleHistoryEntry, notifyMessage?: string) => {
      if (!user?.uid) return;
      for (const [key, dayBlocks] of Object.entries(entry.after)) {
        saveScheduleForDate(user.uid, key, dayBlocks);
        if (key === dateKey) {
          setBlocks(dayBlocks);
        }
      }
      setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), entry]);
      setRedoStack([]);
      if (notifyMessage) {
        showToast(notifyMessage, true);
      }
    },
    [user?.uid, dateKey, showToast]
  );

  const handleUndo = useCallback(() => {
    if (!user?.uid || undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1];
    for (const [key, dayBlocks] of Object.entries(entry.before)) {
      saveScheduleForDate(user.uid, key, dayBlocks);
      if (key === dateKey) {
        setBlocks(dayBlocks);
      }
    }
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, entry]);
    showToast(`Undid: ${entry.label}`, false);
  }, [user?.uid, undoStack, dateKey, showToast]);

  const handleRedo = useCallback(() => {
    if (!user?.uid || redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1];
    for (const [key, dayBlocks] of Object.entries(entry.after)) {
      saveScheduleForDate(user.uid, key, dayBlocks);
      if (key === dateKey) {
        setBlocks(dayBlocks);
      }
    }
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    showToast(`Redid: ${entry.label}`, true);
  }, [user?.uid, redoStack, dateKey, showToast]);

  // Direct local update without history (used during live drag-resize preview)
  const updateBlocksDirect = useCallback(
    (updater: (prev: TimeBlock[]) => TimeBlock[]) => {
      setBlocks((prev) => {
        const next = updater(prev);
        if (user?.uid) {
          saveScheduleForDate(user.uid, dateKey, next);
        }
        return next;
      });
    },
    [user?.uid, dateKey]
  );

  // History-tracked update for single-day changes
  const updateCurrentDayWithHistory = useCallback(
    (
      label: string,
      updater: (prev: TimeBlock[]) => TimeBlock[],
      notifyMessage?: string
    ) => {
      const beforeBlocks = blocks;
      const afterBlocks = updater(beforeBlocks);
      if (JSON.stringify(beforeBlocks) === JSON.stringify(afterBlocks)) return;
      commitScheduleEntry(
        {
          label,
          before: { [dateKey]: beforeBlocks },
          after: { [dateKey]: afterBlocks },
        },
        notifyMessage
      );
    },
    [blocks, dateKey, commitScheduleEntry]
  );

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error('Login failed:', err);
      setAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setLists([]);
    setTasks([]);
    setBlocks([]);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedBlockId(null);
    setNeedsAuth(true);
    setAuthNotice(null);
  };

  // Lookup maps
  const listColorMap = useMemo(() => buildListColorMap(lists), [lists]);

  const taskLookup = useMemo(() => {
    const map = new Map<string, GoogleTask>();
    for (const task of tasks) {
      map.set(`${task.listId}:${task.id}`, task);
    }
    return map;
  }, [tasks]);

  const unscheduledActiveTasks = useMemo(() => {
    const scheduledTaskIds = new Set(blocks.map((b) => b.taskId));
    return tasks.filter(
      (t) => t.status === 'needsAction' && !scheduledTaskIds.has(t.id)
    );
  }, [tasks, blocks]);

  // Schedule Handlers
  const handleScheduleTaskAt = useCallback(
    (
      taskId: string,
      listId: string,
      startMinutes: number,
      durationMinutes = 60
    ) => {
      const clampedStart = Math.max(
        START_HOUR * 60,
        Math.min(END_HOUR * 60 - 30, startMinutes)
      );
      const clampedDuration = Math.min(
        durationMinutes,
        END_HOUR * 60 - clampedStart
      );

      const newBlock: TimeBlock = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        taskId,
        listId,
        dateKey,
        startMinutes: clampedStart,
        durationMinutes: Math.max(15, clampedDuration),
      };

      updateCurrentDayWithHistory('Schedule task', (prev) => [...prev, newBlock]);
      setSelectedBlockId(newBlock.id);
    },
    [dateKey, updateCurrentDayWithHistory]
  );

  const handleQuickScheduleTask = useCallback(
    (task: GoogleTask) => {
      const todayKey = getTodayDateKey();
      let candidateStart = 9 * 60;
      if (dateKey === todayKey) {
        const now = new Date();
        const roundedNow =
          Math.ceil((now.getHours() * 60 + now.getMinutes()) / 30) * 30;
        candidateStart = Math.max(START_HOUR * 60, Math.min(20 * 60, roundedNow));
      }

      // Find next open 60-minute gap starting from candidateStart
      for (
        let slot = candidateStart;
        slot <= END_HOUR * 60 - 60;
        slot += 30
      ) {
        const overlaps = blocks.some(
          (b) => slot < b.startMinutes + b.durationMinutes && slot + 60 > b.startMinutes
        );
        if (!overlaps) {
          candidateStart = slot;
          break;
        }
      }

      handleScheduleTaskAt(task.id, task.listId, candidateStart, 60);
    },
    [blocks, dateKey, handleScheduleTaskAt]
  );

  const handleMoveBlock = useCallback(
    (blockId: string, nextStartMinutes: number) => {
      updateCurrentDayWithHistory('Move block', (prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          const clampedStart = Math.max(
            START_HOUR * 60,
            Math.min(END_HOUR * 60 - b.durationMinutes, nextStartMinutes)
          );
          return { ...b, startMinutes: clampedStart };
        })
      );
    },
    [updateCurrentDayWithHistory]
  );

  const handleResizeBlock = useCallback(
    (blockId: string, nextDurationMinutes: number) => {
      updateCurrentDayWithHistory('Resize block', (prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          const maxDur = END_HOUR * 60 - b.startMinutes;
          return {
            ...b,
            durationMinutes: Math.max(15, Math.min(maxDur, nextDurationMinutes)),
          };
        })
      );
    },
    [updateCurrentDayWithHistory]
  );

  const handleResizeBlockPreview = useCallback(
    (blockId: string, nextDurationMinutes: number) => {
      updateBlocksDirect((prev) =>
        prev.map((b) => {
          if (b.id !== blockId) return b;
          const maxDur = END_HOUR * 60 - b.startMinutes;
          return {
            ...b,
            durationMinutes: Math.max(15, Math.min(maxDur, nextDurationMinutes)),
          };
        })
      );
    },
    [updateBlocksDirect]
  );

  const handleResizeBlockCommit = useCallback(
    (blockId: string, initialDuration: number, finalDuration: number) => {
      if (initialDuration === finalDuration) return;
      const beforeBlocks = blocks.map((b) =>
        b.id === blockId ? { ...b, durationMinutes: initialDuration } : b
      );
      const afterBlocks = blocks.map((b) =>
        b.id === blockId ? { ...b, durationMinutes: finalDuration } : b
      );
      commitScheduleEntry({
        label: 'Resize block',
        before: { [dateKey]: beforeBlocks },
        after: { [dateKey]: afterBlocks },
      });
    },
    [blocks, dateKey, commitScheduleEntry]
  );

  const handleRemoveBlock = useCallback(
    (blockId: string) => {
      if (selectedBlockId === blockId) {
        setSelectedBlockId(null);
      }
      updateCurrentDayWithHistory(
        'Unschedule block',
        (prev) => prev.filter((b) => b.id !== blockId),
        'Removed block from schedule'
      );
    },
    [selectedBlockId, updateCurrentDayWithHistory]
  );

  const handleClearCompletedBlocks = useCallback(() => {
    setSelectedBlockId(null);
    updateCurrentDayWithHistory(
      'Clear completed blocks',
      (prev) =>
        prev.filter((b) => {
          const task = taskLookup.get(`${b.listId}:${b.taskId}`);
          return task?.status !== 'completed';
        }),
      'Cleared completed blocks from schedule'
    );
  }, [taskLookup, updateCurrentDayWithHistory]);

  const handleRolloverUnfinished = useCallback(() => {
    if (!user?.uid) return;
    const unfinished = blocks.filter((b) => {
      const task = taskLookup.get(`${b.listId}:${b.taskId}`);
      return task?.status !== 'completed';
    });
    if (unfinished.length === 0) return;

    const nextDateKey = shiftDateKey(dateKey, 1);
    const nextDayExisting = loadScheduleForDate(user.uid, nextDateKey);
    const remainingCurrentDay = blocks.filter((b) => {
      const task = taskLookup.get(`${b.listId}:${b.taskId}`);
      return task?.status === 'completed';
    });

    // Place rolled-over blocks on next day without duplicating identical slots
    const rolledBlocks: TimeBlock[] = unfinished.map((b) => ({
      ...b,
      dateKey: nextDateKey,
    }));
    const nextDayCombined = [...nextDayExisting, ...rolledBlocks];
    const nextReadable = formatReadableDate(nextDateKey);

    setSelectedBlockId(null);
    commitScheduleEntry(
      {
        label: `Roll over ${unfinished.length} block${unfinished.length === 1 ? '' : 's'}`,
        before: {
          [dateKey]: blocks,
          [nextDateKey]: nextDayExisting,
        },
        after: {
          [dateKey]: remainingCurrentDay,
          [nextDateKey]: nextDayCombined,
        },
      },
      `Moved ${unfinished.length} unfinished block${unfinished.length === 1 ? '' : 's'} to ${nextReadable.weekday}, ${nextReadable.monthDay}`
    );
  }, [user?.uid, blocks, taskLookup, dateKey, commitScheduleEntry]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (needsAuth || isCheckingAuth) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const isModalOpen =
        taskModalState.isOpen ||
        pendingMutation !== null ||
        isShortcutsOpen;

      // Undo / Redo works anytime modals aren't open and not typing in an input
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (isModalOpen) return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        if (isTypingTarget) return;
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (mod && e.key.toLowerCase() === 'y') {
        if (isTypingTarget) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isTypingTarget) return;

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setIsShortcutsOpen(true);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key.toLowerCase() === 't' && !mod) {
        e.preventDefault();
        setDateKey(getTodayDateKey());
        return;
      }

      if (e.key === '[') {
        e.preventDefault();
        setDateKey((prev) => shiftDateKey(prev, -1));
        return;
      }

      if (e.key === ']') {
        e.preventDefault();
        setDateKey((prev) => shiftDateKey(prev, 1));
        return;
      }

      if (e.key.toLowerCase() === 'n' && !mod && lists.length > 0) {
        e.preventDefault();
        setTaskModalState({
          isOpen: true,
          mode: 'create',
          editingTask: null,
        });
        return;
      }

      // Selected block shortcuts
      if (selectedBlockId) {
        const selected = blocks.find((b) => b.id === selectedBlockId);
        if (!selected) return;

        if (e.key === 'Escape') {
          e.preventDefault();
          setSelectedBlockId(null);
          return;
        }

        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          handleRemoveBlock(selected.id);
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (e.shiftKey) {
            handleResizeBlock(selected.id, Math.max(15, selected.durationMinutes - 15));
          } else {
            handleMoveBlock(selected.id, selected.startMinutes - 30);
          }
          return;
        }

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (e.shiftKey) {
            handleResizeBlock(
              selected.id,
              Math.min(END_HOUR * 60 - selected.startMinutes, selected.durationMinutes + 15)
            );
          } else {
            handleMoveBlock(selected.id, selected.startMinutes + 30);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    needsAuth,
    isCheckingAuth,
    taskModalState.isOpen,
    pendingMutation,
    isShortcutsOpen,
    lists.length,
    selectedBlockId,
    blocks,
    handleUndo,
    handleRedo,
    handleRemoveBlock,
    handleResizeBlock,
    handleMoveBlock,
  ]);

  // Execute confirmed Google Tasks API mutation
  const handleConfirmMutation = async () => {
    if (!pendingMutation || !token) return;
    setIsMutating(true);
    setMutationError(null);

    try {
      if (pendingMutation.type === 'toggleStatus') {
        const { task, nextStatus } = pendingMutation;
        await patchTaskStatus(token, task.listId, task.id, nextStatus);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id && t.listId === task.listId
              ? {
                  ...t,
                  status: nextStatus,
                  completed:
                    nextStatus === 'completed'
                      ? new Date().toISOString()
                      : undefined,
                }
              : t
          )
        );
      } else if (pendingMutation.type === 'createTask') {
        const created = await createGoogleTask(
          token,
          pendingMutation.listId,
          pendingMutation.listTitle,
          {
            title: pendingMutation.title,
            notes: pendingMutation.notes,
            due: pendingMutation.due,
          }
        );
        setTasks((prev) => [created, ...prev]);
        if (pendingMutation.autoScheduleStartMinutes !== undefined) {
          handleScheduleTaskAt(
            created.id,
            created.listId,
            pendingMutation.autoScheduleStartMinutes,
            60
          );
        }
      } else if (pendingMutation.type === 'updateTask') {
        const { task, title, notes, due } = pendingMutation;
        await updateGoogleTask(token, task.listId, task.id, {
          title,
          notes,
          due,
        });
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id && t.listId === task.listId
              ? {
                  ...t,
                  title,
                  notes,
                  due: due
                    ? new Date(`${due}T00:00:00.000Z`).toISOString()
                    : undefined,
                }
              : t
          )
        );
      } else if (pendingMutation.type === 'deleteTask') {
        const { task } = pendingMutation;
        await deleteGoogleTask(token, task.listId, task.id);
        setTasks((prev) =>
          prev.filter((t) => !(t.id === task.id && t.listId === task.listId))
        );
        updateBlocksDirect((prev) =>
          prev.filter((b) => !(b.taskId === task.id && b.listId === task.listId))
        );
      }

      setPendingMutation(null);
    } catch (err) {
      if (err instanceof ApiAuthError) {
        setPendingMutation(null);
        handleAuthExpired();
      } else {
        setMutationError(
          err instanceof Error
            ? err.message
            : 'Unable to update Google Tasks. Please try again.'
        );
      }
    } finally {
      setIsMutating(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          <span>Checking Google session…</span>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const defaultModalListId =
    selectedListId !== 'all' ? selectedListId : lists[0]?.id || '';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Cadence
          </span>

          {/* Zone 2: Concise single-line text links */}
          <nav
            aria-label="Workspace navigation"
            className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setDateKey(getTodayDateKey())}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                if (token) syncGoogleTasks(token);
              }}
              disabled={isLoadingTasks}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isLoadingTasks ? 'Syncing…' : 'Refresh Tasks'}
            </button>
            <button
              type="button"
              onClick={() =>
                setTaskModalState({
                  isOpen: true,
                  mode: 'create',
                  editingTask: null,
                })
              }
              disabled={lists.length === 0}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              New Task
            </button>
            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Shortcuts
            </button>
          </nav>

          {/* Zone 3: Single primary account action */}
          <div className="flex items-center gap-4 shrink-0">
            {user?.email && (
              <span className="hidden md:inline text-xs text-slate-500 max-w-[200px] truncate">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row gap-5">
        <TaskSidebar
          lists={lists}
          tasks={tasks}
          listColorMap={listColorMap}
          selectedListId={selectedListId}
          onSelectListId={setSelectedListId}
          scheduleBlocks={blocks}
          isLoading={isLoadingTasks}
          error={tasksError}
          searchInputRef={searchInputRef}
          onRetrySync={() => {
            if (token) syncGoogleTasks(token);
          }}
          onOpenNewTask={() =>
            setTaskModalState({
              isOpen: true,
              mode: 'create',
              editingTask: null,
            })
          }
          onQuickAddTask={(title, listId) => {
            const targetList = lists.find((l) => l.id === listId) || lists[0];
            if (!targetList) return;
            setMutationError(null);
            setPendingMutation({
              type: 'createTask',
              listId: targetList.id,
              listTitle: targetList.title,
              title,
            });
          }}
          onOpenEditTask={(task) =>
            setTaskModalState({
              isOpen: true,
              mode: 'edit',
              editingTask: task,
            })
          }
          onRequestDeleteTask={(task) => {
            setMutationError(null);
            setPendingMutation({ type: 'deleteTask', task });
          }}
          onRequestToggleTask={(task) => {
            setMutationError(null);
            setPendingMutation({
              type: 'toggleStatus',
              task,
              nextStatus:
                task.status === 'completed' ? 'needsAction' : 'completed',
            });
          }}
          onQuickScheduleTask={handleQuickScheduleTask}
        />

        <HourlySchedule
          dateKey={dateKey}
          onJumpToToday={() => setDateKey(getTodayDateKey())}
          onShiftDate={(delta) => setDateKey((prev) => shiftDateKey(prev, delta))}
          blocks={blocks}
          taskLookup={taskLookup}
          listColorMap={listColorMap}
          unscheduledActiveTasks={unscheduledActiveTasks}
          selectedBlockId={selectedBlockId}
          onSelectBlock={setSelectedBlockId}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          onScheduleTaskAt={handleScheduleTaskAt}
          onMoveBlock={handleMoveBlock}
          onResizeBlock={handleResizeBlock}
          onResizeBlockPreview={handleResizeBlockPreview}
          onResizeBlockCommit={handleResizeBlockCommit}
          onRemoveBlock={handleRemoveBlock}
          onClearCompletedBlocks={handleClearCompletedBlocks}
          onRolloverUnfinished={handleRolloverUnfinished}
          onRequestToggleTask={(task) => {
            setMutationError(null);
            setPendingMutation({
              type: 'toggleStatus',
              task,
              nextStatus:
                task.status === 'completed' ? 'needsAction' : 'completed',
            });
          }}
          onOpenNewTaskAtSlot={(startMinutes) =>
            setTaskModalState({
              isOpen: true,
              mode: 'create',
              editingTask: null,
              autoScheduleStartMinutes: startMinutes,
            })
          }
        />
      </main>

      {/* Subtle Bottom-Right Schedule Undo Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-3 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg"
        >
          <span>{toast.message}</span>
          {toast.canUndo && undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 font-semibold whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Keyboard Shortcuts Reference Modal */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Task Creation / Editing Form Modal */}
      <TaskFormModal
        isOpen={taskModalState.isOpen}
        mode={taskModalState.mode}
        lists={lists}
        defaultListId={defaultModalListId}
        editingTask={taskModalState.editingTask}
        autoScheduleStartMinutes={taskModalState.autoScheduleStartMinutes}
        onClose={() =>
          setTaskModalState({
            isOpen: false,
            mode: 'create',
            editingTask: null,
          })
        }
        onSubmitMutation={(mutation) => {
          setMutationError(null);
          setPendingMutation(mutation);
        }}
      />

      {/* Mandatory Confirmation Dialog Before Any Google Tasks Mutation */}
      <ConfirmActionModal
        pending={pendingMutation}
        isSubmitting={isMutating}
        error={mutationError}
        onCancel={() => {
          if (!isMutating) {
            setPendingMutation(null);
            setMutationError(null);
          }
        }}
        onConfirm={handleConfirmMutation}
      />
    </div>
  );
}
