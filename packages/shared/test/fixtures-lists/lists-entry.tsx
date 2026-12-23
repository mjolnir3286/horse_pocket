// Custom list checks (#444). lists.ui.test.ts drives these from Chrome.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { addItemsToLists, createList, type NamedList } from '../../src/core/namedLists.ts';
import { useMultiSelect } from '../../src/ui/hooks/useMultiSelect.ts';
import { SelectionActionBar } from '../../src/ui/components/SelectionActionBar.tsx';
import { ListPickerSheet } from '../../src/ui/components/ListPickerSheet.tsx';
import { ListFilterBar } from '../../src/ui/components/ListFilterBar.tsx';
import { ListManagerSheet } from '../../src/ui/components/ListManagerSheet.tsx';
import { ActionMenu } from '../../src/ui/components/ActionMenu.tsx';
import { Pencil } from 'lucide-react';

const w = window as any;
w.opened = 0;
w.removed = 0;

function App() {
  const [lists, setLists] = useState<NamedList[]>([]);
  const [picking, setPicking] = useState(false);
  const [manager, setManager] = useState(false);
  const select = useMultiSelect();
  w.lists = lists;
  w.setManager = setManager;
  return (
    <div>
      <ListFilterBar lists={lists} value="all" onChange={() => {}} allLabel="Everything" />
      {['a', 'b'].map((id) => (
        <div key={id} id={id} className="card" {...select.itemProps(id)}>
          <button type="button" className="open" onClick={() => w.opened++}>
            Item {id}
          </button>
        </div>
      ))}
      <SelectionActionBar count={select.count} onExit={select.exit} onPrimary={() => setPicking(true)} onRemove={() => w.removed++} />
      <ListPickerSheet
        open={picking}
        onClose={() => setPicking(false)}
        lists={lists}
        onCreate={(name) => {
          const made = createList(lists, name);
          if (made) setLists(made.lists);
          return made?.list.id ?? null;
        }}
        onDone={(ids) => {
          setLists((current) => addItemsToLists(current, ids, select.selectedIds));
          setPicking(false);
          select.exit();
        }}
      />
      <ListManagerSheet<string>
        open={manager}
        onClose={() => setManager(false)}
        lists={lists}
        onListsChange={setLists}
        appId="demo"
        appName="Demo"
        listType="demo"
        getShareItems={(list) => list.itemIds}
        parseItem={(raw) => (typeof raw === 'string' ? raw : null)}
        onImport={(shared) => setLists((current) => createList(current, shared.name, { itemIds: shared.items })?.lists ?? current)}
        renderListContent={(list) => (
          <ul className="fixture-list-items">
            {list.itemIds.map((id) => (
              <li key={id}>
                <button type="button" className="fixture-item" onClick={() => w.opened++}>
                  Item {id}
                </button>
                <ActionMenu label={`More actions for ${id}`} items={[{ label: 'Open', icon: Pencil, onSelect: () => w.opened++ }]} />
              </li>
            ))}
          </ul>
        )}
      />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
w.hpReady = true;
