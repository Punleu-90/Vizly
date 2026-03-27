import { AlertTriangle, CheckCircle, X, ArrowLeft, Play, Info } from 'lucide-react';

interface PreviewItem {
  operationId: string;
  operationName: string;
  category: string;
  impact: string;
  affectedColumns: string[];
  details: string;
  config?: any;
}

interface DataProcessingPreviewProps {
  onClose: () => void;
  onConfirm: () => void;
  onBack: () => void;
  darkMode: boolean;
  previewItems: PreviewItem[];
  totalRows: number;
}

export default function DataProcessingPreview({
  onClose,
  onConfirm,
  onBack,
  darkMode,
  previewItems,
  totalRows,
}: DataProcessingPreviewProps) {
  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800';
      case 'medium':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800';
      case 'low':
        return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800';
      case 'safe':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700';
    }
  };

  const getImpactLabel = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'High Impact - Modifies Dataset Grain';
      case 'medium':
        return 'Medium Impact - Reorganizes Data';
      case 'low':
        return 'Low Impact - Adds New Information';
      case 'safe':
        return 'Safe - Read-only Validation';
      default:
        return 'Standard Processing';
    }
  };

  const formatCategory = (category: string) => {
    if (!category) return '';
    return category.charAt(0).toUpperCase() + category.slice(1);
  };

  const visibleConfigEntries = (config: any) => {
    if (!config) return [];

    return Object.entries(config).filter(([key, value]) => {
      if (key === 'columns') return false;
      if (value === undefined || value === null || value === '') return false;
      return true;
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-200 dark:border-gray-700 overflow-hidden transition-all">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/20">
                <AlertTriangle className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Review Execution Plan</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Ready to process <span className="font-semibold text-blue-600 dark:text-blue-400">{totalRows.toLocaleString()} rows</span>
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            </button>
          </div>
        </div>

        {/* Summary Banner */}
        <div className="px-6 pt-4 bg-white dark:bg-gray-800">
          <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-xl p-4">
            <div className="flex items-start space-x-3">
              <Info className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="text-sm font-bold text-orange-900 dark:text-orange-200 mb-1">
                  Review Before Processing
                </h3>
                <p className="text-xs text-orange-700 dark:text-orange-300 leading-relaxed">
                  Please review the selected operation and its parameters before applying changes to your dataset.
                  This action will create a new dataset version and can be undone from history.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Preview List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 bg-white dark:bg-gray-800">
          <div className="space-y-4">
            {previewItems.map((item, index) => {
              const configEntries = visibleConfigEntries(item.config);

              return (
                <div
                  key={`${item.operationId}-${index}`}
                  className="bg-white dark:bg-gray-800 border-2 border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden shadow-sm hover:border-blue-200 dark:hover:border-blue-900 transition-colors"
                >
                  {/* Item Header */}
                  <div className="bg-gradient-to-r from-gray-50 to-white dark:from-gray-900/50 dark:to-gray-800 px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                        {index + 1}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                          {item.operationName}
                        </h4>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-widest font-semibold">
                          {formatCategory(item.category)}
                        </p>
                      </div>
                    </div>
                    <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-tighter ${getImpactColor(item.impact)}`}>
                      {getImpactLabel(item.impact)}
                    </div>
                  </div>

                  {/* Details */}
                  <div className="p-4 space-y-4">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 mb-1">Expected Action</p>
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                        {item.details}
                      </p>
                    </div>

                    {item.affectedColumns.length > 0 && (
                      <div>
                        <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 mb-2">Affected Columns</p>
                        <div className="flex flex-wrap gap-1.5">
                          {item.affectedColumns.map((col) => (
                            <span
                              key={col}
                              className="px-2 py-0.5 bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-md text-[11px] font-medium border border-blue-100 dark:border-blue-800"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {configEntries.length > 0 && (
                      <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-3 border border-gray-100 dark:border-gray-800">
                        <p className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 mb-2">Parameters</p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-4">
                          {configEntries.map(([key, value]) => (
                            <div key={key} className="space-y-0.5">
                              <p className="text-[10px] text-gray-500 dark:text-gray-400 capitalize">
                                {key.replace(/([A-Z])/g, ' $1')}
                              </p>
                              <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                                {String(value)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Status */}
                  <div className="px-4 py-2 bg-gray-50/50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 flex items-center text-[11px] text-gray-500 dark:text-gray-400">
                    <CheckCircle className="w-3 h-3 text-green-500 mr-2" />
                    Ready to process on {totalRows.toLocaleString()} rows
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="flex items-center space-x-2 px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Selection</span>
            </button>
            <div className="flex items-center space-x-3">
              <button
                onClick={onClose}
                className="px-5 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={onConfirm}
                className="flex items-center space-x-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Confirm & Run Process</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}