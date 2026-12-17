import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, PlusCircle, Pencil, Trash2, X } from 'lucide-react';
import { PendingGoogleTaskMutation } from '../types/planner';
import { formatMinutesTo12h } from '../utils/timeUtils';

interface ConfirmActionModalProps {
  pending: PendingGoogleTaskMutation | null;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  pending,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!pending) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pending, isSubmitting, onCancel]);

  if (!pending) return null;

  let title = '';
  let description = '';
  let confirmLabel = 'Confirm';
  let isDestructive = false;
  let Icon = CheckCircle2;
  let details: Array<{ label: string; value: string }> = [];

  if (pending.type === 'toggleStatus') {
    const completing = pending.nextStatus === 'completed';
    title = completing
      ? 'Mark task as completed in Google Tasks?'
      : 'Reopen task in Google Tasks?';
    description = completing
      ? `This will mark "${pending.task.title}" as completed in your Google Tasks account.`
      : `This will change "${pending.task.title}" back to incomplete in your Google Tasks account.`;
    confirmLabel = completing ? 'Mark Completed' : 'Mark Incomplete';
    Icon = CheckCircle2;
    details = [
      { label: 'Task', value: pending.task.title },
      { label: 'List', value: pending.task.listTitle },
      { label: 'New status', value: completing ? 'Completed' : 'Needs action' },
    ];
  } else if (pending.type === 'createTask') {
    title = 'Create new task in Google Tasks?';
    description = `This will add a new task to your "${pending.listTitle}" list in Google Tasks.`;
    confirmLabel = 'Create Task';
    Icon = PlusCircle;
    details = [
      { label: 'Title', value: pending.title },
      { label: 'List', value: pending.listTitle },
    ];
    if (pending.due) {
      details.push({ label: 'Due date', value: pending.due });
    }
    if (pending.autoScheduleStartMinutes !== undefined) {
      details.push({
        label: 'Schedule slot',
        value: `${formatMinutesTo12h(pending.autoScheduleStartMinutes)} (30m)`,
      });
    }
  } else if (pending.type === 'updateTask') {
    title = 'Update task in Google Tasks?';
    description = `This will overwrite the existing task details in your "${pending.task.listTitle}" list.`;
    confirmLabel = 'Save Changes';
    Icon = Pencil;
    details = [
      { label: 'Current title', value: pending.task.title },
      { label: 'Updated title', value: pending.title },
      { label: 'List', value: pending.task.listTitle },
    ];
    if (pending.due) {
      details.push({ label: 'Due date', value: pending.due });
    }
  } else if (pending.type === 'deleteTask') {
    title = 'Delete task from Google Tasks?';
    description = `Are you sure you want to permanently delete "${pending.task.title}" from your Google Tasks list "${pending.task.listTitle}"? This action cannot be undone.`;
    confirmLabel = 'Delete Task';
    isDestructive = true;
    Icon = Trash2;
    details = [
      { label: 'Task', value: pending.task.title },
      { label: 'List', value: pending.task.listTitle },
    ];
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDestructive
                  ? 'bg-red-50 text-red-600'
                  : 'bg-blue-50 text-blue-600'
              }`}
            >
              {isDestructive ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Icon className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2
                id="confirm-modal-title"
                className="font-display text-lg font-semibold text-slate-900"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-y border-slate-200 space-y-2">
          {details.map((item) => (
            <div
              key={item.label}
              className="flex items-baseline justify-between gap-4 text-xs"
            >
              <span className="text-slate-500 shrink-0">{item.label}</span>
              <span className="font-medium text-slate-900 text-right truncate">
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {error && (
          <div className="mx-6 mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="px-6 py-4 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              isDestructive
                ? 'bg-red-600 hover:bg-red-700 disabled:bg-red-400'
                : 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400'
            }`}
          >
            {isSubmitting ? 'Syncing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
