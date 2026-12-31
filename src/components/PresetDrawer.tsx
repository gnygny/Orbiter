import React, { useMemo, useRef, useState } from 'react';
import { Download, Heart, Plus, Search, Upload, X } from 'lucide-react';
import { getScaleById } from '../synth/scales';
import { PRESET_CATEGORIES, type MonkPatch, type PresetCategory } from '../synth/types';
import { safeFilename, triggerDownload } from '../synth/wavEncoder';

interface PresetDrawerProps {
  open: boolean;
  presets: MonkPatch[];
  userPresets: MonkPatch[];
  favorites: string[];
  activeId: string;
  currentPatch: MonkPatch;
  onSelect: (patch: MonkPatch) => void;
  onToggleFavorite: (id: string) => void;
  onSaveUserPreset: (name: string) => void;
  onImportPreset: (patch: MonkPatch) => void;
  onClose: () => void;
}

export function PresetDrawer({
  open,
  presets,
  userPresets,
  favorites,
  activeId,
  currentPatch,
  onSelect,
  onToggleFavorite,
  onSaveUserPreset,
  onImportPreset,
  onClose,
}: PresetDrawerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'ALL' | 'FAV' | 'USER' | PresetCategory>('ALL');
  const [saveName, setSaveName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const allPresets = useMemo(() => [...userPresets, ...presets], [userPresets, presets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPresets.filter((p) => {
      if (category === 'FAV' && !favorites.includes(p.id)) return false;
      if (category === 'USER' && !p.isUser && !p.isAi) return false;
      if (category !== 'ALL' && category !== 'FAV' && category !== 'USER' && p.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.voice1.engine.toLowerCase().includes(q) ||
        getScaleById(p.scaleId).name.toLowerCase().includes(q)
      );
    });
  }, [allPresets, category, favorites, query]);

  if (!open) return null;

  const handleExportCurrent = () => {
    const blob = new Blob([JSON.stringify(currentPatch, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `${safeFilename(currentPatch.name)}.monk.json`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as MonkPatch;
      if (!parsed.name || !Array.isArray(parsed.clusters) || parsed.clusters.length !== 3) {
        setImportError('Invalid .monk preset file format.');
        return;
      }
      onImportPreset({ ...parsed, id: `user-${Date.now()}`, isUser: true });
    } catch {
      setImportError('Could not read preset JSON file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={onClose}>
      <aside
        role="dialog"
        aria-label="Preset library"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] h-full flex flex-col bg-[var(--monk-panel)] border-l border-[var(--monk-border-strong)] shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--monk-border)]">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--monk-text)]">
              Preset Library
            </h2>
            <p className="text-xs text-[var(--monk-text-muted)]">
              {presets.length} factory patches · {userPresets.length} saved · .monk JSON import &amp; export
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preset library"
            className="p-2 rounded border border-[var(--monk-border)] text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Save row */}
        <div className="p-4 space-y-3 border-b border-[var(--monk-border)]">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--monk-text-dim)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, scale, voice, or world..."
              aria-label="Search presets"
              className="w-full h-9 pl-9 pr-3 rounded-md bg-[var(--monk-well)] border border-[var(--monk-border)] text-sm text-[var(--monk-text)] placeholder:text-[var(--monk-text-dim)] focus-visible:outline-2 focus-visible:outline-[var(--monk-accent)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Save current patch as..."
              aria-label="New preset name"
              className="flex-1 h-8 px-2.5 rounded bg-[var(--monk-well)] border border-[var(--monk-border)] text-xs text-[var(--monk-text)] placeholder:text-[var(--monk-text-dim)]"
            />
            <button
              type="button"
              onClick={() => {
                const name = saveName.trim() || `${currentPatch.name} Copy`;
                onSaveUserPreset(name);
                setSaveName('');
              }}
              className="flex items-center gap-1 h-8 px-3 rounded bg-[var(--monk-accent)] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={handleExportCurrent}
              title="Export current patch as .monk.json"
              className="flex items-center gap-1 h-8 px-2.5 rounded border border-[var(--monk-border-strong)] text-xs text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Import .monk.json preset"
              className="flex items-center gap-1 h-8 px-2.5 rounded border border-[var(--monk-border-strong)] text-xs text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input ref={fileRef} type="file" accept=".json,.monk" className="hidden" onChange={handleImportFile} />
          </div>
          {importError && <p className="text-xs text-red-400">{importError}</p>}

          {/* Category filter tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {(['ALL', 'FAV', 'USER', ...PRESET_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  category === cat
                    ? 'border-[var(--monk-accent)] bg-[var(--monk-accent-soft)] text-[var(--monk-text)]'
                    : 'border-transparent text-[var(--monk-text-muted)] hover:text-[var(--monk-text)]'
                }`}
              >
                {cat === 'ALL' ? `All (${allPresets.length})` : cat === 'FAV' ? `Saved (${favorites.length})` : cat === 'USER' ? `User (${userPresets.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Results list */}
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--monk-border)]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--monk-text-muted)]">
              No matching presets found.
            </div>
          ) : (
            filtered.map((p) => {
              const isActive = p.id === activeId;
              const isFav = favorites.includes(p.id);
              const scaleName = getScaleById(p.scaleId).name;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-3 px-5 py-3 transition-colors ${
                    isActive ? 'bg-[var(--monk-accent-soft)]' : 'hover:bg-[var(--monk-panel-elevated)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(p)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-[11px] text-[var(--monk-text-dim)]">
                        {p.isAi ? 'AI' : p.isUser ? 'USR' : String(p.index).padStart(3, '0')}
                      </span>
                      <span className="font-medium text-sm text-[var(--monk-text)] truncate">
                        {p.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--monk-text-muted)] truncate mt-0.5">
                      {p.category} · {scaleName} · {p.voice1.engine} · {p.bpm} BPM
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(p.id)}
                    aria-label={isFav ? `Remove ${p.name} from favorites` : `Favorite ${p.name}`}
                    className={`p-1.5 rounded transition-colors ${
                      isFav ? 'text-[var(--monk-accent)]' : 'text-[var(--monk-text-dim)] hover:text-[var(--monk-text)]'
                    }`}
                  >
                    <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
