import { useState, useEffect, useMemo } from "react";
import { chartService } from "../services/chartService";
import { fetchChartData } from "../services/dataService";
import { Moon, Sun, ChevronLeft, Save, Eye, Layers, Download, Database, Hash, Calendar, AlignLeft, ToggleLeft, X, TrendingUp, BarChart3, PieChart, LineChart, Table2, GripVertical, Palette, Type, Loader2} from "lucide-react";
import SaveExportModal from "./SaveExportModal";
import { PieChart as RechartsPieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart as RechartsBarChart, Bar, LineChart as RechartsLineChart, Line, AreaChart as RechartsAreaChart, Area, XAxis, YAxis, CartesianGrid,} from "recharts";
import { toPng, toJpeg } from 'html-to-image';

interface ReportBuilderProps {
  onNavigate: (
    screen: "home" | "workspace" | "builder" | "dataview" | "dashboardview",
    id?: string
  ) => void;
  darkMode: boolean;
  onToggleDarkMode: (value: boolean) => void;
  workspaceId: string | null;
  report?: any;
  onSaveReport?: (report: any) => void;
}

interface Column {
  id: string;
  name: string;
  type: "text" | "number" | "date" | "boolean";
  icon: any;
}

interface Dataset {
  id: string;
  name: string;
  columns: Column[];
  rows: string;
}

interface PreviewResponse {
  columns: string[];
  data: Record<string, any>[];
  metadata?: {
    total_rows: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

const API_BASE = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export default function ReportBuilder({
  onNavigate,
  darkMode,
  onToggleDarkMode,
  workspaceId,
  report,
  onSaveReport,
}: ReportBuilderProps) {
  const [activeTab, setActiveTab] = useState<"builder" | "preview">(
    report ? "preview" : "builder"
  );

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [isLoadingDatasets, setIsLoadingDatasets] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  const [columnsZone, setColumnsZone] = useState<Column[]>([]);
  const [rowsZone, setRowsZone] = useState<Column[]>([]);
  const [draggedColumn, setDraggedColumn] = useState<Column | null>(null);

  const [selectedChartType, setSelectedChartType] = useState<string>("bar-chart");
  const [selectedColorScheme, setSelectedColorScheme] = useState<number>(0);

  const [chartTitle, setChartTitle] = useState(report?.name || "New Report");
  const [chartSubtitle, setChartSubtitle] = useState(
    report?.config?.description || "Generated from selected dataset"
  );
  const [xAxisLabel, setXAxisLabel] = useState("");
  const [yAxisLabel, setYAxisLabel] = useState("");

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [availableColumns, setAvailableColumns] = useState<Column[]>([]);
  const [previewData, setPreviewData] = useState<Record<string, any>[]>([]);
  const [previewColumns, setPreviewColumns] = useState<string[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [isLoadingChart, setIsLoadingChart] = useState(false);

  const chartTypes = [
    { icon: BarChart3, name: "Bar Chart", id: "bar-chart" },
    { icon: LineChart, name: "Line Chart", id: "line-chart" },
    { icon: PieChart, name: "Pie Chart", id: "pie-chart" },
    { icon: TrendingUp, name: "Area Chart", id: "area-chart" },
  ];

  const colorSchemes = [
    ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444"],
    ["#8b5cf6", "#ec4899", "#3b82f6", "#10b981", "#f59e0b"],
    ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#ef4444"],
    ["#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#3b82f6"],
    ["#ec4899", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b"],
    ["#6366f1", "#8b5cf6", "#3b82f6", "#10b981", "#f59e0b"],
    ["#ef4444", "#f59e0b", "#ec4899", "#8b5cf6", "#3b82f6"],
    ["#14b8a6", "#10b981", "#3b82f6", "#8b5cf6", "#f59e0b"],
    ["#eab308", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"],
    ["#06b6d4", "#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"],
  ];

  const COLORS = colorSchemes[selectedColorScheme];

  const getColumnType = (value: any): Column["type"] => {
    if (typeof value === "number") return "number";
    if (typeof value === "boolean") return "boolean";
    if (value && !Number.isNaN(Date.parse(String(value)))) return "date";
    return "text";
  };

  const toBackendChartType = (chartType: string): "bar" | "line" | "pie" | "area" => {
    switch (chartType) {
      case "bar-chart":
        return "bar";
      case "line-chart":
        return "line";
      case "pie-chart":
        return "pie";
      case "area-chart":
        return "area";
      default:
        return "bar";
    }
  };

  const fromBackendChartType = (chartType?: string) => {
    switch (chartType) {
      case "bar":
        return "bar-chart";
      case "line":
        return "line-chart";
      case "pie":
        return "pie-chart";
      case "area":
        return "area-chart";
      default:
        return "bar-chart";
    }
  };

  const getColumnIcon = (type: Column["type"]) => {
    switch (type) {
      case "number":
        return Hash;
      case "date":
        return Calendar;
      case "boolean":
        return ToggleLeft;
      default:
        return AlignLeft;
    }
  };

  useEffect(() => {
    if (!report) {
      setChartTitle("New Report");
      setChartSubtitle("Generated from selected dataset");
      setSelectedChartType("bar-chart");
      setSelectedColorScheme(0);
      setXAxisLabel("");
      setYAxisLabel("");
      setSelectedDataset(null);
      setRowsZone([]);
      setColumnsZone([]);
      setChartData([]);
      setActiveTab("builder"); // Force it back to the builder tab
      return;
    }

    // 2. IF A REPORT IS PASSED, LOAD ITS DATA
    const savedXAxis = normalizeSavedColumns(report.config?.xAxis || []);
    const savedYAxis = normalizeSavedColumns(report.config?.yAxis || []);

    setChartTitle(report.name || "New Report");
    setChartSubtitle(report.config?.description || "Generated from selected dataset");
    setSelectedChartType(fromBackendChartType(report.chart_type));
    setSelectedColorScheme(report.config?.colorScheme ?? 0);
    setXAxisLabel(report.config?.xAxisLabel || "");
    setYAxisLabel(report.config?.yAxisLabel || "");
    setSelectedDataset(report.config?.datasetId || null);
    setRowsZone(savedXAxis);
    setColumnsZone(savedYAxis);
  }, [report]);

  useEffect(() => {
    if (!selectedDataset) return;

    const isEditingCurrentDataset =
      report?.config?.datasetId && report.config.datasetId === selectedDataset;

    if (isEditingCurrentDataset) return;

    setRowsZone([]);
    setColumnsZone([]);
    setXAxisLabel("");
    setYAxisLabel("");
  }, [selectedDataset, report]);

  useEffect(() => {
    const fetchWorkspaceDatasets = async () => {
      if (!workspaceId) return;

      setIsLoadingDatasets(true);
      try {
        const token = localStorage.getItem("token");
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
        const response = await fetch(`${baseUrl}/api/workspaces/${workspaceId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to load workspace datasets");
        }

        const data = await response.json();
        const rawItems = Array.isArray(data) ? data : data.items || [];
        const datasetItems = rawItems.filter((item: any) => {
          const type = item.type
            ? item.type.charAt(0).toUpperCase() + item.type.slice(1).toLowerCase()
            : "";
          return type === "Dataset";
        });

        const mapped: Dataset[] = datasetItems.map((item: any) => ({
          id: item.id || item._id,
          name: item.name,
          rows: item.description || "0 rows",
          columns: [],
        }));

        setDatasets(mapped);

        if (!selectedDataset && mapped.length > 0) {
          setSelectedDataset(mapped[0].id);
        }
      } catch (error) {
        console.error("Failed to fetch workspace datasets:", error);
      } finally {
        setIsLoadingDatasets(false);
      }
    };

    fetchWorkspaceDatasets();
  }, [workspaceId]);

  useEffect(() => {
    const fetchDatasetPreview = async () => {
      if (!selectedDataset) return;

      setIsLoadingPreview(true);
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          `${API_BASE}/api/data/preview/${selectedDataset}?page=1&page_size=100`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch dataset preview");
        }

        const result: PreviewResponse = await response.json();
        const firstRow = result.data?.[0] || {};

        const inferredColumns: Column[] = result.columns.map((columnName: string) => {
          const type = getColumnType(firstRow[columnName]);
          return {
            id: columnName,
            name: columnName,
            type,
            icon: getColumnIcon(type),
          };
        });

        setAvailableColumns(inferredColumns);

        setPreviewColumns(result.columns);
        setPreviewData(result.data || []);

        setDatasets((prev) =>
          prev.map((ds) =>
            ds.id === selectedDataset
              ? {
                  ...ds,
                  columns: inferredColumns,
                  rows: `${result.metadata?.total_rows ?? result.data?.length ?? 0} rows`,
                }
              : ds
          )
        );

      } catch (error) {
        console.error("Failed to fetch dataset preview:", error);
        setPreviewColumns([]);
        setPreviewData([]);
      } finally {
        setIsLoadingPreview(false);
      }
    };

    fetchDatasetPreview();
  }, [selectedDataset]);

  const selectedDatasetObject = useMemo(
    () => datasets.find((ds) => ds.id === selectedDataset) || null,
    [datasets, selectedDataset]
  );


  useEffect(() => {
    const fetchAggregation = async () => {
      if (!selectedDataset || !rowsZone.length || !columnsZone.length) {
        setChartData([]);
        return;
      }

      setIsLoadingChart(true);
      try {
        const xAxis = rowsZone[0]; // Get the whole column object
        const yAxis = columnsZone[0];

        const result = await fetchChartData(selectedDataset, xAxis.id, [yAxis.id], "sum");

        const mapped = result.data.map((row: any) => ({
          name: String(row[xAxis.id] ?? "Unknown"),
          value: Number(row[yAxis.id] ?? 0),
        }));

        if (xAxis.type === "date") {
          // Sort alphabetically/chronologically based on the name
          mapped.sort((a: any, b: any) => a.name.localeCompare(b.name));
        } else {
          // Sort by highest value
          mapped.sort((a: any, b: any) => b.value - a.value);
        }
        const topEntries = mapped.slice(0, 12);

        const total = topEntries.reduce((sum: number, item: any) => sum + item.value, 0);
        const finalData = topEntries.map((item: any) => ({
          ...item,
          percentage: total > 0 ? Number(((item.value / total) * 100).toFixed(2)) : 0,
        }));

        setChartData(finalData);

        // 🧠 --- SMART CHART AUTO-SELECTOR LOGIC --- 🧠
        if (finalData.length > 0) {
          const isDate = xAxis.type === "date";
          const uniqueCategories = finalData.length;
          const isQualitative = xAxis.type === "text" || xAxis.type === "boolean";

          if (isDate) {
            // Area charts look much more modern for time-series than basic line charts
            setSelectedChartType("area-chart"); 
          } else if (isQualitative && uniqueCategories <= 5) {
            // 5 or fewer categories (e.g., Yes/No, Regions) look best as Pie/Donut charts
            setSelectedChartType("pie-chart");
          } else if (isQualitative && uniqueCategories > 10) {
            // For many qualitative categories, a Bar chart is easiest to read
            setSelectedChartType("bar-chart");
          } else if (xAxis.type === "number") {
            // Scatter or Line works best for Number vs Number (fallback to line for now)
            setSelectedChartType("line-chart");
          } else {
            // Default fallback
            setSelectedChartType("bar-chart");
          }
        }

      } catch (error) {
        console.error("Failed to fetch chart data:", error);
        setChartData([]);
      } finally {
        setIsLoadingChart(false);
      }
    };

    fetchAggregation();
  }, [selectedDataset, rowsZone, columnsZone]);


  const renderCustomLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percentage,
  }: any) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor={x > cx ? "start" : "end"}
        dominantBaseline="central"
        className="text-sm font-semibold"
      >
        {`${percentage}%`}
      </text>
    );
  };

  const buildColumn = (
    id: string,
    name: string,
    type: Column["type"]
  ): Column => ({
    id,
    name,
    type,
    icon: getColumnIcon(type),
  });

  const normalizeSavedColumns = (savedColumns: any[] = []): Column[] => {
    return savedColumns
      .filter(Boolean)
      .map((col) => {
        const type: Column["type"] =
          col?.type === "number" ||
          col?.type === "date" ||
          col?.type === "boolean" ||
          col?.type === "text"
            ? col.type
            : "text";

        return buildColumn(col.id || col.name, col.name || col.id, type);
      });
  };

  const toSerializableColumns = (columns: Column[]) =>
    columns.map((col) => ({
      id: col.id,
      name: col.name,
      type: col.type,
    }));

  const handleDropOnColumns = (e: React.DragEvent) => {
    e.preventDefault();

    if (!draggedColumn) return;

    if (draggedColumn.type !== "number") {
      alert("Y-axis must use a numeric column.");
      setDraggedColumn(null);
      return;
    }

    setColumnsZone([draggedColumn]);
    setYAxisLabel(draggedColumn.name);
    setDraggedColumn(null);
  };

  const handleDropOnRows = (e: React.DragEvent) => {
    e.preventDefault();

    if (!draggedColumn) return;

    if (draggedColumn.type === "number") {
      alert("X-axis should use a label, text, date, or boolean column.");
      setDraggedColumn(null);
      return;
    }

    setRowsZone([draggedColumn]);
    setXAxisLabel(draggedColumn.name);
    setDraggedColumn(null);
  };

  const removeFromColumnsZone = (columnId: string) => {
    setColumnsZone(columnsZone.filter((col) => col.id !== columnId));
  };

  const removeFromRowsZone = (columnId: string) => {
    setRowsZone(rowsZone.filter((col) => col.id !== columnId));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleSaveReport = async (name: string, description: string) => {
    if (!workspaceId) {
      alert("No workspace selected.");
      return;
    }

    const payload = {
      workspace_id: workspaceId,
      name,
      chart_type: toBackendChartType(selectedChartType),
      data: chartData,
      config: {
        description,
        datasetId: selectedDataset,
        colorScheme: selectedColorScheme,
        xAxis: toSerializableColumns(rowsZone),
        yAxis: toSerializableColumns(columnsZone),
        xAxisLabel,
        yAxisLabel,
      },
    };

    try {
      console.log("SAVE REPORT DEBUG", {
        workspaceId,
        selectedDataset,
        reportId: report?.id || report?._id,
        payload,
      });
      const savedChart =
        report?.id || report?._id
          ? await chartService.updateChart(report.id || report._id, payload)
          : await chartService.createChart(payload);

      onSaveReport?.(savedChart);
      setShowSaveModal(false);
      onNavigate("workspace", workspaceId);
    } catch (error: any) {
      console.error("Save failed:", error);
      alert(error?.message || "Failed to save report.");
    }
  };

  const handleExportReport = async (name: string, description: string, format: string = "png") => {
    try {
      const rechartsWrapper = document.querySelector(".recharts-wrapper");
      const chartElement = rechartsWrapper?.parentElement as HTMLElement;

      if (!chartElement) {
        alert("No chart available to export.");
        return;
      }

      const isJpeg = format.toLowerCase() === "jpeg" || format.toLowerCase() === "jpg";
      const extension = isJpeg ? "jpeg" : "png";
      
      const width = chartElement.scrollWidth;
      const height = chartElement.scrollHeight;

      const exportOptions = {
        backgroundColor: darkMode ? "#1f2937" : "#ffffff",
        pixelRatio: 2, 
        width: width,
        height: height,
        style: {
          margin: "0",
        }
      };

      const dataUrl = isJpeg 
        ? await toJpeg(chartElement, exportOptions)
        : await toPng(chartElement, exportOptions);

      const link = document.createElement("a");
      const safeName = name.replace(/[^a-z0-9]/gi, "_").toLowerCase();

      link.download = `${safeName || "vizly_chart"}.${extension}`;
      link.href = dataUrl;
      link.click();

      setShowExportModal(false);
    } catch (error) {
      console.error("Export failed:", error);
      alert("Failed to export the chart.");
    }
  };

  const renderChart = (height: number | string = "100%", previewMode = false) => {
    if (isLoadingChart) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-3" />
          <p className="text-gray-500 dark:text-gray-400">Crunching numbers...</p>
        </div>
      );
    }

    if (!selectedDataset) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center">
          <Database className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-500 dark:text-gray-400">Select a dataset to start building</p>
        </div>
      );
    }

    if (!rowsZone.length || !columnsZone.length) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center">
          <Layers className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-500 dark:text-gray-400">
            Add at least one X-axis field and one Y-axis field
          </p>
        </div>
      );
    }

    if (!chartData.length) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center">
          <BarChart3 className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-500 dark:text-gray-400">
            No numeric data available for this chart selection
          </p>
        </div>
      );
    }

    const commonTooltip = {
      contentStyle: {
        backgroundColor: darkMode ? "#1f2937" : "#ffffff",
        border: `1px solid ${darkMode ? "#374151" : "#e5e7eb"}`,
        borderRadius: "8px",
        color: darkMode ? "#f9fafb" : "#111827",
        boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
      },
    };

    if (selectedChartType === "bar-chart") {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <RechartsBarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} />
            <XAxis
              dataKey="name"
              stroke={darkMode ? "#9ca3af" : "#6b7280"}
              style={{ fontSize: "12px" }}
              label={
                previewMode && xAxisLabel
                  ? { value: xAxisLabel, position: "insideBottom", offset: -5 }
                  : undefined
              }
            />
            <YAxis
              stroke={darkMode ? "#9ca3af" : "#6b7280"}
              style={{ fontSize: "12px" }}
              label={
                previewMode && yAxisLabel
                  ? {
                      value: yAxisLabel,
                      angle: -90,
                      position: "insideLeft",
                    }
                  : undefined
              }
            />
            <Tooltip
              {...commonTooltip}
              formatter={(value: any) => [value, columnsZone[0]?.name || "Value"]}
            />
            <Legend
              wrapperStyle={{
                color: darkMode ? "#9ca3af" : "#6b7280",
                fontSize: "14px",
              }}
            />
            <Bar
              dataKey="value"
              name={columnsZone[0]?.name || "Value"}
              fill={COLORS[0]}
              radius={[8, 8, 0, 0]}
            />
          </RechartsBarChart>
        </ResponsiveContainer>
      );
    }

    if (selectedChartType === "line-chart") {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <RechartsLineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} />
            <XAxis
              dataKey="name"
              stroke={darkMode ? "#9ca3af" : "#6b7280"}
              style={{ fontSize: "12px" }}
              label={
                previewMode && xAxisLabel
                  ? { value: xAxisLabel, position: "insideBottom", offset: -5 }
                  : undefined
              }
            />
            <YAxis
              stroke={darkMode ? "#9ca3af" : "#6b7280"}
              style={{ fontSize: "12px" }}
              label={
                previewMode && yAxisLabel
                  ? { value: yAxisLabel, angle: -90, position: "insideLeft" }
                  : undefined
              }
            />
            <Tooltip
              {...commonTooltip}
              formatter={(value: any) => [value, columnsZone[0]?.name || "Value"]}
            />
            <Legend
              wrapperStyle={{
                color: darkMode ? "#9ca3af" : "#6b7280",
                fontSize: "14px",
              }}
            />
            <Line
              type="monotone"
              dataKey="value"
              name={columnsZone[0]?.name || "Value"}
              stroke={COLORS[0]}
              strokeWidth={3}
              dot={{ fill: COLORS[0], r: 5 }}
              activeDot={{ r: 7 }}
            />
          </RechartsLineChart>
        </ResponsiveContainer>
      );
    }

    if (selectedChartType === "pie-chart") {
      return (
        <ResponsiveContainer width="100%" height={height}>
          <RechartsPieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={renderCustomLabel}
              outerRadius={previewMode ? 150 : 130}
              dataKey="value"
            >
              {chartData.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              {...commonTooltip}
              formatter={(value: any) => [value, columnsZone[0]?.name || "Value"]}
            />
            <Legend
              verticalAlign="bottom"
              height={40}
              iconType="circle"
              wrapperStyle={{
                color: darkMode ? "#9ca3af" : "#6b7280",
                fontSize: "14px",
              }}
            />
          </RechartsPieChart>
        </ResponsiveContainer>
      );
    }

    return (
      <ResponsiveContainer width="100%" height={height}>
        <RechartsAreaChart data={chartData}>
          <defs>
            <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={COLORS[0]} stopOpacity={0.8} />
              <stop offset="95%" stopColor={COLORS[0]} stopOpacity={0.1} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} />
          <XAxis
            dataKey="name"
            stroke={darkMode ? "#9ca3af" : "#6b7280"}
            style={{ fontSize: "12px" }}
            label={
              previewMode && xAxisLabel
                ? { value: xAxisLabel, position: "insideBottom", offset: -5 }
                : undefined
            }
          />
          <YAxis
            stroke={darkMode ? "#9ca3af" : "#6b7280"}
            style={{ fontSize: "12px" }}
            label={
              previewMode && yAxisLabel
                ? { value: yAxisLabel, angle: -90, position: "insideLeft" }
                : undefined
            }
          />
          <Tooltip
            {...commonTooltip}
            formatter={(value: any) => [value, columnsZone[0]?.name || "Value"]}
          />
          <Legend
            wrapperStyle={{
              color: darkMode ? "#9ca3af" : "#6b7280",
              fontSize: "14px",
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            name={columnsZone[0]?.name || "Value"}
            stroke={COLORS[0]}
            strokeWidth={3}
            fillOpacity={1}
            fill="url(#colorValue)"
          />
        </RechartsAreaChart>
      </ResponsiveContainer>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      <nav className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => onNavigate("workspace", workspaceId ?? undefined)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
              <div>
                <h2 className="text-gray-900 dark:text-white">
                  {report?.name || chartTitle || "New Report"}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selectedDatasetObject
                    ? `Dataset: ${selectedDatasetObject.name}`
                    : "Choose a dataset to begin"}
                </p>
              </div>
            </div>

            <div className="hidden lg:flex items-center space-x-2">
              
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => onToggleDarkMode(!darkMode)}
                className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button
                className="hidden lg:flex items-center space-x-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                onClick={() => {
                  // If the report already has an ID, update it silently!
                  if (report?.id || report?._id) {
                    handleSaveReport(chartTitle, chartSubtitle);
                  } else {
                    // If it's brand new, open the modal to get the name
                    setShowSaveModal(true);
                  }
                }}
              >
                <Save className="w-4 h-4" />
                <span>Save</span>
              </button>
              <button
                className="hidden lg:flex items-center space-x-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                onClick={() => setShowExportModal(true)}
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 lg:px-6 border-t border-gray-200 dark:border-gray-700">
          <div className="flex space-x-1">
            <button
              onClick={() => setActiveTab("builder")}
              className={`px-4 py-3 border-b-2 transition-colors ${
                activeTab === "builder"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300"
              }`}
            >
              <div className="flex items-center space-x-2">
                <Layers className="w-4 h-4" />
                <span>Builder</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab("preview")}
              className={`px-4 py-3 border-b-2 transition-colors ${
                activeTab === "preview"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300"
              }`}
            >
              <div className="flex items-center space-x-2">
                <Eye className="w-4 h-4" />
                <span>Preview</span>
              </div>
            </button>
          </div>
        </div>
      </nav>

      <div className="flex-1 flex overflow-hidden">
        {activeTab === "builder" && (
          <div className="w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 overflow-y-auto">
            <div className="p-4">
              <h3 className="text-gray-900 dark:text-white mb-4">Data Sources</h3>

              <div className="mb-6">
                <label className="text-sm text-gray-600 dark:text-gray-400 mb-2 block">
                  Select Dataset
                </label>
                <select
                  value={selectedDataset || ""}
                  onChange={(e) => setSelectedDataset(e.target.value || null)}
                  className="w-full px-3 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                >
                  <option value="">Choose a dataset...</option>
                  {datasets.map((dataset) => (
                    <option key={dataset.id} value={dataset.id}>
                      {dataset.name}
                    </option>
                  ))}
                </select>
              </div>

              {isLoadingDatasets && (
                <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading datasets...</span>
                </div>
              )}

              {isLoadingPreview && (
                <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 mb-4">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading columns...</span>
                </div>
              )}

              {/* 🟢 CHANGE TO THIS: Use availableColumns instead! */}
              {availableColumns.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Available Columns</p>
                  {availableColumns.map((column) => {
                    const ColumnIcon = column.icon;
                    return (
                      <div
                        key={column.id}
                        className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 cursor-move hover:border-blue-500 dark:hover:border-blue-400 transition-colors"
                        draggable
                        onDragStart={() => setDraggedColumn(column)}
                      >
                        <div className="flex items-center space-x-2">
                          <GripVertical className="w-4 h-4 text-gray-400" />
                          <ColumnIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                          <span className="text-sm text-gray-900 dark:text-white flex-1">
                            {column.name}
                          </span>
                        </div>
                        <div className="ml-10 mt-1">
                          <span className="inline-block px-2 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                            {column.type}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!selectedDatasetObject && !isLoadingDatasets && (
                <div className="text-center py-8">
                  <Database className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Select a dataset to view columns
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 bg-gray-100 dark:bg-gray-950 overflow-y-auto p-4">
          {activeTab === "builder" && (
            <div className="max-w-6xl mx-auto h-full flex flex-col gap-3">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex-shrink-0">
                <div className="border-b border-gray-200 dark:border-gray-700 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center shadow-md">
                        <BarChart3 className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <h3 className="text-sm text-gray-900 dark:text-white">Configure Your Chart</h3>
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                          Drag and drop columns
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveTab("preview")}
                      className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 transition-all shadow-md flex items-center space-x-2 text-sm"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                <div className="p-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs text-gray-700 dark:text-gray-300 flex items-center space-x-1.5">
                          <div className="w-4 h-4 bg-blue-100 dark:bg-blue-900/30 rounded flex items-center justify-center">
                            <Grid3x3Fallback />
                          </div>
                          <span>Axis Y</span>
                        </label>
                      </div>
                      <div
                        className={`h-[100px] overflow-y-auto p-2 rounded-lg border-2 border-dashed transition-all ${
                          draggedColumn
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-900/10"
                            : "border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-900/50"
                        }`}
                        onDrop={handleDropOnColumns}
                        onDragOver={handleDragOver}
                      >
                        {columnsZone.length === 0 ? (
                          <div className="flex flex-col items-center justify-center h-full text-center py-3">
                            <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mb-1">
                              <BarChart3 className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Drop numeric field here</p>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {columnsZone.map((column) => {
                              const ColumnIcon = column.icon;
                              return (
                                <div
                                  key={column.id}
                                  className="flex items-center justify-between p-1.5 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 group"
                                >
                                  <div className="flex items-center space-x-1.5 min-w-0">
                                    <div className="w-4 h-4 bg-blue-100 dark:bg-blue-900/30 rounded flex items-center justify-center flex-shrink-0">
                                      <ColumnIcon className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
                                    </div>
                                    <span className="text-xs text-gray-900 dark:text-white truncate">
                                      {column.name}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => removeFromColumnsZone(column.id)}
                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                                  >
                                    <X className="w-3 h-3 text-red-600 dark:text-red-400" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs text-gray-700 dark:text-gray-300 flex items-center space-x-1.5">
                          <div className="w-4 h-4 bg-purple-100 dark:bg-purple-900/30 rounded flex items-center justify-center">
                            <Table2 className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                          </div>
                          <span>Axis X</span>
                        </label>
                      </div>
                      <div
                        className={`h-[100px] overflow-y-auto p-2 rounded-lg border-2 border-dashed transition-all ${
                          draggedColumn
                            ? "border-purple-500 bg-purple-50 dark:bg-purple-900/10"
                            : "border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-900/50"
                        }`}
                        onDrop={handleDropOnRows}
                        onDragOver={handleDragOver}
                      >
                        {rowsZone.length === 0 ? (
                          <div className="flex flex-col items-center justify-center h-full text-center py-3">
                            <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mb-1">
                              <Table2 className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Drop label field here</p>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {rowsZone.map((column) => {
                              const ColumnIcon = column.icon;
                              return (
                                <div
                                  key={column.id}
                                  className="flex items-center justify-between p-1.5 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700 group"
                                >
                                  <div className="flex items-center space-x-1.5 min-w-0">
                                    <div className="w-4 h-4 bg-purple-100 dark:bg-purple-900/30 rounded flex items-center justify-center flex-shrink-0">
                                      <ColumnIcon className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                                    </div>
                                    <span className="text-xs text-gray-900 dark:text-white truncate">
                                      {column.name}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => removeFromRowsZone(column.id)}
                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                                  >
                                    <X className="w-3 h-3 text-red-600 dark:text-red-400" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm h-[600px] flex flex-col">
                <div className="border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between bg-gray-50 dark:bg-gray-900/50">
                  <div className="flex items-center space-x-2">
                    <PieChart className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-gray-900 dark:text-white">Chart Preview</h3>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2.5 py-1 rounded-full">
                    {selectedDatasetObject ? selectedDatasetObject.name : "No dataset selected"}
                  </div>
                </div>

                <div className="flex-1 p-6 overflow-hidden">{renderChart("100%")}</div>
              </div>
            </div>
          )}

          {activeTab === "preview" && (
            <div className="w-full h-full flex items-center justify-center px-0 py-6">
              <div className="w-full max-w-6xl bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
                <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30">
                  <h2 className="text-gray-900 dark:text-white">{chartTitle || "New Report"}</h2>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {chartSubtitle || "Generated from selected dataset"}
                  </p>
                </div>
                <div className="p-6">
                  <div className="w-full">{renderChart(520, true)}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {activeTab === "builder" && (
          <div className="w-80 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 overflow-y-auto">
            <div className="p-4">
              <h3 className="text-gray-900 dark:text-white mb-4">Styling & Formatting</h3>

              <div className="mb-6">
                <label className="text-sm text-gray-600 dark:text-gray-400 mb-2 block">
                  Chart Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {chartTypes.map((chart) => {
                    const isSelected = selectedChartType === chart.id;
                    return (
                      <button
                        key={chart.id}
                        onClick={() => setSelectedChartType(chart.id)}
                        className={`p-3 rounded-lg border-2 transition-all flex flex-col items-center space-y-2 ${
                          isSelected
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-400"
                            : "border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 hover:border-blue-400"
                        }`}
                      >
                        <chart.icon
                          className={`w-6 h-6 ${
                            isSelected
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        />
                        <span
                          className={`text-xs ${
                            isSelected
                              ? "text-blue-600 dark:text-blue-400 font-medium"
                              : "text-gray-600 dark:text-gray-400"
                          }`}
                        >
                          {chart.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-6">
                <label className="text-sm text-gray-600 dark:text-gray-400 mb-2 flex items-center space-x-2">
                  <Palette className="w-4 h-4" />
                  <span>Color Scheme</span>
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {colorSchemes.map((scheme, index) => (
                    <button
                      key={index}
                      onClick={() => setSelectedColorScheme(index)}
                      className={`w-10 h-10 rounded-lg transition-all relative ${
                        selectedColorScheme === index
                          ? "scale-110 ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-gray-800"
                          : "hover:scale-105"
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${scheme[0]}, ${scheme[1]})`,
                      }}
                    >
                      {selectedColorScheme === index && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-2 h-2 bg-white rounded-full"></div>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <label className="text-sm text-gray-600 dark:text-gray-400 mb-2 flex items-center space-x-2">
                  <Type className="w-4 h-4" />
                  <span>Labels</span>
                </label>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Title</label>
                    <input
                      type="text"
                      value={chartTitle}
                      onChange={(e) => setChartTitle(e.target.value)}
                      placeholder="Chart title"
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">
                      Subtitle
                    </label>
                    <input
                      type="text"
                      value={chartSubtitle}
                      onChange={(e) => setChartSubtitle(e.target.value)}
                      placeholder="Chart subtitle"
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">
                      X-Axis Label
                    </label>
                    <input
                      type="text"
                      value={xAxisLabel}
                      onChange={(e) => setXAxisLabel(e.target.value)}
                      placeholder="X-axis"
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">
                      Y-Axis Label
                    </label>
                    <input
                      type="text"
                      value={yAxisLabel}
                      onChange={(e) => setYAxisLabel(e.target.value)}
                      placeholder="Y-axis"
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-3 bg-gray-50 dark:bg-gray-900">
                <div className="text-sm text-gray-900 dark:text-white mb-2">Current setup</div>
                <div className="space-y-1 text-xs text-gray-500 dark:text-gray-400">
                  <div>Dataset: {selectedDatasetObject?.name || "None"}</div>
                  <div>X-axis: {rowsZone.map((c) => c.name).join(", ") || "None"}</div>
                  <div>Y-axis: {columnsZone.map((c) => c.name).join(", ") || "None"}</div>
                  <div>Chart: {chartTypes.find((c) => c.id === selectedChartType)?.name || "Bar Chart"}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {showSaveModal && (
        <SaveExportModal
          isOpen={true}
          type="save"
          context="report"
          onClose={() => setShowSaveModal(false)}
          onConfirm={handleSaveReport}
        />
      )}

      {showExportModal && (
        <SaveExportModal
          isOpen={true}
          type="export"
          context="report"
          simpleExport={true}
          onClose={() => setShowExportModal(false)}
          onConfirm={handleExportReport}
        />
      )}
    </div>
  );
}

function Grid3x3Fallback() {
  return <div className="w-2.5 h-2.5 bg-blue-600 dark:bg-blue-400 rounded-sm" />;
}