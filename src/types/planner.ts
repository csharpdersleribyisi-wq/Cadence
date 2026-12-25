export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
}

export interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  completed?: string;
  updated?: string;
  position?: string;
  parent?: string;
  listId: string;
  listTitle: string;
}

export interface TimeBlock {
  id: string;
  taskId: string;
  listId: string;
  dateKey: string; // YYYY-MM-DD
  startMinutes: number; // Minutes from midnight, e.g., 540 = 09:00
  durationMinutes: number; // e.g., 30, 60, 90
}

export type PendingGoogleTaskMutation =
  | {
      type: 'toggleStatus';
      task: GoogleTask;
      nextStatus: 'completed' | 'needsAction';
    }
  | {
      type: 'createTask';
      listId: string;
      listTitle: string;
      title: string;
      notes?: string;
      due?: string;
      autoScheduleStartMinutes?: number;
    }
  | {
      type: 'updateTask';
      task: GoogleTask;
      title: string;
      notes?: string;
      due?: string;
    }
  | {
      type: 'deleteTask';
      task: GoogleTask;
    };

export interface DragPayload {
  kind: 'sidebar-task' | 'schedule-block';
  taskId: string;
  listId: string;
  blockId?: string;
  durationMinutes?: number;
}

export type TaskSortMode = 'due' | 'order' | 'title';

export interface ScheduleHistoryEntry {
  label: string;
  before: Record<string, TimeBlock[]>;
  after: Record<string, TimeBlock[]>;
}

export interface ToastNotification {
  id: number;
  message: string;
  canUndo?: boolean;
}
