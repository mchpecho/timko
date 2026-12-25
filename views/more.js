import { h, field, toggleGroup, toast } from '../ui.js';
import { getEvents, load } from '../store.js';
import { getSetting, setSetting, replaceAll } from '../db.js';
import { exportJson, toCsv, parseImport, mergeEvents, dayKey } from '../logic.js';
import { fmtDate } from '../format.js';
import { applyTheme } from '../app.js';

const PALETTES = [['uhol', 'Uhoľná'], ['ocean', 'Oceán'], ['les', 'Les'], ['slivka', 'Slivka'], ['terakota', 'Terakota']];
const swatch = (palette) => h('span', { class: 'swatch', 'data-palette': palette, 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));

const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
const BACKUP_REMINDER_DAYS = 14;

async function saveFile(name, mime, text) {
  const file = new File([text], name, { type: mime });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const profileNow = async () => Object.fromEntries(await Promise.all(['name', 'birth', 'sex'].map(async (k) => [k, await getSetting(k)])));

export function renderMore(root) {
  let alive = true;
  const draw = async () => {
    const [name, birth, sex, theme, lastBackup, palette] = await Promise.all(['name', 'birth', 'sex', 'theme', 'lastBackup', 'palette'].map(getSetting));
    // the service worker serves this from the installed cache, so it is the version the user actually runs
    const version = await fetch('VERSION').then((r) => (r.ok ? r.text() : '')).catch(() => '');
    if (!alive) return;
    const stale = getEvents().length > 0 && (!lastBackup || Date.now() - lastBackup > BACKUP_REMINDER_DAYS * 86400000);

    const nameF = field({ label: 'Meno', name: 'child-name', value: name ?? '' });
    nameF.input.maxLength = 40;
    nameF.input.addEventListener('change', () => setSetting('name', nameF.input.value.trim()));
    const birthF = field({ label: 'Dátum narodenia', name: 'child-birth', type: 'date', value: birth ?? '' });
    birthF.input.max = dayKey(Date.now());
    birthF.input.addEventListener('change', () => setSetting('birth', birthF.input.value || null));

    const exportBackup = async () => {
      try {
        await saveFile(`baby-tracker-${dayKey(Date.now())}.json`, 'application/json', exportJson(getEvents(), await profileNow()));
      } catch (err) {
        if (err.name === 'AbortError') return;
        toast('Zálohu sa nepodarilo uložiť.');
        return;
      }
      await setSetting('lastBackup', Date.now());
      draw();
    };
    const exportCsv = async () => {
      try { await saveFile(`baby-tracker-${dayKey(Date.now())}.csv`, 'text/csv', toCsv(getEvents())); } catch (err) { if (err.name !== 'AbortError') toast('Súbor sa nepodarilo uložiť.'); }
    };
    const picker = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'Súbor zálohy' });
    picker.addEventListener('change', async () => {
      const file = picker.files[0];
      picker.value = '';
      if (!file) return;
      if (file.size > MAX_IMPORT_BYTES) return toast('Súbor je príliš veľký.');
      const result = parseImport(await file.text());
      if (result.error) return toast('Súbor nie je záloha.');
      const before = getEvents();
      const merged = mergeEvents(before, result.events);
      try { await replaceAll(merged); } catch { return toast('Import sa nepodaril, údaje ostali nezmenené.'); }
      // an import never overwrites what is already set on this device
      const local = await profileNow();
      for (const [k, v] of Object.entries(result.profile)) if (!local[k]) await setSetting(k, v);
      await load();
      draw();
      toast(`Pridané záznamy: ${merged.length - before.length}, preskočené: ${result.skipped}`);
    });

    root.replaceChildren(
      h('div', { class: 'section-head' }, h('h2', {}, 'Dieťa')),
      h('div', { class: 'card' }, ...nameF.nodes, ...birthF.nodes,
        h('p', { class: 'field-label' }, 'Pohlavie'),
        toggleGroup('segmented', '', [['boys', 'Chlapec'], ['girls', 'Dievča']], sex, (v) => setSetting('sex', v))),
      h('div', { class: 'section-head' }, h('h2', {}, 'Vzhľad')),
      toggleGroup('segmented', '', [['light', 'Svetlý'], ['dark', 'Tmavý'], ['system', 'Systém']], theme ?? 'light', async (v) => { await setSetting('theme', v); applyTheme(); }),
      h('p', { class: 'field-label' }, 'Farby'),
      toggleGroup('chips', 'chip', PALETTES.map(([v, label]) => [v, [swatch(v), label]]), palette ?? 'uhol', async (v) => { await setSetting('palette', v); applyTheme(); }),
      h('div', { class: 'section-head' }, h('h2', {}, 'Záloha'), h('span', {}, lastBackup ? `posledná ${fmtDate(lastBackup)}` : 'zatiaľ žiadna')),
      ...(stale ? [h('div', { class: 'card' }, h('strong', {}, `Zálohu ste nerobili ${lastBackup ? `viac ako ${BACKUP_REMINDER_DAYS} dní` : 'ešte ani raz'}`))] : []),
      h('button', { type: 'button', class: 'btn', onclick: exportBackup }, 'Exportovať zálohu'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => picker.click() }, 'Importovať zálohu'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: exportCsv }, 'Exportovať CSV'),
      picker,
      ...(version ? [h('p', { class: 'hint' }, `Verzia ${version.trim()}`)] : []));
  };
  draw();
  return () => { alive = false; };
}
