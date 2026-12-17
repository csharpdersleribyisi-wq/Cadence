import { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { LogOut, RefreshCw } from 'lucide-react';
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
  TimeBlock,
} from './types/planner';
import {
  END_HOUR,
  START_HOUR,
  getTodayDateKey,
  loadScheduleForDate,
  saveScheduleForDate,
  shiftDateKey,
} from './utils/timeUtils';
import { SignedOutLanding } from './components/SignedOutLanding';
import { TaskSidebar } from './components/TaskSidebar';
import { HourlySchedule } from './components/HourlySchedule';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { TaskFormModal } from './components/TaskFormModal';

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

  // Modal & Mutation Confirmation State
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

  const [pendingMutation, setPendingMutation] =
    useState<PendingGoogleTaskMutation | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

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
    if (!user?.uid) {
      setBlocks([]);
      return;
    }
    setBlocks(loadScheduleForDate(user.uid, dateKey));
  }, [user?.uid, dateKey]);

  const updateBlocks = useCallback(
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
    setNeedsAuth(true);
    setAuthNotice(null);
  };

  // Lookup maps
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

  // Schedule Handlers (local planning state)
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

      updateBlocks((prev) => [
        ...prev,
        {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          taskId,
          listId,
          dateKey,
          startMinutes: clampedStart,
          durationMinutes: Math.max(15, clampedDuration),
        },
      ]);
    },
    [dateKey, updateBlocks]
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
      updateBlocks((prev) =>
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
    [updateBlocks]
  );

  const handleResizeBlock = useCallback(
    (blockId: string, nextDurationMinutes: number) => {
      updateBlocks((prev) =>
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
    [updateBlocks]
  );

  const handleRemoveBlock = useCallback(
    (blockId: string) => {
      updateBlocks((prev) => prev.filter((b) => b.id !== blockId));
    },
    [updateBlocks]
  );

  const handleClearCompletedBlocks = useCallback(() => {
    updateBlocks((prev) =>
      prev.filter((b) => {
        const task = taskLookup.get(`${b.listId}:${b.taskId}`);
        return task?.status !== 'completed';
      })
    );
  }, [taskLookup, updateBlocks]);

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
        updateBlocks((prev) =>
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
          selectedListId={selectedListId}
          onSelectListId={setSelectedListId}
          scheduleBlocks={blocks}
          isLoading={isLoadingTasks}
          error={tasksError}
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
          unscheduledActiveTasks={unscheduledActiveTasks}
          onScheduleTaskAt={handleScheduleTaskAt}
          onMoveBlock={handleMoveBlock}
          onResizeBlock={handleResizeBlock}
          onRemoveBlock={handleRemoveBlock}
          onClearCompletedBlocks={handleClearCompletedBlocks}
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
