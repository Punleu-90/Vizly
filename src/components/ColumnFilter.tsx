import React, { useState, useEffect } from 'react';
import { Filter, Search, Loader2 } from 'lucide-react';

interface ColumnFilterProps {
  sourceId: string;
  columnName: string;
  selectedValues: string[];
  onFilterChange: (values: string[]) => void;
  darkMode: boolean;
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000';

export default function ColumnFilter({ sourceId, columnName, selectedValues, onFilterChange, darkMode }: ColumnFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setOptions([]);
    setSearchTerm("");
  }, [sourceId, columnName]);

  useEffect(() => {
    if (isOpen && options.length === 0) {
      const fetchOptions = async () => {
        setIsLoading(true);
        try {
          const res = await fetch(
            `${API_BASE}/api/data/unique-values/${sourceId}/${encodeURIComponent(columnName)}`,
            {
              headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
              }
            }
          );

          if (!res.ok) {
            throw new Error(`Failed to fetch unique values: ${res.status}`);
          }

          const data = await res.json();
          const validValues = (data.values || []).map((v: any) => String(v ?? ""));
          setOptions(validValues);
        } catch (err) {
          console.error("Failed to fetch options", err);
          setOptions([]);
        } finally {
          setIsLoading(false);
        }
      };

      fetchOptions();
    }
  }, [isOpen, sourceId, columnName, options.length]);

  const filteredOptions = options.filter(opt =>
    opt.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleValue = (val: string) => {
    const newValues = selectedValues.includes(val)
      ? selectedValues.filter(v => v !== val)
      : [...selectedValues, val];
    onFilterChange(newValues);
  };

  const handleSelectAll = () => {
    if (selectedValues.length === options.length) {
      onFilterChange([]);
    } else {
      onFilterChange([...options]);
    }
  };

  return (
    <div className="relative inline-block ml-auto">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className={`p-1.5 rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors ${
          selectedValues.length > 0 ? 'text-blue-600 bg-blue-50 dark:bg-blue-900/30' : 'text-gray-400'
        }`}
      >
        <Filter className="w-3.5 h-3.5" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setIsOpen(false); }} />

          <div
            className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl z-50 p-3 animate-in fade-in zoom-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mb-3">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search unique values..."
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="max-h-56 overflow-y-auto space-y-0.5 mb-3 custom-scrollbar pr-1">
              {isLoading ? (
                <div className="flex flex-col items-center py-6 text-gray-500">
                  <Loader2 className="w-5 h-5 animate-spin mb-2" />
                  <span className="text-xs">Loading unique values...</span>
                </div>
              ) : filteredOptions.length === 0 ? (
                <div className="text-center py-6 text-xs text-gray-500 italic">No values match your search</div>
              ) : (
                <>
                  {!searchTerm && options.length > 0 && (
                    <label className="flex items-center space-x-2 px-2 py-2 hover:bg-gray-100 dark:hover:bg-gray-700/50 rounded-lg cursor-pointer transition-colors border-b border-gray-100 dark:border-gray-700 mb-1">
                      <input
                        type="checkbox"
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                        checked={selectedValues.length === options.length && options.length > 0}
                        onChange={handleSelectAll}
                      />
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Select All</span>
                    </label>
                  )}

                  {filteredOptions.map(opt => (
                    <label key={opt} className="flex items-center space-x-2 px-2 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                        checked={selectedValues.includes(opt)}
                        onChange={() => toggleValue(opt)}
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300 truncate" title={opt}>{opt}</span>
                    </label>
                  ))}
                </>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-700 pt-3 mt-1">
              <button
                onClick={() => {
                  onFilterChange([]);
                  setIsOpen(false);
                }}
                className="text-xs font-medium text-gray-500 hover:text-red-500 transition-colors"
              >
                Clear
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="px-4 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all active:scale-95"
              >
                Apply
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}