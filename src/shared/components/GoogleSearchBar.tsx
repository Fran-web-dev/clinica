import React, { useEffect, useRef, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import { normalizeSearchText } from '../utils/formatters';

interface GoogleSearchBarProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  storageKey: string;
  suggestions?: string[];
  className?: string;
}

const MAX_HISTORY = 8;

export const GoogleSearchBar: React.FC<GoogleSearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Buscar en tiempo real...',
  storageKey,
  suggestions = [],
  className = '',
}) => {
  const fullKey = `apliocon_search_history_${storageKey}`;
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(fullKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const persistHistory = (next: string[]) => {
    setHistory(next);
    try {
      localStorage.setItem(fullKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const saveTermToHistory = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    const normClean = normalizeSearchText(clean);
    const filtered = history.filter((item) => normalizeSearchText(item) !== normClean);
    const next = [clean, ...filtered].slice(0, MAX_HISTORY);
    persistHistory(next);
  };

  const removeHistoryItem = (e: React.MouseEvent, term: string) => {
    e.stopPropagation();
    e.preventDefault();
    const next = history.filter((item) => item !== term);
    persistHistory(next);
  };

  const clearAllHistory = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    persistHistory([]);
  };

  useEffect(() => {
    const onClickOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const normQuery = normalizeSearchText(value);

  const matchingHistory = history.filter(
    (item) => !normQuery || normalizeSearchText(item).includes(normQuery)
  );

  const matchingSuggestions = suggestions
    .filter(
      (s) =>
        normQuery &&
        normalizeSearchText(s).includes(normQuery) &&
        !matchingHistory.some((h) => normalizeSearchText(h) === normalizeSearchText(s))
    )
    .slice(0, 5);

  const combinedItems = [
    ...matchingHistory.map((text) => ({ text, isHistory: true })),
    ...matchingSuggestions.map((text) => ({ text, isHistory: false })),
  ].slice(0, 8);

  const showDropdown = open && combinedItems.length > 0;

  const handleSelect = (term: string) => {
    onChange(term);
    saveTermToHistory(term);
    setOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (!showDropdown) {
        setOpen(true);
        return;
      }
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % combinedItems.length);
    } else if (e.key === 'ArrowUp') {
      if (!showDropdown) return;
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev <= 0 ? combinedItems.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter') {
      if (showDropdown && highlightedIndex >= 0 && combinedItems[highlightedIndex]) {
        e.preventDefault();
        handleSelect(combinedItems[highlightedIndex].text);
      } else if (value.trim().length >= 2) {
        saveTermToHistory(value);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setHighlightedIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div
        className={`relative flex items-center transition-all ${
          showDropdown
            ? 'rounded-t-[20px] bg-white border border-b-0 border-[#dfe1e5] shadow-[0_4px_12px_rgba(32,33,36,0.14)] z-30'
            : 'rounded-full bg-[#f1f3f4] hover:bg-[#e8eaed] focus-within:bg-white border border-transparent focus-within:border-[#1a73e8] focus-within:shadow-[0_1px_6px_rgba(32,33,36,0.16)]'
        }`}
      >
        <Search className="ml-3.5 h-4 w-4 text-[#5f6368] shrink-0 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            if (value.trim().length >= 2) {
              saveTermToHistory(value);
            }
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setHighlightedIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full bg-transparent pl-2.5 pr-8 py-2 text-xs text-[#202124] focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              if (value.trim().length >= 2) {
                saveTermToHistory(value);
              }
              onChange('');
              inputRef.current?.focus();
            }}
            title="Limpiar búsqueda"
            className="mr-2 rounded-full p-1 text-[#5f6368] hover:bg-[#dadce0]/60 hover:text-[#202124] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full bg-white rounded-b-[20px] border border-t-0 border-[#dfe1e5] shadow-[0_8px_16px_rgba(32,33,36,0.18)] z-30 overflow-hidden pb-2">
          <div className="mx-3 border-t border-[#e8eaed] mb-1" />
          <ul className="max-h-64 overflow-y-auto">
            {combinedItems.map((item, idx) => {
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={`${item.isHistory ? 'h' : 's'}-${item.text}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(item.text);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2 text-xs cursor-pointer transition-colors ${
                    isHighlighted ? 'bg-[#f1f3f4]' : 'hover:bg-[#f8f9fa]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.isHistory ? (
                      <Clock className="h-3.5 w-3.5 text-[#70757a] shrink-0" />
                    ) : (
                      <Search className="h-3.5 w-3.5 text-[#70757a] shrink-0" />
                    )}
                    <span
                      className={`truncate ${
                        item.isHistory
                          ? 'text-[#52188c] font-normal'
                          : 'text-[#202124] font-normal'
                      }`}
                    >
                      {item.text}
                    </span>
                  </div>

                  {item.isHistory && (
                    <button
                      type="button"
                      onMouseDown={(e) => removeHistoryItem(e, item.text)}
                      title="Quitar del historial"
                      className="text-[11px] text-[#5f6368] hover:text-[#1a73e8] hover:underline px-1.5 py-0.5 rounded shrink-0 cursor-pointer"
                    >
                      Eliminar
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {matchingHistory.length > 0 && (
            <div className="mt-1 pt-1.5 px-3.5 border-t border-[#f1f3f4] flex items-center justify-between">
              <span className="text-[10px] text-[#70757a]">Búsquedas recientes</span>
              <button
                type="button"
                onMouseDown={clearAllHistory}
                className="text-[11px] text-[#5f6368] hover:text-[#1a73e8] cursor-pointer"
              >
                Borrar historial
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
