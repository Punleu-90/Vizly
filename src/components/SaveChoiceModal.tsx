import { X } from 'lucide-react';

interface SaveChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOverwrite: () => void;
  onCreateNew: () => void;
  onDiscard?: () => void;
  title?: string;
  description?: string;
}

export default function SaveChoiceModal({
  isOpen,
  onClose,
  onOverwrite,
  onCreateNew,
  onDiscard,
  title = 'Save Dataset',
  description = 'Choose how you want to save your dataset changes.',
}: SaveChoiceModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-gray-900 dark:text-white text-lg font-semibold">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {description}
          </p>

          <button
            onClick={onOverwrite}
            className="w-full text-left px-4 py-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <div className="text-sm font-semibold text-gray-900 dark:text-white">
              Overwrite
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Replace the current dataset with the latest changes.
            </div>
          </button>

          <button
            onClick={onCreateNew}
            className="w-full text-left px-4 py-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <div className="text-sm font-semibold text-gray-900 dark:text-white">
              Create New
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Save this as a new independent dataset with a new title.
            </div>
          </button>

          {onDiscard && (
            <button
              onClick={onDiscard}
              className="w-full text-left px-4 py-4 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            >
              <div className="text-sm font-semibold text-red-600 dark:text-red-400">
                Leave without saving
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Discard current unsaved session changes and continue.
              </div>
            </button>
          )}
        </div>

        <div className="flex items-center justify-end px-6 pb-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}