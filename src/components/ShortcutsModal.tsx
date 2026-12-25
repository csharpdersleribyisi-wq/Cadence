import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  heading: string;
  items: Array<{ keys: string[]; description: string }>;
}> = [
  {
    heading: 'Navigation & Tasks',
    items: [
      { keys: ['T'], description: 'Jump to today' },
      { keys: ['['], description: 'Go to previous day' },
      { keys: [']'], description: 'Go to next day' },
      { keys: ['N'], description: 'Create a new Google Task' },
      { keys: ['/'], description: 'Focus task list search' },
      { keys: ['?'], description: 'Toggle this shortcuts guide' },
    ],
  },
  {
    heading: 'Schedule Undo & Redo',
    items: [
      { keys: ['Ctrl / ⌘', 'Z'], description: 'Undo last schedule change' },
      { keys: ['Ctrl / ⌘', 'Shift', 'Z'], description: 'Redo schedule change' },
    ],
  },
  {
    heading: 'Selected Time Block',
    items: [
      { keys: ['↑', '↓'], description: 'Move block earlier or later by 30m' },
      { keys: ['Shift', '↑ / ↓'], description: 'Shorten or extend block by 15m' },
      { keys: ['Delete'], description: 'Unschedule selected block' },
      { keys: ['Esc'], description: 'Deselect block or close modal' },
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-blue-600" />
            <h2
              id="shortcuts-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Close keyboard shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.heading}>
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {group.heading}
              </h3>
              <div className="space-y-2">
                {group.items.map((item) => (
                  <div
                    key={item.description}
                    className="flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-slate-700">{item.description}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
