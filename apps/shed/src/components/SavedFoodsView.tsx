import { useEffect, useMemo, useState } from 'react';
import { FileDown, Info, ListPlus, Share2, Trash2 } from 'lucide-react';
import {
  ActionMenu,
  FullScreenView,
  HeaderSearch,
  downloadTextFile,
  shareOrDownloadTextFile,
  ListImportButton,
  SelectionActionBar,
  buildCatalogFile,
  catalogFilename,
  parseSharedCatalogImport,
  useMultiSelect,
  EmptyMatches,
  applyListQuery,
} from '@hp/shared';
import { savedFoodsQuery } from '../lib/listSearch';
import type { FoodItem } from '../lib/storage';
import { SAVED_FOODS_LIST_TYPE, parseSharedFood, toSharedFood } from '../lib/meals';

interface SavedFoodsViewProps {
  open: boolean;
  onClose: () => void;
  appId: string;
  appName: string;
  foods: readonly FoodItem[];
  onOpenFood: (food: FoodItem, trigger: HTMLElement) => void;
  /** Opens "Add to meal..." for these foods. */
  onAddToMeal: (foodIds: string[]) => void;
  onDelete: (foodIds: string[]) => void;
  /** Merges foods from a saved foods file. Returns how many were new. */
  onImport: (items: ReturnType<typeof parseSharedFood>[]) => number;
}

const count = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

/** Saved foods from the side menu (#444): Import, Save file, and Share for the whole list, a ⋮ menu on each food, and touch-and-hold multi-select. */
export function SavedFoodsView({ open, onClose, appId, appName, foods, onOpenFood, onAddToMeal, onDelete, onImport }: SavedFoodsViewProps) {
  const select = useMultiSelect();
  const catalogFile = () => {
    const file = buildCatalogFile({ app: appId, listType: SAVED_FOODS_LIST_TYPE, items: foods.map(toSharedFood) });
    return { filename: catalogFilename(appId, SAVED_FOODS_LIST_TYPE), text: JSON.stringify(file, null, 2), title: 'Saved foods' };
  };
  const { prune, exit } = select;
  const [query, setQuery] = useState('');
  const shown = useMemo(() => (query.trim() ? applyListQuery(foods, savedFoodsQuery(query)) : foods), [foods, query]);
  useEffect(() => prune(shown.map((f) => f.id)), [shown, prune]);
  useEffect(() => {
    if (!open) {
      exit();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
      setQuery('');
    }
  }, [open, exit]);

  return (
    <>
      <FullScreenView open={open} onClose={onClose} kicker="Menu" title="Saved foods" className="hp-item-manager hp-item-manager-full hp-list-detail shed-library-view" layout="chrome">
        {foods.length > 0 && (
          <div className="shed-library-header-search">
            <HeaderSearch tabKey="saved-foods" mode="local" value={query} onValueChange={setQuery} label="Search saved foods" placeholder="Search saved foods" />
          </div>
        )}
        <div className="shed-library-body">
        <div className="hp-list-manager-tools shed-library-tools">
          <ListImportButton
            onText={(text) => {
              const result = parseSharedCatalogImport(text, { app: appId, appName, listType: SAVED_FOODS_LIST_TYPE, parseItem: parseSharedFood });
              if (!result.ok) return { ok: false, message: result.error };
              const added = onImport(result.items);
              return { ok: true, message: added ? 'Imported ' + count(added, 'saved food', 'saved foods') + '.' : 'Every food in that file is already saved.' };
            }}
          />
          <button type="button" className="secondary-btn drawer-data-btn" onClick={() => { const file = catalogFile(); downloadTextFile(file.filename, file.text); }}>
            <FileDown size={15} aria-hidden="true" />
            Save file
          </button>
          <button type="button" className="secondary-btn drawer-data-btn" onClick={() => void shareOrDownloadTextFile(catalogFile())}>
            <Share2 size={15} aria-hidden="true" />
            Share
          </button>
        </div>
        {foods.length === 0 ? (
          <p className="muted">No saved foods yet.</p>
        ) : shown.length === 0 ? (
          <EmptyMatches listName="saved foods" />
        ) : (
          <ul className="hp-item-manager-list hp-list-manager-list" aria-label="Saved foods">
            {shown.map((food) => (
              <li key={food.id} className="hp-item-manager-row hp-list-manager-row shed-food-row" {...select.itemProps(food.id)}>
                <div className="hp-item-manager-line hp-list-manager-line">
                  <button
                    type="button"
                    className="hp-list-manager-open shed-food-open"
                    onClick={(e) => onOpenFood(food, e.currentTarget)}
                  >
                    <span className="hp-list-manager-name">{food.name}</span>
                    {food.servingSize && <span className="muted small shed-food-serving">{food.servingSize}</span>}
                  </button>
                  <ActionMenu
                    label={'More actions for ' + food.name}
                    items={[
                      { label: 'Add to meal...', icon: ListPlus, onSelect: () => onAddToMeal([food.id]) },
                      { label: 'Details', icon: Info, onSelect: () => onOpenFood(food, document.activeElement as HTMLElement) },
                      { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete([food.id]) },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        </div>
      </FullScreenView>
      {open && (
        <SelectionActionBar
          count={select.count}
          onExit={exit}
          primaryLabel="Add to meal..."
          onPrimary={() => {
            onAddToMeal(select.selectedIds);
          }}
          extraActions={
            <button
              type="button"
              className="secondary-btn icon-btn"
              aria-label="Delete"
              title="Delete"
              onClick={() => {
                onDelete(select.selectedIds);
                exit();
              }}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          }
        />
      )}
    </>
  );
}
