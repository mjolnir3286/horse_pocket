import './style.css';
import { mountLegalNotice } from '@hp/shared';
import { PORTAL_APPS, PORTAL_META, type PortalTile } from './apps';
import { appUrl, renderFooter, renderHeader } from './chrome';
import { setupCoinFlip } from './coin-flip';
import {
  DEFAULT_PREFERENCES,
  defaultOrder,
  isCustomized,
  loadPreferences,
  moveAppId,
  resolveAppOrder,
  savePreferences,
  stepAppId,
  type PortalPreferences,
  type TileSize,
} from './customize';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Matches Lucide Pencil icon used across Horse Pocket apps.
const pencilSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
  <path d="m15 5 4 4" />
</svg>`;

const DRAG_START_PX = 4;

const appsById = new Map<string, PortalTile>(PORTAL_APPS.map((app) => [app.id, app]));
const alphaIds = defaultOrder(PORTAL_APPS);

function tileHtml(app: PortalTile): string {
  return `
    <a
      class="app-tile"
      data-app-id="${escapeHtml(app.id)}"
      href="${escapeHtml(appUrl(app.path))}"
      aria-label="${escapeHtml(app.name)}"
      title="${escapeHtml(`${app.name} — ${app.blurb}`)}"
    >
      <span class="app-tile-icon"><img class="app-tile-img" src="${escapeHtml(app.iconUrl)}" alt="" width="68" height="68" /></span>
      <span class="app-tile-name">${escapeHtml(app.name)}</span>
      <span class="app-tile-blurb">${escapeHtml(app.blurb)}</span>
    </a>
  `;
}

function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

function clonePrefs(prefs: PortalPreferences): PortalPreferences {
  return {
    order: prefs.order ? [...prefs.order] : null,
    size: prefs.size,
  };
}

const rootEl = document.getElementById('app');
if (rootEl) {
  let savedPrefs: PortalPreferences = loadPreferences();
  let draftPrefs: PortalPreferences = clonePrefs(savedPrefs);
  let orderedApps = resolveAppOrder(PORTAL_APPS, savedPrefs.order);
  let isEditing = false;

  rootEl.innerHTML = `
    <div class="portal-shell" id="portal-shell">
      ${renderHeader({ isHome: true })}

      <main class="portal-main">
        <div class="portal-toolbar">
          <p class="portal-intro">${PORTAL_META.intro}</p>
          <button
            type="button"
            class="ghost-btn icon-btn portal-edit-btn"
            id="portal-edit-btn"
            aria-label="Edit apps"
            title="Edit apps"
          >
            ${pencilSvg}
          </button>
        </div>

        <section
          class="portal-edit-panel"
          id="portal-edit-panel"
          aria-label="Edit apps"
          hidden
        >
          <div class="portal-edit-controls">
            <div class="portal-size-group" role="group" aria-label="Tile size">
              <button type="button" class="portal-size-btn" data-size="normal" aria-pressed="true">Normal</button>
              <button type="button" class="portal-size-btn" data-size="compact" aria-pressed="false">Compact</button>
            </div>
            <button type="button" class="secondary-btn portal-reset-btn" id="portal-reset-btn">Reset</button>
          </div>
          <p class="portal-edit-hint">Drag tiles to reorder, or use Arrow keys.</p>
        </section>

        <nav class="launcher-grid" id="portal-launcher-grid" aria-label="Apps">
          ${orderedApps.map(tileHtml).join('')}
        </nav>

        <p class="visually-hidden" id="portal-status" aria-live="polite" aria-atomic="true"></p>
      </main>

      ${renderFooter()}
    </div>

    <div class="portal-edit-bar" id="portal-edit-bar" role="region" aria-label="Save app layout" hidden>
      <div class="portal-edit-bar-inner hp-form-actions">
        <button type="button" class="secondary-btn" id="portal-cancel-btn">Cancel</button>
        <button type="button" class="primary-btn" id="portal-save-btn">Save</button>
      </div>
    </div>
  `;

  const shellEl = document.getElementById('portal-shell') as HTMLElement;
  const grid = document.getElementById('portal-launcher-grid') as HTMLElement;
  const editBtn = document.getElementById('portal-edit-btn') as HTMLButtonElement;
  const editPanel = document.getElementById('portal-edit-panel') as HTMLElement;
  const editBar = document.getElementById('portal-edit-bar') as HTMLElement;
  const resetBtn = document.getElementById('portal-reset-btn') as HTMLButtonElement;
  const cancelBtn = document.getElementById('portal-cancel-btn') as HTMLButtonElement;
  const saveBtn = document.getElementById('portal-save-btn') as HTMLButtonElement;
  const statusEl = document.getElementById('portal-status') as HTMLElement;
  const sizeButtons = [...editPanel.querySelectorAll<HTMLButtonElement>('.portal-size-btn')];

  function activePrefs(): PortalPreferences {
    return isEditing ? draftPrefs : savedPrefs;
  }

  function announce(message: string): void {
    statusEl.textContent = '';
    queueMicrotask(() => {
      statusEl.textContent = message;
    });
  }

  function syncUi(): void {
    const current = activePrefs();
    shellEl.classList.toggle('is-editing', isEditing);
    grid.classList.toggle('launcher-grid--compact', current.size === 'compact');
    grid.classList.toggle('is-editing', isEditing);
    editBtn.hidden = isEditing;
    editPanel.hidden = !isEditing;
    editBar.hidden = !isEditing;
    for (const el of grid.querySelectorAll<HTMLElement>('.app-tile')) {
      el.draggable = !isEditing;
    }
    for (const btn of sizeButtons) {
      const active = btn.dataset.size === current.size;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-active', active);
    }
    resetBtn.disabled = !isCustomized(PORTAL_APPS, draftPrefs);
  }

  function applyOrderToDom(ids: readonly string[]): void {
    const tilesById = new Map<string, HTMLElement>();
    for (const el of grid.querySelectorAll<HTMLElement>('.app-tile')) {
      const id = el.dataset.appId;
      if (id) tilesById.set(id, el);
    }
    for (const id of ids) {
      const el = tilesById.get(id);
      if (el) grid.appendChild(el);
    }
  }

  function setDraftOrder(nextIds: string[]): void {
    orderedApps = nextIds.map((id) => appsById.get(id)!).filter(Boolean);
    draftPrefs = {
      ...draftPrefs,
      order: sameOrder(nextIds, alphaIds) ? null : nextIds,
    };
    applyOrderToDom(nextIds);
    syncUi();
  }

  function setDraftSize(size: TileSize): void {
    if (draftPrefs.size === size) return;
    draftPrefs = { ...draftPrefs, size };
    syncUi();
  }

  // Edit-mode drag & keyboard reorder state (only attached while isEditing is true).
  let activePointerId: number | null = null;
  let dragTile: HTMLElement | null = null;
  let dragId: string | null = null;
  let isDragging = false;
  let startX = 0;
  let startY = 0;

  function endDragging(): void {
    if (dragTile) {
      dragTile.classList.remove('is-dragging');
      if (activePointerId !== null) {
        try {
          if (dragTile.hasPointerCapture(activePointerId)) {
            dragTile.releasePointerCapture(activePointerId);
          }
        } catch {
          // Ignore.
        }
      }
    }
    activePointerId = null;
    dragTile = null;
    dragId = null;
    isDragging = false;
  }

  function tileIdAtPoint(clientX: number, clientY: number): string | null {
    for (const el of grid.querySelectorAll<HTMLElement>('.app-tile')) {
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        return el.dataset.appId ?? null;
      }
    }
    return null;
  }

  function onPointerDown(e: PointerEvent): void {
    if (!isEditing) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const tile = (e.target as HTMLElement | null)?.closest<HTMLElement>('.app-tile');
    const id = tile?.dataset.appId;
    if (!tile || !id) return;

    endDragging();
    activePointerId = e.pointerId;
    dragTile = tile;
    dragId = id;
    startX = e.clientX;
    startY = e.clientY;
  }

  function onPointerMove(e: PointerEvent): void {
    if (!isEditing || activePointerId !== e.pointerId || !dragTile || !dragId) return;

    if (!isDragging) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_START_PX) return;
      isDragging = true;
      dragTile.classList.add('is-dragging');
      try {
        dragTile.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer already ended.
      }
    }

    e.preventDefault();
    const targetId = tileIdAtPoint(e.clientX, e.clientY);
    if (targetId && targetId !== dragId) {
      const currentIds = orderedApps.map((a) => a.id);
      const nextIds = moveAppId(currentIds, dragId, targetId);
      if (!sameOrder(currentIds, nextIds)) {
        setDraftOrder(nextIds);
      }
    }
  }

  function onPointerEnd(e: PointerEvent): void {
    if (activePointerId !== e.pointerId) return;
    endDragging();
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (!isEditing || e.ctrlKey || e.metaKey) return;
    let delta: -1 | 1 | 0 = 0;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') delta = -1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') delta = 1;
    if (delta === 0) return;

    const tile = (e.target as HTMLElement | null)?.closest<HTMLElement>('.app-tile');
    const id = tile?.dataset.appId;
    if (!tile || !id) return;

    e.preventDefault();
    const currentIds = orderedApps.map((a) => a.id);
    const nextIds = stepAppId(currentIds, id, delta);
    if (sameOrder(currentIds, nextIds)) return;

    setDraftOrder(nextIds);
    tile.focus();
    const app = appsById.get(id);
    const pos = nextIds.indexOf(id) + 1;
    if (app) announce(`Moved ${app.name} to position ${pos} of ${nextIds.length}.`);
  }

  function onClickInEditMode(e: MouseEvent): void {
    if (!isEditing) return;
    const tile = (e.target as HTMLElement | null)?.closest<HTMLElement>('.app-tile');
    if (tile) e.preventDefault();
  }

  function onContextMenuInEditMode(e: MouseEvent): void {
    if (!isEditing) return;
    const tile = (e.target as HTMLElement | null)?.closest<HTMLElement>('.app-tile');
    if (tile) e.preventDefault();
  }

  function attachEditHandlers(): void {
    grid.addEventListener('pointerdown', onPointerDown);
    grid.addEventListener('pointermove', onPointerMove);
    grid.addEventListener('pointerup', onPointerEnd);
    grid.addEventListener('pointercancel', onPointerEnd);
    grid.addEventListener('keydown', onKeyDown);
    grid.addEventListener('click', onClickInEditMode);
    grid.addEventListener('contextmenu', onContextMenuInEditMode);
  }

  function detachEditHandlers(): void {
    endDragging();
    grid.removeEventListener('pointerdown', onPointerDown);
    grid.removeEventListener('pointermove', onPointerMove);
    grid.removeEventListener('pointerup', onPointerEnd);
    grid.removeEventListener('pointercancel', onPointerEnd);
    grid.removeEventListener('keydown', onKeyDown);
    grid.removeEventListener('click', onClickInEditMode);
    grid.removeEventListener('contextmenu', onContextMenuInEditMode);
  }

  function enterEditMode(): void {
    if (isEditing) return;
    draftPrefs = clonePrefs(savedPrefs);
    isEditing = true;
    attachEditHandlers();
    syncUi();
  }

  function exitEditMode(commit: boolean): void {
    if (!isEditing) return;
    if (commit) {
      savedPrefs = clonePrefs(draftPrefs);
      savePreferences(savedPrefs);
    } else {
      draftPrefs = clonePrefs(savedPrefs);
      orderedApps = resolveAppOrder(PORTAL_APPS, savedPrefs.order);
      applyOrderToDom(orderedApps.map((a) => a.id));
    }
    isEditing = false;
    detachEditHandlers();
    syncUi();
    editBtn.focus();
  }

  editBtn.addEventListener('click', enterEditMode);
  saveBtn.addEventListener('click', () => {
    exitEditMode(true);
    announce('App layout saved.');
  });
  cancelBtn.addEventListener('click', () => {
    exitEditMode(false);
    announce('Edit cancelled.');
  });

  for (const btn of sizeButtons) {
    btn.addEventListener('click', () => {
      const size = btn.dataset.size === 'compact' ? 'compact' : 'normal';
      setDraftSize(size);
    });
  }

  resetBtn.addEventListener('click', () => {
    draftPrefs = { ...DEFAULT_PREFERENCES };
    orderedApps = resolveAppOrder(PORTAL_APPS, null);
    applyOrderToDom(orderedApps.map((a) => a.id));
    syncUi();
    announce('Reset to alphabetical order and Normal size. Tap Save to keep.');
  });

  syncUi();
  setupCoinFlip(rootEl);
  mountLegalNotice({ portalBase: import.meta.env.BASE_URL || '/' });
}
