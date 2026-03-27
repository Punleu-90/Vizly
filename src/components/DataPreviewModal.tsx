import React, { useState, useEffect } from 'react';
import { X, Filter, Search, Loader2 } from 'lucide-react';
// Import the new component (make sure the file path is correct)
import ColumnFilter from './ColumnFilter'; 

interface DataPreviewModalProps {
  dataSource: {
    id: string;
    name: string;
    type: string;
    rows: string;
    lastUpdated: string;
    icon: any;
    color: string;
  };
  onClose: () => void;
  darkMode: boolean;
}

export default function DataPreviewModal({ dataSource, onClose, darkMode }: DataPreviewModalProps) {
  const [data, setData] = useState<{ columns: string[], rows: any[][] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // 1. New State for Column Filters
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({});

  // 2. Updated Fetch effect to include columnFilters and searchQuery
  useEffect(() => {
    const fetchRealData = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        
        // Construct query parameters
        const params = new URLSearchParams({
          search: searchQuery,
          column_filters: JSON.stringify(columnFilters) // Stringify the filter object for the backend
        });

        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
        const response = await fetch(`${baseUrl}/api/workspaces/`, 
          {
            headers: { 'Authorization': `Bearer ${token}` }
          }
        );

        if (!response.ok) throw new Error('Failed to load data from server');

        const result = await response.json();
        const formattedRows = result.data.map((obj: any) => Object.values(obj));
        
        setData({
          columns: result.columns,
          rows: formattedRows
        });
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchRealData();
    // Re-run whenever the ID, search, or filters change
  }, [dataSource.id, searchQuery, columnFilters]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-7xl max-h-[90vh] bg-white dark:bg-gray-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header Bar */}
        <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-5 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <div className={`w-10 h-10 ${dataSource.color} rounded-xl flex items-center justify-center`}>
                  <dataSource.icon className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-gray-900 dark:text-white font-bold text-xl">{dataSource.name}</h1>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Table records • {dataSource.rows} rows • Updated {dataSource.lastUpdated}
              </p>
            </div>
            <button onClick={onClose} className="p-2.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
              <X className="w-5 h-5 text-gray-700 dark:text-gray-300" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
               {/* Optional: Add clear all filters button here if columnFilters has keys */}
               {Object.keys(columnFilters).length > 0 && (
                 <button 
                  onClick={() => setColumnFilters({})}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                 >
                   Clear all filters
                 </button>
               )}
            </div>
            <div className="relative">
               <input 
                  type="text" 
                  placeholder="Search data..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-72 pl-10 pr-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white" 
               />
               <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            </div>
          </div>
        </div>

        {/* Data Table Area */}
        <div className="flex-1 overflow-auto bg-white dark:bg-gray-800 p-6">
          {loading && !data ? (
            <div className="h-full flex flex-col items-center justify-center space-y-4">
              <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
              <p className="text-gray-500">Reading records from database...</p>
            </div>
          ) : error ? (
            <div className="h-full flex items-center justify-center text-red-500">
              Error: {error}
            </div>
          ) : (
            <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full border-collapse">
                <thead className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs text-gray-600 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700 w-16">#</th>
                    {data?.columns.map((column, index) => (
                      <th key={index} className="px-4 py-3 text-left text-xs text-gray-600 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                        <div className="flex items-center justify-between">
                          <span>{column}</span>
                          {/* 3. Integration of the Filter Component */}
                          <ColumnFilter 
                            sourceId={dataSource.id}
                            columnName={column}
                            selectedValues={columnFilters[column] || []}
                            darkMode={darkMode}
                            onFilterChange={(newValues) => {
                              setColumnFilters(prev => ({
                                ...prev,
                                [column]: newValues
                              }));
                            }}
                          />
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800">
                  {data?.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors border-b border-gray-100 dark:border-gray-700/50">
                      <td className="px-4 py-3.5 text-xs text-gray-500 dark:text-gray-400 border-r border-gray-100 dark:border-gray-700/50">{rowIndex + 1}</td>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="px-4 py-3.5 text-sm text-gray-900 dark:text-gray-200">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 dark:border-gray-700 px-6 py-4 bg-gray-50 dark:bg-gray-900/50">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Showing <span className="font-medium text-gray-900 dark:text-white">{data?.rows.length || 0}</span> records
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}