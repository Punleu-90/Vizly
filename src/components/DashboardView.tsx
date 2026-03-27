import { useState, useRef, useEffect } from 'react';
import { Search, Grid3x3, Moon, Sun, User, Settings, BarChart3, FileText, Database, LogOut, UserCog, Send, Bot, Sparkles, GripVertical, Trash2, Plus, ArrowLeft, Undo2, Redo2, Save, Download, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import ProfileSettings from './ProfileSettings';
import SaveExportModal from './SaveExportModal';
import { chartService } from '../services/chartService';
import { insightService } from '../services/insightService';
import { dashboardService } from '../services/dashboardService';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas-pro';

interface DashboardViewProps {
  onNavigate: (screen: 'home' | 'workspace' | 'builder' | 'dataview') => void;
  onLogout: () => void;
  darkMode: boolean;
  onToggleDarkMode: (value: boolean) => void;
  dashboard: any;
  workspaceId: string | null;
}

interface DashboardItem {
  id: string;
  name: string;
  type: 'Report' | 'Chart' | 'Table';
  icon: any;
  color: string;
  chart_type?: string;
  data?: any[];
  config?: any;
}

interface CanvasItem extends DashboardItem {
  order: number;
}

const DraggableDashboardItem = ({ item, onQuickAdd }: { item: DashboardItem; onQuickAdd: (item: DashboardItem) => void }) => {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'dashboard-item',
    item: item,
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }));

  return (
    <div
      ref={drag}
      onDoubleClick={() => onQuickAdd(item)}
      className={`bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 hover:shadow-md transition-all cursor-move group relative ${
        isDragging ? 'opacity-50' : ''
      }`}
      title="Drag to canvas or double-click to quick add"
    >
      <div className="flex items-center space-x-3">
        <div className={`w-10 h-10 ${item.color} rounded-lg flex items-center justify-center flex-shrink-0`}>
          <item.icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-gray-900 dark:text-white text-sm truncate">{item.name}</h4>
          <p className="text-gray-500 dark:text-gray-400 text-xs">{item.type}</p>
        </div>
        <GripVertical className="w-4 h-4 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(item);
        }}
        className="absolute top-2 right-2 p-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded opacity-0 group-hover:opacity-100 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-all"
        title="Quick add"
      >
        <Plus className="w-3 h-3" />
      </button>
    </div>
  );
};

const CanvasDroppedItem = ({ 
  item, 
  onDelete, 
  isSelected,
  onSelect
}: { 
  item: CanvasItem; 
  onDelete: (id: string) => void; 
  isSelected: boolean;
  onSelect: (id: string) => void;
}) => {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'canvas-item',
    item: { id: item.id },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }));

  const chartData = item.data || [];
  
  // AI State + Timestamp
  const [liveInsights, setLiveInsights] = useState<string[]>([]);
  const [liveSummary, setLiveSummary] = useState<string>('');
  const [lastAnalyzed, setLastAnalyzed] = useState<Date | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const cachedInsights = useRef<any>(null);

  const fetchAI = async (forceRefresh = false) => {
    if (chartData.length === 0) return;
    
    if (item.id.startsWith('default-')) {
      setLiveInsights(['Please save this chart to the database to generate AI insights.']);
      setLiveSummary('Mock data cannot be analyzed.');
      return;
    }

    if (!forceRefresh && cachedInsights.current) {
      setLiveInsights(cachedInsights.current.insights);
      setLiveSummary(cachedInsights.current.summary);
      setLastAnalyzed(cachedInsights.current.timestamp);
      return;
    }
    
    setIsAiLoading(true);
    try {
      const response = await insightService.generateInsights({
        chart_id: item.id,
        chart_type: item.chart_type || 'bar',
        data: chartData,
        user_context: `This chart is named "${item.name}". Please provide a brief business summary of this data.`,
        force_refresh: forceRefresh
      });
      
      const insights = response.insights || [];
      let summary = "Data analysis complete. No significant anomalies found.";
      if (response.recommendations && Array.isArray(response.recommendations) && response.recommendations.length > 0) {
        summary = response.recommendations.join(' ');
      }
      
      // Extract the timestamp
      const timestamp = response.generated_at ? new Date(response.generated_at) : new Date();

      setLiveInsights(insights);
      setLiveSummary(summary);
      setLastAnalyzed(timestamp);
      
      cachedInsights.current = { insights, summary, timestamp };
      
    } catch (error: any) {
      console.error("Failed to load AI insights:", error);
      if (error.response?.status === 404) {
        setLiveInsights(['Chart must be saved to the workspace before analysis.']);
        setLiveSummary('Access denied or chart not found in database.');
      } else {
        setLiveInsights(['AI Service is currently analyzing another dataset.']);
        setLiveSummary('Could not connect to the AI engine at this time.');
      }
    } finally {
      setIsAiLoading(false);
    }
  };

  useEffect(() => {
    fetchAI(false);
  }, [item.id]); 

  const getKeyMetrics = () => {
    if (chartData.length === 0) return [];

    const values = chartData.map((d) => d.value || 0);
    const total = values.reduce((sum, v) => sum + v, 0);
    const average = total / values.length;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const count = values.length;
    const growth = values.length >= 2
      ? ((values[values.length - 1] - values[0]) / Math.abs(values[0])) * 100
      : 0;
    const highestItem = chartData.reduce((best, d) =>
      (d.value || 0) > (best.value || 0) ? d : best, chartData[0]);

    return [
      {
        label: 'Total',
        value: `$${total.toLocaleString()}`,
        sub: `across ${count} items`,
        trend: 'neutral',
        icon: '∑',
        color: 'text-blue-500',
        bg: 'bg-blue-50 dark:bg-blue-900/20',
      },
      {
        label: 'Average',
        value: `$${average.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
        sub: 'per data point',
        trend: 'neutral',
        icon: '⌀',
        color: 'text-purple-500',
        bg: 'bg-purple-50 dark:bg-purple-900/20',
      },
      {
        label: 'Growth',
        value: `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`,
        sub: 'first vs last',
        trend: growth >= 0 ? 'up' : 'down',
        icon: growth >= 0 ? '↑' : '↓',
        color: growth >= 0 ? 'text-emerald-500' : 'text-red-500',
        bg: growth >= 0 ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-red-50 dark:bg-red-900/20',
      },
      {
        label: 'Highest',
        value: highestItem?.name || '—',
        sub: `$${(highestItem?.value || 0).toLocaleString()}`,
        trend: 'up',
        icon: '★',
        color: 'text-amber-500',
        bg: 'bg-amber-50 dark:bg-amber-900/20',
      },
      {
        label: 'Max',
        value: `$${max.toLocaleString()}`,
        sub: 'peak value',
        trend: 'up',
        icon: '▲',
        color: 'text-emerald-500',
        bg: 'bg-emerald-50 dark:bg-emerald-900/20',
      },
      {
        label: 'Min',
        value: `$${min.toLocaleString()}`,
        sub: 'lowest value',
        trend: 'down',
        icon: '▼',
        color: 'text-red-500',
        bg: 'bg-red-50 dark:bg-red-900/20',
      },
      {
        label: 'Count',
        value: count.toString(),
        sub: 'data points',
        trend: 'neutral',
        icon: '#',
        color: 'text-gray-500',
        bg: 'bg-gray-100 dark:bg-gray-700/40',
      },
    ];
  };

  const keyMetrics = getKeyMetrics() || [];

  const renderChart = () => {
    if (!chartData || chartData.length === 0) {
      return <div className="flex items-center justify-center h-full text-gray-500">No data available</div>;
    }

    const chartColor = "#3b82f6";

    switch (item.chart_type) {
      case 'line':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-600" />
              <XAxis dataKey="name" className="text-gray-600 dark:text-gray-400" fontSize={11} />
              <YAxis className="text-gray-600 dark:text-gray-400" fontSize={11} />
              <Tooltip contentStyle={{ borderRadius: '8px' }} />
              <Line type="monotone" dataKey="value" stroke={chartColor} strokeWidth={3} dot={{ r: 4 }} isAnimationActive={false}/>
            </LineChart>
          </ResponsiveContainer>
        );
      case 'pie':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} cx="50%" cy="50%" outerRadius={100} dataKey="value" isAnimationActive={false}>
                {chartData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'][index % 5]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: '8px' }} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        );
      case 'area':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-600" />
              <XAxis dataKey="name" className="text-gray-600 dark:text-gray-400" fontSize={11} />
              <YAxis className="text-gray-600 dark:text-gray-400" fontSize={11} />
              <Tooltip contentStyle={{ borderRadius: '8px' }} />
              <Area type="monotone" dataKey="value" stroke={chartColor} fill={chartColor} fillOpacity={0.3} isAnimationActive={false}/>
            </AreaChart>
          </ResponsiveContainer>
        );
      case 'bar':
      default:
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-300 dark:stroke-gray-600" />
              <XAxis dataKey="name" className="text-gray-600 dark:text-gray-400" fontSize={11} />
              <YAxis className="text-gray-600 dark:text-gray-400" fontSize={11} />
              <Tooltip contentStyle={{ borderRadius: '8px', backgroundColor: 'white' }} />
              <Bar dataKey="value" fill={chartColor} radius={[8, 8, 0, 0]} isAnimationActive={false}/>
            </BarChart>
          </ResponsiveContainer>
        );
    }
  };

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item.id);
      }}
      className={`bg-white dark:bg-gray-800 rounded-xl border-2 ${
        isSelected 
          ? 'border-blue-500 shadow-lg shadow-blue-500/20' 
          : 'border-gray-200 dark:border-gray-700'
      } hover:shadow-md transition-all group relative ${
        isDragging ? 'opacity-50' : ''
      } mb-6 overflow-hidden`}
    >
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div ref={drag} className="cursor-move p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors">
            <GripVertical className="w-5 h-5 text-gray-400" />
          </div>
          <h3 className="text-gray-900 dark:text-white font-medium">{item.name}</h3>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(item.id);
          }}
          className="p-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col xl:flex-row">
        {/* Left 50%: Chart Area */}
        <div className="w-full xl:w-1/2 p-6 border-b xl:border-b-0 xl:border-r border-gray-200 dark:border-gray-700 print:w-1/2 print:border-b-0 print:border-r">
          <div className="w-full h-96">
            {renderChart()}
          </div>
        </div>

        {/* Right 50%: Insights Area */}
        <div className="w-full xl:w-1/2 p-6 space-y-6 overflow-y-auto print:w-1/2 print:overflow-visible print:max-h-none" style={{ maxHeight: '450px' }}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="flex items-center space-x-2">
                  <Sparkles className={`w-4 h-4 text-purple-500 ${isAiLoading ? 'animate-pulse' : ''}`} />
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white">AI Insights</h4>
                </div>
                {/* 🚨 THE NEW TIMESTAMP 🚨 */}
                {lastAnalyzed && !isAiLoading && (
                  <p className="text-[10px] text-gray-400 mt-0.5 ml-6">
                    Updated {lastAnalyzed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
              
              <button
                onClick={() => fetchAI(true)}
                disabled={isAiLoading}
                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded text-gray-400 hover:text-blue-500 transition-colors disabled:opacity-50"
                title="Regenerate Insights"
              >
                <RefreshCw className={`w-4 h-4 ${isAiLoading ? 'animate-spin text-blue-500' : ''}`} />
              </button>
            </div>
            
            {isAiLoading ? (
              <div className="space-y-3">
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 animate-pulse"></div>
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6 animate-pulse"></div>
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3 animate-pulse"></div>
              </div>
            ) : (
              <ul className="space-y-2">
                {liveInsights.length > 0 ? liveInsights.map((insight, idx) => (
                  <li key={idx} className="flex items-start space-x-2 text-sm text-gray-700 dark:text-gray-300">
                    <span className="text-blue-500 mt-0.5">•</span>
                    <span>{insight}</span>
                  </li>
                )) : (
                  <li className="text-sm text-gray-500 italic">No insights available for this data.</li>
                )}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-center space-x-2 mb-3">
              <BarChart3 className="w-4 h-4 text-blue-500" />
              <h4 className="text-sm font-medium text-gray-900 dark:text-white">Key Metrics</h4>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {keyMetrics.map((metric, idx) => (
                <div
                  key={idx}
                  className={`relative rounded-xl p-4 ${metric.bg} border border-transparent hover:border-current hover:border-opacity-20 transition-all group overflow-hidden`}
                >
                  {/* Background watermark icon */}
                  <span className={`absolute -bottom-2 -right-1 text-5xl font-black opacity-10 ${metric.color} select-none pointer-events-none`}>
                    {metric.icon}
                  </span>

                  {/* Top row: label + trend icon */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">
                      {metric.label}
                    </span>
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold ${metric.bg} ${metric.color} border border-current border-opacity-20`}>
                      {metric.icon}
                    </span>
                  </div>

                  {/* Big bold value */}
                  <p className={`text-2xl font-extrabold tracking-tight ${metric.color} leading-none mb-1`}>
                    {metric.value}
                  </p>

                  {/* Sub label + trend */}
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">{metric.sub}</p>
                    {metric.trend === 'up' && (
                      <span className="flex items-center space-x-0.5 text-emerald-500 text-[11px] font-semibold">
                        <TrendingUp className="w-3 h-3" />
                        <span>Up</span>
                      </span>
                    )}
                    {metric.trend === 'down' && (
                      <span className="flex items-center space-x-0.5 text-red-500 text-[11px] font-semibold">
                        <TrendingDown className="w-3 h-3" />
                        <span>Down</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center space-x-2 mb-3">
              <FileText className="w-4 h-4 text-emerald-500" />
              <h4 className="text-sm font-medium text-gray-900 dark:text-white">AI Summary</h4>
            </div>
            {isAiLoading ? (
              <div className="space-y-2">
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full animate-pulse"></div>
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full animate-pulse"></div>
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-4/5 animate-pulse"></div>
              </div>
            ) : (
              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                {liveSummary || "Summary not available."}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ✅ Outside DashboardView, fully self-contained
const CanvasDropZone = ({
  canvasItems,
  onDrop,
  onDelete,
  selectedItemId,
  onSelect,
  dashboardRef,
  exportHeaderRef,   // ✅ add this
  dashboardName,     // ✅ add this
  workspaceName,
}: {
  canvasItems: CanvasItem[];
  onDrop: (item: DashboardItem) => void;
  onDelete: (id: string) => void;
  selectedItemId: string | null;
  onSelect: (id: string | null) => void;
  dashboardRef: React.RefObject<HTMLDivElement>;
  exportHeaderRef: React.RefObject<HTMLDivElement>;
  dashboardName: string;
  workspaceName: string;
}) => {
  const [{ isOver }, drop] = useDrop(() => ({
    accept: ['dashboard-item', 'canvas-item'],
    drop: (item: any) => {
      if (item.id && !canvasItems.find(ci => ci.id === item.id)) {
        onDrop(item);  // ✅ use prop, not handleDrop
      }
    },
    collect: (monitor) => ({ isOver: monitor.isOver() }),
  }));

  return (
    <div
      ref={drop}
      id="dashboard-canvas"
      onClick={() => onSelect(null)}  // ✅ use prop
      className={`flex-1 bg-gray-50 dark:bg-gray-900 overflow-auto transition-colors h-full relative ${
        isOver ? 'bg-blue-50 dark:bg-blue-900/10' : ''
      }`}
    >
      <div ref={dashboardRef} className="max-w-7xl mx-auto p-6 bg-gray-50 dark:bg-gray-900 min-h-full">
        {/* ✅ PDF-only export header — hidden by default */}
        <div
          ref={exportHeaderRef}
          style={{ display: 'none' }}
          className="mb-8 pb-6 border-b-2 border-gray-200"
        >
          {/* Top row: Logo left, timestamp right */}
          <div className="flex items-start justify-between mb-4">
            {/* Text logo */}
            <div className="flex items-center space-x-2">
              <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-black text-lg leading-none">V</span>
              </div>
              <div>
                <span className="text-2xl font-black text-blue-600 tracking-tight">Vizly</span>
                <p className="text-[10px] text-gray-400 uppercase tracking-widest leading-none">Analytics Platform</p>
              </div>
            </div>

            {/* Export timestamp */}
            <div className="text-right">
              <p className="text-xs text-gray-400 uppercase tracking-widest mb-0.5">Exported</p>
              <p className="text-sm font-semibold text-gray-700">
                {new Date().toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
              <p className="text-xs text-gray-500">
                {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
              </p>
            </div>
          </div>

          {/* Dashboard title + workspace */}
          <div className="bg-gray-50 rounded-xl px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-widest mb-0.5">Dashboard</p>
              <h1 className="text-xl font-extrabold text-gray-900 tracking-tight">
                {dashboardName || 'Untitled Dashboard'}
              </h1>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400 uppercase tracking-widest mb-0.5">Workspace</p>
              <p className="text-sm font-semibold text-gray-700">{workspaceName || '—'}</p>
            </div>
          </div>
        </div>

        {canvasItems.length === 0 && !isOver && (
          <div className="h-full flex items-center justify-center py-32">
            <div className="text-center">
              <div className="w-20 h-20 bg-gray-200 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <Plus className="w-10 h-10 text-gray-400" />
              </div>
              <h3 className="text-gray-900 dark:text-white mb-2">Build Your Dashboard</h3>
              <p className="text-gray-500 dark:text-gray-400 max-w-md mb-4">
                Drag and drop reports, charts, and tables from the left sidebar
              </p>
              <p className="text-sm text-gray-400 dark:text-gray-500">
                💡 Tip: Double-click any item to add it instantly
              </p>
            </div>
          </div>
        )}

        {isOver && canvasItems.length === 0 && (
          <div className="h-full flex items-center justify-center py-32">
            <div className="text-center">
              <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                <Plus className="w-10 h-10 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-blue-900 dark:text-blue-100 mb-2">Drop Here</h3>
              <p className="text-blue-700 dark:text-blue-300">Release to add to dashboard</p>
            </div>
          </div>
        )}

        {canvasItems.length > 0 && (
          <div className="space-y-0">
            {canvasItems
              .sort((a, b) => a.order - b.order)
              .map(item => (
                <CanvasDroppedItem
                  key={item.id}
                  item={item}
                  onDelete={onDelete}          // ✅ use prop
                  isSelected={selectedItemId === item.id}
                  onSelect={onSelect}          // ✅ use prop
                />
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default function DashboardView({ onNavigate, onLogout, darkMode, onToggleDarkMode, dashboard, workspaceId }: DashboardViewProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [autoSave, setAutoSave] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const exportHeaderRef = useRef<HTMLDivElement>(null);
  const [dashboardItems, setDashboardItems] = useState<DashboardItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // 1. Keep your reference
  const dashboardRef = useRef<HTMLDivElement>(null);

  // 2. The NEW v3.0 Professional Export Function
  const exportToPDF = async () => {
    const element = dashboardRef.current;
    const header = exportHeaderRef.current;
    if (!element) return;

    setIsExporting(true);

    try {
      // ✅ Show the hidden export header
      if (header) header.style.display = 'block';

      const scrollableEls = element.querySelectorAll<HTMLElement>('[style*="max-height"]');
      const originalStyles: string[] = [];
      scrollableEls.forEach((el) => {
        originalStyles.push(el.style.maxHeight);
        el.style.maxHeight = 'none';
        el.style.overflow = 'visible';
      });

      const canvas = await html2canvas(element, {
        scale: 1.5,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
        scrollX: 0,
        scrollY: 0,
      });

      // ✅ Hide the header again after screenshot
      if (header) header.style.display = 'none';

      scrollableEls.forEach((el, i) => {
        el.style.maxHeight = originalStyles[i];
        el.style.overflow = 'auto';
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.85);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      if (imgHeight <= pageHeight) {
        pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
      } else {
        let yOffset = 0;
        let pageCount = 0;

        while (yOffset < imgHeight) {
          if (pageCount > 0) pdf.addPage();

          const sourceY = (yOffset / imgHeight) * canvas.height;
          const sourceH = Math.min((pageHeight / imgHeight) * canvas.height, canvas.height - sourceY);

          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = sourceH;

          const ctx = pageCanvas.getContext('2d')!;
          ctx.drawImage(canvas, 0, sourceY, canvas.width, sourceH, 0, 0, canvas.width, sourceH);

          pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, imgWidth, pageHeight);

          yOffset += pageHeight;
          pageCount++;
        }
      }

      pdf.save(`Vizly-Report-${new Date().toISOString().split('T')[0]}.pdf`);

    } catch (error) {
      console.error('Export failed:', error);
      if (exportHeaderRef.current) exportHeaderRef.current.style.display = 'none';
      alert('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    const fetchWorkspaceContent = async () => {
      const wId = workspaceId || dashboard?.workspace_id || dashboard?.workspaceId;
      if (!wId) return;

      setIsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const baseUrl = import.meta.env.VITE_API_URL || 'https://vizly-backend-676291124149.us-central1.run.app';

        const workspaceResponse = await fetch(`${baseUrl}/api/workspaces/${wId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const workspaceData = await workspaceResponse.json();
        const workspaceItems = workspaceData.items || [];

        let charts = [];
        try {
          charts = await chartService.getCharts(wId);
        } catch (err) {
          console.error("Failed to load charts:", err);
        }

        const uniqueItemsMap = new Map();
        
        workspaceItems.forEach((item: any) => {
          uniqueItemsMap.set(item.id || item._id, item);
        });
        
        charts.forEach((chart: any) => {
          uniqueItemsMap.set(chart.id || chart._id, chart);
        });

        const combinedItems = Array.from(uniqueItemsMap.values());

        const mappedItems: DashboardItem[] = combinedItems.map((item: any) => {
          const isChart = !!item.chart_type; 
          return {
            id: item.id || item._id,
            name: item.name,
            type: isChart ? 'Report' : 'Table', 
            icon: isChart ? FileText : Database,
            color: isChart ? 'bg-blue-500' : 'bg-emerald-500',
            chart_type: item.chart_type,
            data: item.data || [],       
            config: item.config || {}
          };
        });

        setDashboardItems(mappedItems);
      } catch (error) {
        console.error("Failed to load workspace items for dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWorkspaceContent();
  }, [workspaceId, dashboard]);

  const [canvasItems, setCanvasItems] = useState<CanvasItem[]>([]);
  const [history, setHistory] = useState<CanvasItem[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const reports = dashboardItems.filter(item => {
    const typeStr = (item.type || '').toLowerCase();
    return typeStr === 'report' || typeStr === 'chart';
  });

  useEffect(() => {
    if (dashboard && dashboard.layout && dashboard.layout.length > 0) {
      setCanvasItems(dashboard.layout);
      setHistory([dashboard.layout]);
    } else {
      setCanvasItems([]);
      setHistory([[]]);
    }
  }, [dashboard]);

  const addToHistory = (newItems: CanvasItem[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newItems);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setCanvasItems(history[historyIndex - 1]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setCanvasItems(history[historyIndex + 1]);
    }
  };

  const handleQuickAdd = (item: DashboardItem) => {
    if (canvasItems.find(ci => ci.id === item.id)) return;
    const maxOrder = canvasItems.length > 0 ? Math.max(...canvasItems.map(i => i.order)) : -1;
    const newItem: CanvasItem = { ...item, order: maxOrder + 1 };
    const newItems = [...canvasItems, newItem];
    setCanvasItems(newItems);
    addToHistory(newItems);
    setSelectedItemId(newItem.id);
  };

  const handleDrop = (item: DashboardItem) => {
    if (canvasItems.find(ci => ci.id === item.id)) return;
    const maxOrder = canvasItems.length > 0 ? Math.max(...canvasItems.map(i => i.order)) : -1;
    const newItem: CanvasItem = { ...item, order: maxOrder + 1 };
    const newItems = [...canvasItems, newItem];
    setCanvasItems(newItems);
    addToHistory(newItems);
    setSelectedItemId(newItem.id);
  };

  const handleDeleteCanvasItem = (id: string) => {
    const newItems = canvasItems.filter(item => item.id !== id);
    setCanvasItems(newItems);
    addToHistory(newItems);
    if (selectedItemId === id) {
      setSelectedItemId(null);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;

      if (cmdOrCtrl && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
      
      if (cmdOrCtrl && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        handleRedo();
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedItemId) {
        e.preventDefault();
        handleDeleteCanvasItem(selectedItemId);
      }

      if (e.key === 'Escape') {
        setSelectedItemId(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemId, historyIndex, history]);

  

  const handleSaveDashboard = async (name: string, description: string) => {
    try {
      const wId = workspaceId || dashboard?.workspaceId || dashboard?.workspace_id;
      if (!wId) {
        alert("Error: Workspace ID is missing. Cannot save dashboard.");
        return;
      }

      const cleanLayout = canvasItems.map(({ icon, ...rest }) => rest);

      const payload = {
        workspace_id: wId,
        name: name || "New Dashboard",
        description: description || "",
        layout: cleanLayout,
      };

      if (dashboard?.id || dashboard?._id) {
        await dashboardService.updateDashboard(dashboard.id || dashboard._id, payload);
      } else {
        await dashboardService.createDashboard(payload);
      }
      
      setShowSaveModal(false);
      onNavigate('workspace');
    } catch (error) {
      console.error('Failed to save dashboard:', error);
      alert('Failed to save dashboard. Check console for details.');
    }
  };

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="h-screen bg-gray-50 dark:bg-gray-900 flex flex-col overflow-hidden">
        {/* Top Navigation */}
        <nav className="print:hidden bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm flex-shrink-0">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => onNavigate('workspace')}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </button>
                
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => onToggleDarkMode(!darkMode)}
                  className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>
                <button 
                  onClick={() => {
                    if (dashboard?.id || dashboard?._id) {
                      handleSaveDashboard(dashboard.name, dashboard.description || "");
                    } else {
                      setShowSaveModal(true);
                    }
                  }}
                  className="hidden lg:flex items-center space-x-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>Save</span>
                </button>
                
                {/* 🚨 THE UPDATED PDF EXPORT BUTTON 🚨 */}
                <button 
                  onClick={() => exportToPDF()}
                  disabled={isExporting}
                  className="hidden lg:flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  <Download className={`w-4 h-4 ${isExporting ? 'animate-bounce' : ''}`} />
                  <span>{isExporting ? 'Generating PDF...' : 'Export'}</span>
                </button>
              </div>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <div className="flex flex-1 min-h-0">
          {/* Left Sidebar */}
          {!sidebarCollapsed && (
            <aside className="print:hidden w-80 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex-shrink-0 h-full flex flex-col">
              <div className="p-6 flex-shrink-0">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-gray-900 dark:text-white mb-2">Dashboard Items</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Drag or double-click to add</p>
                  </div>
                  <button
                    onClick={() => setSidebarCollapsed(true)}
                    className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                    title="Collapse sidebar"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                  </button>
                </div>

                <div className="mb-6">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search items..."
                      className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-900 dark:text-white placeholder-gray-400"
                    />
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm text-gray-700 dark:text-gray-300 flex items-center space-x-2">
                      <FileText className="w-4 h-4" />
                      <span>Reports</span>
                    </h3>
                    <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                      {reports.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {reports.map(item => (
                      <DraggableDashboardItem key={item.id} item={item} onQuickAdd={handleQuickAdd} />
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          )}

          {sidebarCollapsed && (
            <div className="print:hidden flex-shrink-0 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex items-start pt-6 px-2">
              <button
                onClick={() => setSidebarCollapsed(false)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                title="Expand sidebar"
              >
                <ChevronRight className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
          )}

          <CanvasDropZone
            canvasItems={canvasItems}
            onDrop={handleDrop}
            onDelete={handleDeleteCanvasItem}
            selectedItemId={selectedItemId}
            onSelect={setSelectedItemId}
            dashboardRef={dashboardRef}
            exportHeaderRef={exportHeaderRef}                          // ✅ new
            dashboardName={dashboard?.name || 'Untitled Dashboard'}   // ✅ new
            workspaceName={dashboard?.workspace_name || ''}
          />
        </div>

        {showSettings && (
          <ProfileSettings
            onClose={() => setShowSettings(false)}
            onLogout={onLogout}
            darkMode={darkMode}
            onToggleDarkMode={onToggleDarkMode}
          />
        )}

        {showSaveModal && (
          <SaveExportModal
            isOpen={true}
            type="save"
            context="dashboard"
            onClose={() => setShowSaveModal(false)}
            onConfirm={handleSaveDashboard}
          />
        )}
      </div>
    </DndProvider>
  );
}