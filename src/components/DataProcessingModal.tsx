import { useMemo, useState } from 'react';
import {
  X,
  Sparkles,
  Eraser,
  Calculator,
  CheckCircle,
  AlertCircle,
  Play,
  Info,
  Settings2,
} from 'lucide-react';
import DataProcessingPreview from './DataProcessingPreview';

interface DataProcessingModalProps {
  onClose: () => void;
  onProcess: (operationId: string, config: any) => void;
  darkMode: boolean;
  columns: string[];
  totalRows: number;
}

type TabId = 'clean' | 'calculate';

interface OperationDef {
  id: string;
  name: string;
  description: string;
  needsColumns?: boolean;
  columnMode?: 'single' | 'multiple';
  needsConfig?: boolean;
}

export default function DataProcessingModal({
  onClose,
  onProcess,
  darkMode,
  columns,
  totalRows,
}: DataProcessingModalProps) {
  const [activeTab, setActiveTab] = useState<TabId>('clean');
  const [selectedOperation, setSelectedOperation] = useState<string | null>(null);
  const [expandedOperation, setExpandedOperation] = useState<string | null>(null);
  const [operationConfigs, setOperationConfigs] = useState<Record<string, any>>({});
  const [showPreview, setShowPreview] = useState(false);

  const tabs = [
    { id: 'clean' as const, label: 'Clean Data', icon: Eraser },
    { id: 'calculate' as const, label: 'Calculate', icon: Calculator },
  ];

  const cleanOperations: OperationDef[] = [
    {
      id: 'remove-duplicates',
      name: 'Remove Duplicate Rows',
      description: 'Remove rows with duplicate values across selected columns.',
      needsColumns: true,
      columnMode: 'multiple',
      needsConfig: true,
    },
    {
      id: 'trim-whitespace',
      name: 'Trim Whitespace',
      description: 'Remove leading and trailing spaces from text columns.',
      needsColumns: true,
      columnMode: 'multiple',
      needsConfig: false,
    },
    {
      id: 'fill-missing',
      name: 'Fill Missing Values',
      description: 'Auto-fill missing values using numeric/text-aware logic.',
      needsColumns: true,
      columnMode: 'multiple',
      needsConfig: true,
    },
    {
      id: 'normalize-text',
      name: 'Normalize Text',
      description: 'Standardize text casing and spacing.',
      needsColumns: true,
      columnMode: 'multiple',
      needsConfig: true,
    },
  ];

  const calculateOperations: OperationDef[] = [
    {
      id: 'add-column',
      name: 'Add Calculated Column',
      description: 'Create a new column from selected numeric columns.',
      needsColumns: true,
      columnMode: 'multiple',
      needsConfig: true,
    },
    {
      id: 'aggregate',
      name: 'Aggregate Data',
      description: 'Aggregate selected columns by a grouping column.',
      needsColumns: true,
      columnMode: 'multiple',
      needsConfig: true,
    },
    {
      id: 'percentage-change',
      name: 'Percentage Change',
      description: 'Create a new percentage change column from two columns.',
      needsColumns: false,
      needsConfig: true,
    },
  ];

  const getOperations = () => {
    switch (activeTab) {
      case 'clean':
        return cleanOperations;
      case 'calculate':
        return calculateOperations;
      default:
        return cleanOperations;
    }
  };

  const allOperations = useMemo(
    () => [...cleanOperations, ...calculateOperations],
    []
  );

  const getOperationById = (operationId: string | null) => {
    if (!operationId) return null;
    return allOperations.find((op) => op.id === operationId) || null;
  };

  const selectOperation = (operationId: string) => {
    const isSame = selectedOperation === operationId;

    if (isSame) {
      setSelectedOperation(null);
      setExpandedOperation(null);
      return;
    }

    setSelectedOperation(operationId);
    setExpandedOperation(operationId);

    if (!operationConfigs[operationId]) {
      const initialConfig: any = { columns: [] };

      switch (operationId) {
        case 'remove-duplicates':
          initialConfig.keep = 'first';
          break;

        case 'fill-missing':
          initialConfig.skew_threshold = 1;
          break;

        case 'normalize-text':
          initialConfig.case = 'lower';
          initialConfig.trim = true;
          initialConfig.collapseSpaces = true;
          initialConfig.removePunctuation = false;
          break;

        case 'add-column':
          initialConfig.newColumnName = '';
          initialConfig.method = 'sum';
          initialConfig.fillna = '';
          break;

        case 'aggregate':
          initialConfig.aggregationType = 'sum';
          initialConfig.groupByColumn = '';
          initialConfig.keepRows = false;
          break;

        case 'percentage-change':
          initialConfig.newColumnName = '';
          initialConfig.baseColumn = '';
          initialConfig.compareColumn = '';
          initialConfig.round = 2;
          initialConfig.absolute = false;
          initialConfig.fillna = '';
          break;
      }

      setOperationConfigs((prev) => ({
        ...prev,
        [operationId]: initialConfig,
      }));
    }
  };

  const updateConfig = (operationId: string, field: string, value: any) => {
    setOperationConfigs((prev) => ({
      ...prev,
      [operationId]: {
        ...prev[operationId],
        [field]: value,
      },
    }));
  };

  const toggleColumnForOperation = (
    operationId: string,
    column: string,
    columnMode: 'single' | 'multiple' | undefined
  ) => {
    setOperationConfigs((prev) => {
      const currentConfig = prev[operationId] || { columns: [] };
      const currentColumns = currentConfig.columns || [];

      let newColumns: string[] = [];

      if (columnMode === 'single') {
        newColumns = [column];
      } else {
        if (currentColumns.includes(column)) {
          newColumns = currentColumns.filter((c: string) => c !== column);
        } else {
          newColumns = [...currentColumns, column];
        }
      }

      return {
        ...prev,
        [operationId]: {
          ...currentConfig,
          columns: newColumns,
        },
      };
    });
  };

  const handleProcess = () => {
    if (!selectedOperation) {
      alert('Please select one operation');
      return;
    }

    const operation = getOperationById(selectedOperation);
    const config = operationConfigs[selectedOperation] || {};

    if (selectedOperation === 'add-column') {
      if (!config.newColumnName || config.newColumnName.trim() === '') {
        alert('Please enter a name for the new column');
        return;
      }
      if (!config.columns || config.columns.length === 0) {
        alert('Please select at least one source column');
        return;
      }
    } else if (selectedOperation === 'aggregate') {
      if (!config.groupByColumn) {
        alert('Please select a group-by column');
        return;
      }
      if (!config.columns || config.columns.length === 0) {
        alert('Please select at least one column to aggregate');
        return;
      }
    } else if (selectedOperation === 'percentage-change') {
      if (!config.newColumnName || config.newColumnName.trim() === '') {
        alert('Please enter a name for the percentage change column');
        return;
      }
      if (!config.baseColumn) {
        alert('Please select a base column');
        return;
      }
      if (!config.compareColumn) {
        alert('Please select a compare column');
        return;
      }
    } else if (operation?.needsColumns) {
      if (!config.columns || config.columns.length === 0) {
        alert(`Please select at least one column for "${operation.name}"`);
        return;
      }
    }

    setShowPreview(true);
  };

  const generatePreviewItems = () => {
    if (!selectedOperation) return [];

    const operation = getOperationById(selectedOperation);
    const config = operationConfigs[selectedOperation] || {};
    const affectedColumns = config.columns || [];

    let impact = 'medium';
    let details = operation?.description || 'Process data according to selected options.';

    switch (selectedOperation) {
      case 'remove-duplicates':
        impact = 'high';
        details = `Remove duplicate rows based on ${affectedColumns.join(', ')}. Keep mode: ${config.keep || 'first'}.`;
        break;

      case 'trim-whitespace':
        impact = 'medium';
        details = `Trim leading and trailing whitespace from ${affectedColumns.length} column(s): ${affectedColumns.join(', ')}.`;
        break;

      case 'fill-missing':
        impact = 'medium';
        details = `Fill missing values in ${affectedColumns.length} column(s) using automatic numeric/text-aware logic.`;
        break;

      case 'normalize-text':
        impact = 'medium';
        details = `Normalize text in ${affectedColumns.length} column(s) using case="${config.case}", trim=${String(config.trim)}, collapseSpaces=${String(config.collapseSpaces)}, removePunctuation=${String(config.removePunctuation)}.`;
        break;

      case 'add-column':
        impact = 'low';
        details = `Create new column "${config.newColumnName}" using method "${config.method}" from ${affectedColumns.join(', ')}.`;
        break;

      case 'aggregate':
        impact = config.keepRows ? 'medium' : 'high';
        details = `Aggregate ${affectedColumns.join(', ')} with "${config.aggregationType}" grouped by "${config.groupByColumn}".`;
        break;

      case 'percentage-change':
        impact = 'low';
        details = `Create new column "${config.newColumnName}" from percentage change between "${config.baseColumn}" and "${config.compareColumn}".`;
        break;
    }

    return [
      {
        operationId: selectedOperation,
        operationName: operation?.name || selectedOperation,
        category: activeTab,
        impact,
        affectedColumns:
          selectedOperation === 'percentage-change'
            ? [config.baseColumn, config.compareColumn].filter(Boolean)
            : affectedColumns,
        details,
        config,
      },
    ];
  };

  const handleConfirmProcess = () => {
    if (!selectedOperation) return;

    const config = operationConfigs[selectedOperation] || {};
    const cleanedConfig = { ...config };

    if (selectedOperation === 'add-column' || selectedOperation === 'percentage-change') {
      if (cleanedConfig.fillna === '') {
        delete cleanedConfig.fillna;
      } else if (cleanedConfig.fillna !== undefined) {
        const numeric = Number(cleanedConfig.fillna);
        cleanedConfig.fillna = Number.isNaN(numeric) ? cleanedConfig.fillna : numeric;
      }
    }

    if (selectedOperation === 'percentage-change' && cleanedConfig.round !== undefined) {
      cleanedConfig.round = Number(cleanedConfig.round);
    }

    if (selectedOperation === 'fill-missing' && cleanedConfig.skew_threshold !== undefined) {
      cleanedConfig.skew_threshold = Number(cleanedConfig.skew_threshold);
    }

    onProcess(selectedOperation, cleanedConfig);
    onClose();
  };

  const handleBackToEdit = () => {
    setShowPreview(false);
  };

  if (showPreview) {
    return (
      <DataProcessingPreview
        onClose={onClose}
        onConfirm={handleConfirmProcess}
        onBack={handleBackToEdit}
        darkMode={darkMode}
        previewItems={generatePreviewItems()}
        totalRows={totalRows}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col border border-gray-200 dark:border-gray-700">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-gray-900 dark:text-white">Data Processing Center</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Clean and calculate with backend-supported operations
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

        {/* Tabs */}
        <div className="px-6 pt-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex space-x-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSelectedOperation(null);
                    setExpandedOperation(null);
                  }}
                  className={`flex items-center space-x-2 px-4 py-3 rounded-t-lg transition-all ${
                    activeTab === tab.id
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Info Banner */}
        <div className="px-6 pt-4">
          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3 flex items-start space-x-3">
            <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-blue-900 dark:text-blue-200">
                Choose one operation, configure it, preview the impact, then process your dataset.
              </p>
            </div>
          </div>
        </div>

        {/* Operations List */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="space-y-3">
            {getOperations().map((operation) => {
              const isSelected = selectedOperation === operation.id;
              const isExpanded = expandedOperation === operation.id;
              const config = operationConfigs[operation.id] || {};
              const selectedColumns = config.columns || [];

              return (
                <div
                  key={operation.id}
                  className={`rounded-lg border-2 transition-all ${
                    isSelected
                      ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-950/30 shadow-md'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
                  }`}
                >
                  {/* Operation Header */}
                  <div
                    onClick={() => selectOperation(operation.id)}
                    className="p-4 cursor-pointer hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors rounded-t-lg"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4
                            className={`text-sm ${
                              isSelected
                                ? 'text-blue-900 dark:text-blue-200'
                                : 'text-gray-900 dark:text-white'
                            }`}
                          >
                            {operation.name}
                          </h4>
                          {operation.needsColumns && isSelected && selectedColumns.length > 0 && (
                            <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded-full">
                              {selectedColumns.length} column{selectedColumns.length !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs ${
                            isSelected
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-gray-500 dark:text-gray-400'
                          }`}
                        >
                          {operation.description}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2 ml-3">
                        {isSelected && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedOperation(isExpanded ? null : operation.id);
                            }}
                            className="p-1 hover:bg-blue-200 dark:hover:bg-blue-900 rounded transition-colors"
                          >
                            <Settings2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          </button>
                        )}
                        {isSelected && (
                          <CheckCircle className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Config */}
                  {isSelected && isExpanded && (
                    <div className="px-4 pb-4 border-t border-blue-200 dark:border-blue-800">
                      <div className="pt-3 space-y-4">
                        {/* remove-duplicates */}
                        {operation.id === 'remove-duplicates' && (
                          <div>
                            <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                              Keep duplicate rule
                            </label>
                            <select
                              value={config.keep || 'first'}
                              onChange={(e) => updateConfig(operation.id, 'keep', e.target.value)}
                              className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                              <option value="first">Keep first duplicate</option>
                              <option value="last">Keep last duplicate</option>
                              <option value="false">Remove all duplicates</option>
                            </select>
                          </div>
                        )}

                        {/* fill-missing */}
                        {operation.id === 'fill-missing' && (
                          <div>
                            <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                              Skew threshold
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              value={config.skew_threshold ?? 1}
                              onChange={(e) =>
                                updateConfig(operation.id, 'skew_threshold', e.target.value)
                              }
                              className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              Numeric columns use mean or median based on skew. Text columns use most frequent value.
                            </p>
                          </div>
                        )}

                        {/* normalize-text */}
                        {operation.id === 'normalize-text' && (
                          <div className="space-y-4">
                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Text case
                              </label>
                              <select
                                value={config.case || 'lower'}
                                onChange={(e) => updateConfig(operation.id, 'case', e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="lower">lower</option>
                                <option value="upper">UPPER</option>
                                <option value="title">Title Case</option>
                              </select>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <label className="flex items-center space-x-2 text-sm text-gray-700 dark:text-gray-300">
                                <input
                                  type="checkbox"
                                  checked={config.trim ?? true}
                                  onChange={(e) => updateConfig(operation.id, 'trim', e.target.checked)}
                                />
                                <span>Trim spaces</span>
                              </label>

                              <label className="flex items-center space-x-2 text-sm text-gray-700 dark:text-gray-300">
                                <input
                                  type="checkbox"
                                  checked={config.collapseSpaces ?? true}
                                  onChange={(e) =>
                                    updateConfig(operation.id, 'collapseSpaces', e.target.checked)
                                  }
                                />
                                <span>Collapse spaces</span>
                              </label>

                              <label className="flex items-center space-x-2 text-sm text-gray-700 dark:text-gray-300">
                                <input
                                  type="checkbox"
                                  checked={config.removePunctuation ?? false}
                                  onChange={(e) =>
                                    updateConfig(operation.id, 'removePunctuation', e.target.checked)
                                  }
                                />
                                <span>Remove punctuation</span>
                              </label>
                            </div>
                          </div>
                        )}

                        {/* add-column */}
                        {operation.id === 'add-column' && (
                          <div className="space-y-4">
                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                New Column Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                value={config.newColumnName || ''}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'newColumnName', e.target.value)
                                }
                                placeholder="e.g., Total Sales"
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>

                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Method
                              </label>
                              <select
                                value={config.method || 'sum'}
                                onChange={(e) => updateConfig(operation.id, 'method', e.target.value)}
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="sum">Sum</option>
                                <option value="mean">Mean</option>
                                <option value="max">Max</option>
                                <option value="min">Min</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Fill result NaN (optional)
                              </label>
                              <input
                                type="text"
                                value={config.fillna ?? ''}
                                onChange={(e) => updateConfig(operation.id, 'fillna', e.target.value)}
                                placeholder="Leave blank to keep NaN"
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>
                          </div>
                        )}

                        {/* aggregate */}
                        {operation.id === 'aggregate' && (
                          <div className="space-y-4">
                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Group By Column <span className="text-red-500">*</span>
                              </label>
                              <select
                                value={config.groupByColumn || ''}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'groupByColumn', e.target.value)
                                }
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">Select group-by column...</option>
                                {columns.map((col) => (
                                  <option key={col} value={col}>
                                    {col}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Aggregation Type
                              </label>
                              <select
                                value={config.aggregationType || 'sum'}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'aggregationType', e.target.value)
                                }
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="sum">sum</option>
                                <option value="mean">mean</option>
                                <option value="min">min</option>
                                <option value="max">max</option>
                                <option value="count">count</option>
                              </select>
                            </div>

                            <label className="flex items-center space-x-2 text-sm text-gray-700 dark:text-gray-300">
                              <input
                                type="checkbox"
                                checked={config.keepRows ?? false}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'keepRows', e.target.checked)
                                }
                              />
                              <span>Keep original rows and add transformed aggregate columns</span>
                            </label>
                          </div>
                        )}

                        {/* percentage-change */}
                        {operation.id === 'percentage-change' && (
                          <div className="space-y-4">
                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                New Column Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                value={config.newColumnName || ''}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'newColumnName', e.target.value)
                                }
                                placeholder="e.g., Growth Rate"
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                            </div>

                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Base Column <span className="text-red-500">*</span>
                              </label>
                              <select
                                value={config.baseColumn || ''}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'baseColumn', e.target.value)
                                }
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">Select base column...</option>
                                {columns.map((col) => (
                                  <option key={col} value={col}>
                                    {col}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                Compare Column <span className="text-red-500">*</span>
                              </label>
                              <select
                                value={config.compareColumn || ''}
                                onChange={(e) =>
                                  updateConfig(operation.id, 'compareColumn', e.target.value)
                                }
                                className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="">Select compare column...</option>
                                {columns.map((col) => (
                                  <option key={col} value={col}>
                                    {col}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div>
                                <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                  Round to
                                </label>
                                <input
                                  type="number"
                                  value={config.round ?? 2}
                                  onChange={(e) => updateConfig(operation.id, 'round', e.target.value)}
                                  className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>

                              <div>
                                <label className="block text-xs text-gray-700 dark:text-gray-300 mb-2">
                                  Fill NaN (optional)
                                </label>
                                <input
                                  type="text"
                                  value={config.fillna ?? ''}
                                  onChange={(e) => updateConfig(operation.id, 'fillna', e.target.value)}
                                  placeholder="Optional"
                                  className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              </div>

                              <div className="flex items-end">
                                <label className="flex items-center space-x-2 text-sm text-gray-700 dark:text-gray-300">
                                  <input
                                    type="checkbox"
                                    checked={config.absolute ?? false}
                                    onChange={(e) =>
                                      updateConfig(operation.id, 'absolute', e.target.checked)
                                    }
                                  />
                                  <span>Absolute value</span>
                                </label>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Column Selection */}
                        {operation.needsColumns && (
                          <div>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                              Select columns to process:
                            </p>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                              {columns.map((column) => (
                                <button
                                  key={column}
                                  onClick={() =>
                                    toggleColumnForOperation(
                                      operation.id,
                                      column,
                                      operation.columnMode
                                    )
                                  }
                                  className={`px-3 py-1 rounded-full border text-sm transition-colors ${
                                    config.columns?.includes(column)
                                      ? 'bg-blue-600 border-blue-600 text-white'
                                      : 'bg-gray-100 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300'
                                  }`}
                                >
                                  {column}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {selectedOperation ? '1 operation selected' : 'No operation selected'}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleProcess}
                disabled={!selectedOperation}
                className={`flex items-center space-x-2 px-5 py-2 rounded-lg transition-all ${
                  selectedOperation
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-md hover:shadow-lg'
                    : 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-500 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4" />
                <span>Process Data</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}