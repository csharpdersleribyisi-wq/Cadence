import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { GoogleTask, GoogleTaskList, PendingGoogleTaskMutation } from '../types/planner';
import { formatMinutesTo12h } from '../utils/timeUtils';

interface TaskFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  lists: GoogleTaskList[];
  defaultListId: string;
  editingTask: GoogleTask | null;
  autoScheduleStartMinutes?: number;
  onClose: () => void;
  onSubmitMutation: (mutation: PendingGoogleTaskMutation) => void;
}

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  mode,
  lists,
  defaultListId,
  editingTask,
  autoScheduleStartMinutes,
  onClose,
  onSubmitMutation,
}) => {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [due, setDue] = useState('');
  const [selectedListId, setSelectedListId] = useState(defaultListId);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    if (mode === 'edit' && editingTask) {
      setTitle(editingTask.title);
      setNotes(editingTask.notes || '');
      setDue(editingTask.due ? editingTask.due.slice(0, 10) : '');
      setSelectedListId(editingTask.listId);
    } else {
      setTitle('');
      setNotes('');
      setDue('');
      setSelectedListId(defaultListId || lists[0]?.id || '');
    }
  }, [isOpen, mode, editingTask, defaultListId, lists]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError('Please enter a task title.');
      return;
    }

    if (mode === 'edit' && editingTask) {
      onSubmitMutation({
        type: 'updateTask',
        task: editingTask,
        title: trimmed,
        notes: notes.trim() || undefined,
        due: due || undefined,
      });
      onClose();
      return;
    }

    const targetList = lists.find((l) => l.id === selectedListId) || lists[0];
    if (!targetList) {
      setValidationError('No Google Task list is available.');
      return;
    }

    onSubmitMutation({
      type: 'createTask',
      listId: targetList.id,
      listTitle: targetList.title,
      title: trimmed,
      notes: notes.trim() || undefined,
      due: due || undefined,
      autoScheduleStartMinutes,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-form-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="task-form-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              {mode === 'edit' ? 'Edit Google Task' : 'New Google Task'}
            </h2>
            {autoScheduleStartMinutes !== undefined && mode === 'create' && (
              <p className="text-xs text-blue-700 mt-0.5">
                Will also schedule at {formatMinutesTo12h(autoScheduleStartMinutes)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="task-title-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Task Title
            </label>
            <input
              id="task-title-input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="e.g., Draft Q4 architecture review"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="task-list-select"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Task List
              </label>
              <select
                id="task-list-select"
                value={selectedListId}
                disabled={mode === 'edit'}
                onChange={(e) => setSelectedListId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
              >
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Due Date
              </label>
              <input
                id="task-due-input"
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="task-notes-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes (optional)
            </label>
            <textarea
              id="task-notes-input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Context, links, or checklist details"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>

          {validationError && (
            <p className="text-xs text-red-600">{validationError}</p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              {mode === 'edit' ? 'Review Changes' : 'Review & Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
