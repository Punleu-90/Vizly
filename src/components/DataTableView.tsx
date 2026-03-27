import { useState, useEffect, useCallback } from "react";
import {
  Download,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  Save,
  Moon,
  Sun,
  Trash2,
  Settings,
  Loader2,
} from "lucide-react";
import DataProcessingModal from "./DataProcessingModal";
import SaveChoiceModal from "./SaveChoiceModal";
import DataProcessingLoader from "./DataProcessingLoader";
import DataProcessingResults from "./DataProcessingResults";
import SaveExportModal from "./SaveExportModal";
import ColumnFilter from "./ColumnFilter";
import {
  finalizeDataset,
  getDatasetHistory,
  undoDataset,
  redoDataset,
  resetDataset,
} from "../services/dataService";

// --- HOOKS ---
function useDebounce(value: string, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

interface DataTableViewProps {
  onNavigate: (screen: "home" | "workspace" | "builder" | "dataview", id?: string) => void;
  workspaceId: string | null;
  dataSourceId: string | null;
  dataSource: {
    id: string;
    name: string;
    type: string;
    rows: string;
    lastUpdated: string;
    icon: any;
    color: string;
  } | null;
  darkMode: boolean;
  onToggleDarkMode?: (value: boolean) => void;
}

interface Metadata {
  total_rows: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const API_BASE = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export default function DataTableView({
  onNavigate,
  workspaceId,
  dataSource,
  darkMode,
  onToggleDarkMode,
}: DataTableViewProps) {
  // --- STATE ---
  const [autoSave, setAutoSave] = useState(true);
  const [showProcessingModal, setShowProcessingModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [currentOperation, setCurrentOperation] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [processingResults, setProcessingResults] = useState<any[]>([]);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);

  const [appliedOperations, setAppliedOperations] = useState<string[]>([]);
  const [operationConfigs, setOperationConfigs] = useState<Record<string, any>>({});

  const MAX_HISTORY = 20;
  const [history, setHistory] = useState<{ columns: string[]; rows: any[][] }[]>([]);
  const [redoStack, setRedoStack] = useState<{ columns: string[]; rows: any[][] }[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showSaveChoiceModal, setShowSaveChoiceModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebounce(searchQuery, 500);
  const [sortConfig, setSortConfig] = useState<{ key: string; order: "asc" | "desc" } | null>(null);
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({});
  const [showLeaveChoiceModal, setShowLeaveChoiceModal] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<{
    screen: "home" | "workspace" | "builder" | "dataview";
    id?: string;
  } | null>(null);
  const hasUnsavedChanges = canUndo || canRedo || appliedOperations.length > 0;
  const [recipeHistory, setRecipeHistory] = useState<string[][]>([]);
  const [recipeRedoStack, setRecipeRedoStack] = useState<string[][]>([]);

  const [page, setPage] = useState(1);
  const [pageSize] = useState(100);
  const [metadata, setMetadata] = useState<Metadata | null>(null);

  const [tableData, setTableData] = useState<{ columns: string[]; rows: any[][] }>({
    columns: [],
    rows: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  // Ship-now safe: disable local undo/redo until backend history endpoints are wired
  const handleUndo = async () => {
    if (!dataSource?.id || !canUndo || isLoading) return;

    setIsLoading(true);
    try {
      await undoDataset(dataSource.id);
      await fetchData();
      await fetchHistoryState();
    } catch (error) {
      console.error("Undo failed:", error);
      alert("Undo failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const getOperationLabel = (operation: string) => {
    const labels: Record<string, string> = {
      "remove-duplicates": "Remove Duplicate Rows",
      "trim-whitespace": "Trim Whitespace",
      "fill-missing": "Fill Missing Values",
      "normalize-text": "Normalize Text",
      "add-column": "Add Calculated Column",
      "aggregate": "Aggregate Data",
      "percentage-change": "Percentage Change",
    };

    return labels[operation] || operation;
  };

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const handleRedo = async () => {
    if (!dataSource?.id || !canRedo || isLoading) return;

    setIsLoading(true);
    try {
      await redoDataset(dataSource.id);
      await fetchData();
      await fetchHistoryState();
    } catch (error) {
      console.error("Redo failed:", error);
      alert("Redo failed.");
    } finally {
      setIsLoading(false);
    }
  };

  // --- DATA FETCHING ---
  const fetchData = useCallback(async () => {
    if (!dataSource?.id) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    try {
      const token = localStorage.getItem("token");

      const params = new URLSearchParams({
        page: page.toString(),
        page_size: pageSize.toString(),
        column_filters: JSON.stringify(columnFilters),
      });

      if (debouncedSearch) params.append("search", debouncedSearch);
      if (sortConfig) {
        params.append("sort_by", sortConfig.key);
        params.append("sort_order", sortConfig.order);
      }

      const response = await fetch(
        `${API_BASE}/api/data/preview/${dataSource.id}?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.status === 401) {
        setTableData({ columns: [], rows: [] });
        setMetadata(null);
        return;
      }

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const result = await response.json();

      const formattedRows = result.data.map((obj: any) =>
        result.columns.map((col: string) => obj[col])
      );

      setTableData({
        columns: result.columns,
        rows: formattedRows,
      });
      setMetadata(result.metadata);
    } catch (error) {
      console.error("Error loading data:", error);
      setTableData({ columns: [], rows: [] });
      setMetadata(null);
    } finally {
      setIsLoading(false);
    }
  }, [dataSource?.id, page, pageSize, debouncedSearch, sortConfig, columnFilters]);

  const fetchHistoryState = useCallback(async () => {
    if (!dataSource?.id) {
      setCanUndo(false);
      setCanRedo(false);
      return;
    }

    try {
      const result = await getDatasetHistory(dataSource.id);
      setCanUndo(result.can_undo);
      setCanRedo(result.can_redo);
    } catch (error) {
      console.error("Error loading history state:", error);
      setCanUndo(false);
      setCanRedo(false);
    }
  }, [dataSource?.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetchHistoryState();
  }, [fetchHistoryState]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        const message = "You have unsaved changes. Are you sure you want to leave?";
        e.returnValue = message;
        return message;
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sortConfig, columnFilters]);

  if (!dataSource) {
    onNavigate("workspace");
    return null;
  }

  const addToHistory = (newState: { columns: string[]; rows: any[][] }) => {
    setHistory((prev) => {
      const updatedHistory = [...prev, newState];
      if (updatedHistory.length > MAX_HISTORY) {
        return updatedHistory.slice(1);
      }
      return updatedHistory;
    });
    setRedoStack([]);
  };

  const handleSaveDataset = async (name: string, description: string) => {
    if (!dataSource?.id) return;

    try {
      const result = await finalizeDataset(dataSource.id, "save_as_new", name);

      setShowSaveModal(false);
      setShowSaveChoiceModal(false);

      if (pendingNavigation) {
        const targetId =
          pendingNavigation.screen === "workspace"
            ? (pendingNavigation.id ?? workspaceId ?? result.workspace_id ?? undefined)
            : pendingNavigation.id;

        onNavigate(pendingNavigation.screen, targetId);
        setPendingNavigation(null);
        return;
      }

      alert(`Created new dataset: ${name}`);
      onNavigate("workspace", workspaceId ?? result.workspace_id ?? undefined);
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleOverwriteDataset = async () => {
    if (!dataSource?.id) return;

    try {
      await finalizeDataset(dataSource.id, "overwrite");

      alert("Changes saved!");
      setShowSaveChoiceModal(false);

      await fetchData();
      await fetchHistoryState();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleCreateNewDataset = () => {
    setShowSaveChoiceModal(false);
    setShowSaveModal(true);
  };

  const handleExportDataset = async (name: string, description: string, format?: string) => {
    if (!dataSource?.id) return;

    try {
      const normalizedFormat =
        format?.toLowerCase() === "excel"
          ? "xlsx"
          : format?.toLowerCase() || "csv";

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE}/api/data/sources/${dataSource.id}/export/${normalizedFormat}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            operations: [],
            configs: {},
          }),
        }
      );

      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = `${name || "full_export"}.${normalizedFormat}`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      setShowExportModal(false);
    } catch (error) {
      console.error(error);
      alert("Export failed.");
    }
  };

  // --- UI HANDLERS ---
  const handleSort = (column: string) => {
    let order: "asc" | "desc" = "asc";
    if (sortConfig?.key === column && sortConfig.order === "asc") {
      order = "desc";
    }
    setSortConfig({ key: column, order });
  };

  const handleRefreshDataset = async () => {
    if (!dataSource?.id || isLoading) return;

    setIsLoading(true);
    try {
      await resetDataset(dataSource.id);
      setAppliedOperations([]);
      setOperationConfigs({});
      setRecipeHistory([]);
      setRecipeRedoStack([]);
      setHistory([]);
      setRedoStack([]);
      await fetchData();
      await fetchHistoryState();
    } catch (error) {
      console.error("Failed to reset data:", error);
      alert("Reset failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLeaveWithoutSaving = async () => {
    if (!pendingNavigation) return;

    try {
      if (dataSource?.id) {
        await resetDataset(dataSource.id);
      }

      setAppliedOperations([]);
      setOperationConfigs({});
      setRecipeHistory([]);
      setRecipeRedoStack([]);
      setHistory([]);
      setRedoStack([]);
      setShowLeaveChoiceModal(false);

      onNavigate(pendingNavigation.screen, pendingNavigation.id);
      setPendingNavigation(null);
    } catch (error) {
      console.error("Failed to discard changes:", error);
      alert("Failed to leave without saving.");
    }
  };

  const handleOverwriteAndLeave = async () => {
    if (!dataSource?.id || !pendingNavigation) return;

    try {
      await finalizeDataset(dataSource.id, "overwrite");
      setShowLeaveChoiceModal(false);

      onNavigate(pendingNavigation.screen, pendingNavigation.id);
      setPendingNavigation(null);
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleCreateNewAndLeave = () => {
    setShowLeaveChoiceModal(false);
    setShowSaveModal(true);
  };

  const handleProcessData = async (operation: string, config: any) => {
    if (!dataSource?.id) return;

    setIsProcessing(true);
    setProcessingProgress(10);
    setCurrentOperation(getOperationLabel(operation));
    setShowResults(false);

    const previousTable = tableData;
    const previousRecipe = appliedOperations;

    try {
      const token = localStorage.getItem("token");

      const payload = {
        operations: [operation],
        configs: {
          [operation]: config,
        },
      };

      await wait(150);
      setProcessingProgress(25);

      const response = await fetch(`${API_BASE}/api/data/process/${dataSource.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Processing failed");
      }

      setProcessingProgress(55);

      const result = await response.json();

      setAppliedOperations((prev) => [...prev, operation]);
      setOperationConfigs((prev) => ({
        ...prev,
        [operation]: config,
      }));

      addToHistory(previousTable);
      setRecipeHistory((prev) => [...prev, previousRecipe]);
      setRecipeRedoStack([]);

      setMetadata((prev) =>
        prev
          ? {
              ...prev,
              total_rows: result.summary.rows,
            }
          : null
      );

      setShowProcessingModal(false);
      setProcessingProgress(75);

      await fetchData();
      await fetchHistoryState();

      setProcessingProgress(100);

      setProcessingResults([
        {
          operation,
          operationName: getOperationLabel(operation),
          status: "success",
          rowsAffected: result.summary.rows_affected ?? 0,
          details: result.summary.details || "Processing completed successfully.",
          columns: result.summary.columns || [],
          metrics: [
            {
              label: "Rows After",
              before: "",
              after: result.summary.rows ?? 0,
            },
            {
              label: "Columns",
              before: "",
              after: result.summary.columns?.length ?? 0,
            },
          ],
        },
      ]);

      await wait(250);
      setShowResults(true);
    } catch (err) {
      console.error(err);
      alert("Check terminal: The backend might have crashed during processing.");
    } finally {
      setIsProcessing(false);
      setCurrentOperation("");
      setProcessingProgress(0);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Top Bar */}
      <nav className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm relative">
        <div className="px-4 lg:px-6 py-3 flex items-center justify-between">
          {/* Left: Back Button and Title */}
          <div className="flex items-center space-x-4">
            <button
              onClick={() => {
                if (hasUnsavedChanges) {
                  setPendingNavigation({
                    screen: "workspace",
                    id: workspaceId ?? undefined,
                  });
                  setShowLeaveChoiceModal(true);
                  return;
                }

                onNavigate("workspace", workspaceId ?? undefined);
              }}            
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <div>
              <h2 className="text-gray-900 dark:text-white font-semibold">{dataSource.name}</h2>
              <p className="text-sm text-gray-500">Updated {dataSource.lastUpdated}</p>
            </div>
          </div>

          {/* Center: Undo/Redo */}
          <div className="absolute left-1/2 transform -translate-x-1/2 flex items-center pr-2 mr-2 space-x-1">
            <button
              onClick={handleUndo}
              disabled={!canUndo || isLoading}
              className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
              title="Undo"
            >
              <Undo2 className="w-5 h-5" />
            </button>

            <div className="w-px h-6 bg-gray-300 dark:bg-gray-600"></div>

            <button
              onClick={handleRedo}
              disabled={!canRedo || isLoading}
              className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
              title="Redo"
            >
              <Redo2 className="w-5 h-5" />
            </button>
          </div>

          {/* Right: Dark mode, Save, Export */}
          <div className="flex items-center space-x-2">
            {onToggleDarkMode && (
              <button
                onClick={() => onToggleDarkMode(!darkMode)}
                className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            )}
            <button
              disabled={isLoading}
              className="hidden lg:flex items-center space-x-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => setShowSaveChoiceModal(true)}
            >
              <Save className="w-4 h-4" /> <span>Save</span>
            </button>
            <button
              disabled={isLoading}
              className="hidden lg:flex items-center space-x-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={() => setShowExportModal(true)}
            >
              <Download className="w-4 h-4" /> <span>Export</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Toolbar */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 lg:px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <button
              disabled={isLoading}
              className="px-4 py-2 text-sm bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg flex items-center space-x-2 shadow-md whitespace-nowrap disabled:opacity-50"
              onClick={() => setShowProcessingModal(true)}
            >
              <Settings className="w-4 h-4" /> <span>Process Data</span>
            </button>

            {(canUndo || canRedo || appliedOperations.length > 0) && (
              <button
                onClick={handleRefreshDataset}
                disabled={isLoading}
                className="px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border border-transparent hover:border-red-200 dark:hover:border-red-800 rounded-lg flex items-center space-x-2 transition-all disabled:opacity-30"
                title="Refresh dataset from server"
              >
                <Trash2 className="w-4 h-4" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="relative hidden md:block">
            <input
              type="text"
              placeholder="Search data..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64 pl-10 pr-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            {isLoading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-500 animate-spin" />
            )}
          </div>
        </div>
      </div>

      {/* Data Table Area */}
      <div className="flex-1 overflow-auto bg-gray-50 dark:bg-gray-900 p-4 lg:p-6 flex flex-col">
        <div className="relative bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex-1 flex flex-col overflow-hidden">
          {/* PROCESSING OVERLAY */}
          {isLoading && tableData.rows.length > 0 && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/50 dark:bg-gray-900/50 backdrop-blur-[1px]">
              <div className="flex items-center space-x-3 p-4 bg-white dark:bg-gray-800 shadow-xl rounded-2xl border border-gray-200 dark:border-gray-700">
                <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
                <span className="text-sm font-medium dark:text-white">Applying changes...</span>
              </div>
            </div>
          )}

          {isLoading && tableData.rows.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
              <p className="text-gray-500 font-medium">Fetching Data...</p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-auto">
                <table className="w-full border-collapse">
                  <thead className="bg-gray-50 dark:bg-gray-900/50 sticky top-0 z-10 text-xs text-gray-600 dark:text-gray-400">
                    <tr>
                      <th className="px-4 py-3 text-left border-b border-gray-200 dark:border-gray-700 w-16">
                        #
                      </th>
                      {tableData.columns.map((column, index) => (
                        <th
                          key={index}
                          className="px-4 py-3 text-left border-b border-gray-200 dark:border-gray-700 font-bold uppercase tracking-wider group relative"
                        >
                          <div className="flex items-center justify-between">
                            <div
                              className="flex items-center space-x-1 cursor-pointer flex-1"
                              onClick={() => !isLoading && handleSort(column)}
                            >
                              <span>{column}</span>
                              <div className="flex flex-col">
                                <ChevronUp
                                  className={`w-3 h-3 -mb-1 ${
                                    sortConfig?.key === column && sortConfig.order === "asc"
                                      ? "text-blue-500"
                                      : "text-gray-300 opacity-0 group-hover:opacity-100"
                                  }`}
                                />
                                <ChevronDown
                                  className={`w-3 h-3 ${
                                    sortConfig?.key === column && sortConfig.order === "desc"
                                      ? "text-blue-500"
                                      : "text-gray-300 opacity-0 group-hover:opacity-100"
                                  }`}
                                />
                              </div>
                            </div>

                            <ColumnFilter
                              sourceId={dataSource.id}
                              columnName={column}
                              selectedValues={columnFilters[column] || []}
                              darkMode={darkMode}
                              onFilterChange={(newValues) => {
                                setColumnFilters((prev) => ({
                                  ...prev,
                                  [column]: newValues,
                                }));
                              }}
                            />
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-100 dark:divide-gray-700">
                    {tableData.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={tableData.columns.length + 1}
                          className="py-20 text-center text-gray-500"
                        >
                          No results found matching your criteria.
                        </td>
                      </tr>
                    ) : (
                      tableData.rows.map((row, rowIndex) => (
                        <tr
                          key={rowIndex}
                          className="hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors"
                        >
                          <td className="px-4 py-3.5 text-xs text-gray-500 border-r border-gray-100 dark:border-gray-700/50">
                            {(page - 1) * pageSize + rowIndex + 1}
                          </td>
                          {row.map((cell, cellIndex) => (
                            <td
                              key={cellIndex}
                              className="px-4 py-3.5 text-sm text-gray-900 dark:text-gray-200 whitespace-nowrap"
                            >
                              {cell?.toString() ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION FOOTER */}
              <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing{" "}
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {metadata?.total_rows ? (page - 1) * pageSize + 1 : 0}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {Math.min(page * pageSize, metadata?.total_rows || 0)}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {metadata?.total_rows || 0}
                  </span>{" "}
                  rows
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1 || isLoading}
                    className="p-2 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-sm font-medium dark:text-gray-300">
                    Page {page} of {metadata?.total_pages || 1}
                  </div>
                  <button
                    onClick={() => setPage((p) => Math.min(metadata?.total_pages || 1, p + 1))}
                    disabled={page === (metadata?.total_pages || 1) || isLoading}
                    className="p-2 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* MODALS */}
      {showProcessingModal && (
        <DataProcessingModal
          onClose={() => setShowProcessingModal(false)}
          onProcess={(operation, config) => handleProcessData(operation, config)}
          darkMode={darkMode}
          columns={tableData.columns}
          totalRows={metadata?.total_rows || 0}
        />
      )}
      {isProcessing && (
        <DataProcessingLoader
          progress={processingProgress}
          currentOperation={currentOperation}
          darkMode={darkMode}
        />
      )}
      {showResults && (
        <DataProcessingResults
          results={processingResults}
          onClose={() => setShowResults(false)}
          darkMode={darkMode}
          totalRows={metadata?.total_rows || 0}
        />
      )}
      {showSaveModal && (
        <SaveExportModal
          isOpen={true}
          type="save"
          context="dataset"
          onClose={() => setShowSaveModal(false)}
          onConfirm={handleSaveDataset}
        />
      )}
      {showExportModal && (
        <SaveExportModal
          isOpen={true}
          type="export"
          context="dataset"
          simpleExport={true}
          onClose={() => setShowExportModal(false)}
          onConfirm={handleExportDataset}
        />
      )}
      {showSaveChoiceModal && (
        <SaveChoiceModal
          isOpen={true}
          onClose={() => setShowSaveChoiceModal(false)}
          onOverwrite={handleOverwriteDataset}
          onCreateNew={handleCreateNewDataset}
        />
      )}
      {showLeaveChoiceModal && (
        <SaveChoiceModal
          isOpen={true}
          onClose={() => {
            setShowLeaveChoiceModal(false);
            setPendingNavigation(null);
          }}
          onOverwrite={handleOverwriteAndLeave}
          onCreateNew={handleCreateNewAndLeave}
          onDiscard={handleLeaveWithoutSaving}
          title="Leave this page?"
          description="You have dataset changes that are not finalized. Choose how you want to continue before leaving."
        />
      )}
    </div>
  );
}