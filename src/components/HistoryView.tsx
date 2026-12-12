import { useMemo, useState } from 'react';
import {
  Bookmark,
  Download,
  Play,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AppSettings,
  HistoryCategory,
  HistoryItem,
  SavedFormula,
} from '../types/calculator';
import { formatDisplayNumber, getTranslation } from '../i18n/translations';

interface HistoryViewProps {
  settings: AppSettings;
  history: HistoryItem[];
  savedFormulas: SavedFormula[];
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onRunExpression: (expression: string, category: HistoryCategory) => void;
  onDeleteFormula: (id: string) => void;
}

export function HistoryView({
  settings,
  history,
  savedFormulas,
  onToggleFavorite,
  onDeleteItem,
  onClearAll,
  onRunExpression,
  onDeleteFormula,
}: HistoryViewProps) {
  const t = getTranslation(settings.language);
  const [subTab, setSubTab] = useState<'history' | 'formulas'>('history');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<HistoryCategory | 'all'>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (favoritesOnly && !item.favorite) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.expression.toLowerCase().includes(q) &&
        !item.result.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, favoritesOnly, history, search]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ history, savedFormulas }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calculator-history-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium ${
              subTab === 'history'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.historyTitle} ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('formulas')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 ${
              subTab === 'formulas'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{t.savedFormulasTitle} ({savedFormulas.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.exportHistory}</span>
          </button>
          {subTab === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.clearHistory}</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'history' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-3 left-3.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchHistory}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as HistoryCategory | 'all')}
              aria-label="Filter history category"
              className="px-3 py-2 rounded-xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
            >
              <option value="all">{t.allCategories}</option>
              <option value="standard">Standard</option>
              <option value="scientific">Scientific</option>
              <option value="solver">Solver</option>
              <option value="calculus">Calculus</option>
              <option value="matrix">Matrix</option>
            </select>
            <button
              type="button"
              onClick={() => setFavoritesOnly((f) => !f)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border ${
                favoritesOnly
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                  : 'bg-white dark:bg-[#0A1226] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>{t.favoritesOnly}</span>
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.noHistory}
            </div>
          ) : (
            <div className="space-y-2.5" data-testid="history-list">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1" dir="ltr">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize">{item.category}</span>
                      <span>·</span>
                      <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="font-mono text-sm text-slate-600 dark:text-slate-300 truncate mt-1">
                      {item.expression}
                    </div>
                    <div className="font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                      = {formatDisplayNumber(item.result, settings.numeralFormat)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Run ${item.expression}`}
                      onClick={() => onRunExpression(item.expression, item.category)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-blue-600 dark:text-blue-400 hover:bg-blue-500/15"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Favorite ${item.expression}`}
                      onClick={() => onToggleFavorite(item.id)}
                      className={`p-2 rounded-xl bg-slate-100 dark:bg-slate-900 ${
                        item.favorite ? 'text-amber-500' : 'text-slate-400'
                      }`}
                    >
                      <Star className="w-4 h-4" fill={item.favorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.expression}`}
                      onClick={() => onDeleteItem(item.id)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : savedFormulas.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {settings.language === 'fa' || settings.language === 'ar'
            ? 'هنوز فرمولی ذخیره نکرده‌اید. می‌توانید از ماشین‌حساب یا هوش مصنوعی فرمول‌ها را ذخیره کنید.'
            : 'No saved formulas yet. Save formulas from the Calculator or Math AI.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {savedFormulas.map((f) => (
            <div
              key={f.id}
              className="p-4 rounded-2xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {f.name}
                </div>
                <div className="font-mono text-xs text-blue-600 dark:text-blue-400 truncate mt-1" dir="ltr">
                  {f.expression}
                </div>
                {f.description && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {f.description}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Load ${f.name}`}
                  onClick={() => onRunExpression(f.expression, 'scientific')}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-blue-600 dark:text-blue-400"
                >
                  <Play className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${f.name}`}
                  onClick={() => onDeleteFormula(f.id)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
