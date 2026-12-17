'use strict';
/*
 * Base de datos local: guarda todo en el navegador (localStorage) y
 * expone la misma "API" que tenía el servidor, así la app funciona
 * sin internet y sin computadora.
 */
const LocalDB = (() => {
  const KEY = 'gastos.data.v1';
  const TYPES = ['ingreso', 'egreso'];
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MONTH_RE = /^\d{4}-\d{2}$/;

  const DEFAULT_CATEGORIES = [
    ['Comida', 'egreso', '🍔', '#ef4444'],
    ['Supermercado', 'egreso', '🛒', '#f97316'],
    ['Transporte', 'egreso', '🚌', '#eab308'],
    ['Vivienda', 'egreso', '🏠', '#84cc16'],
    ['Servicios', 'egreso', '💡', '#14b8a6'],
    ['Salud', 'egreso', '💊', '#06b6d4'],
    ['Educación', 'egreso', '📚', '#3b82f6'],
    ['Ocio', 'egreso', '🎬', '#8b5cf6'],
    ['Ropa', 'egreso', '👕', '#d946ef'],
    ['Otros gastos', 'egreso', '📦', '#64748b'],
    ['Sueldo', 'ingreso', '💼', '#10b981'],
    ['Freelance', 'ingreso', '💻', '#22c55e'],
    ['Inversiones', 'ingreso', '📈', '#0ea5e9'],
    ['Regalos', 'ingreso', '🎁', '#f43f5e'],
    ['Otros ingresos', 'ingreso', '💰', '#a3a3a3'],
  ];

  class HttpError extends Error {}

  function fresh() {
    const categories = DEFAULT_CATEGORIES.map(([name, type, icon, color], i) => ({ id: i + 1, name, type, icon, color }));
    return { version: 1, nextId: categories.length + 1, categories, transactions: [] };
  }

  let data;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      data = raw ? JSON.parse(raw) : null;
    } catch { data = null; }
    if (!data || !Array.isArray(data.categories) || !Array.isArray(data.transactions)) data = fresh();
    return data;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch { throw new HttpError('No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado'); }
  }
  load();

  /* ---------- utilidades ---------- */
  const round2 = n => Math.round(n * 100) / 100;
  function monthRange(month) {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return [`${month}-01`, `${month}-${String(last).padStart(2, '0')}`];
  }
  function shiftMonth(month, delta) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  const catById = id => data.categories.find(c => c.id === id);
  function withCategory(t) {
    const c = t.category_id != null ? catById(t.category_id) : null;
    return { ...t, category: c ? c.name : null, icon: c ? c.icon : null, color: c ? c.color : null };
  }
  const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id);

  function validateTx(body) {
    const type = body.type;
    const amount = Number(body.amount);
    const date = body.date;
    const description = String(body.description ?? '').trim().slice(0, 200);
    const categoryId = body.category_id == null || body.category_id === '' ? null : Number(body.category_id);
    if (!TYPES.includes(type)) throw new HttpError('El tipo debe ser "ingreso" o "egreso"');
    if (!Number.isFinite(amount) || amount <= 0) throw new HttpError('El monto debe ser un número mayor a 0');
    if (typeof date !== 'string' || !DATE_RE.test(date) || Number.isNaN(Date.parse(date))) throw new HttpError('Fecha inválida');
    if (categoryId !== null) {
      const cat = catById(categoryId);
      if (!cat) throw new HttpError('La categoría no existe');
      if (cat.type !== type) throw new HttpError('La categoría no corresponde al tipo de movimiento');
    }
    return { type, amount: round2(amount), date, description, category_id: categoryId };
  }

  /* ---------- consultas ---------- */
  function listTransactions(q = {}) {
    let rows = data.transactions;
    if (q.month && MONTH_RE.test(q.month)) {
      const [from, to] = monthRange(q.month);
      rows = rows.filter(t => t.date >= from && t.date <= to);
    }
    if (TYPES.includes(q.type)) rows = rows.filter(t => t.type === q.type);
    if (q.category_id) rows = rows.filter(t => t.category_id === Number(q.category_id));
    rows = rows.map(withCategory);
    if (q.q) {
      const needle = q.q.toLocaleLowerCase('es');
      rows = rows.filter(t => (t.description + ' ' + (t.category || '')).toLocaleLowerCase('es').includes(needle));
    }
    return rows.sort(byDateDesc);
  }

  function summary(month) {
    if (!MONTH_RE.test(month || '')) month = new Date().toISOString().slice(0, 7);
    const [from, to] = monthRange(month);
    const inMonth = data.transactions.filter(t => t.date >= from && t.date <= to);
    let ingresos = 0, egresos = 0;
    const groups = new Map();
    for (const t of inMonth) {
      if (t.type === 'ingreso') ingresos += t.amount; else egresos += t.amount;
      const key = `${t.type}|${t.category_id}`;
      if (!groups.has(key)) {
        const c = t.category_id != null ? catById(t.category_id) : null;
        groups.set(key, { type: t.type, category: c ? c.name : 'Sin categoría', icon: c ? c.icon : '❔', color: c ? c.color : '#94a3b8', total: 0 });
      }
      groups.get(key).total += t.amount;
    }
    const byCategory = [...groups.values()].map(g => ({ ...g, total: round2(g.total) })).sort((a, b) => b.total - a.total);
    const trend = [];
    for (let i = 5; i >= 0; i--) {
      const m = shiftMonth(month, -i);
      const [f, l] = monthRange(m);
      let inc = 0, exp = 0;
      for (const t of data.transactions) if (t.date >= f && t.date <= l) { if (t.type === 'ingreso') inc += t.amount; else exp += t.amount; }
      trend.push({ month: m, ingresos: round2(inc), egresos: round2(exp) });
    }
    const accumulated = data.transactions.filter(t => t.date <= to)
      .reduce((a, t) => a + (t.type === 'ingreso' ? t.amount : -t.amount), 0);
    ingresos = round2(ingresos); egresos = round2(egresos);
    return { month, ingresos, egresos, count: inMonth.length, balance: round2(ingresos - egresos), accumulated: round2(accumulated), byCategory, trend };
  }

  function toCSV(q) {
    const esc = v => {
      let s = String(v ?? '');
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = ['Fecha,Tipo,Categoría,Descripción,Monto'];
    for (const r of listTransactions(q)) lines.push([esc(r.date), esc(r.type), esc(r.category), esc(r.description), r.amount].join(','));
    return '\uFEFF' + lines.join('\n');
  }

  /* ---------- "API" compatible con la del servidor ---------- */
  function request(path, { method = 'GET', body } = {}) {
    const url = new URL(path, 'http://local');
    const q = Object.fromEntries(url.searchParams);
    const parts = url.pathname.replace(/^\/?api\//, '').split('/');
    const [resource, rawId] = parts;
    const id = Number(rawId);

    if (resource === 'categories') {
      if (method === 'GET') return [...data.categories].sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, 'es'));
      if (method === 'POST') {
        const name = String(body.name ?? '').trim().slice(0, 40);
        if (!name) throw new HttpError('El nombre es obligatorio');
        if (!TYPES.includes(body.type)) throw new HttpError('Tipo inválido');
        if (data.categories.some(c => c.type === body.type && c.name.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'))) throw new HttpError('Ya existe una categoría con ese nombre');
        const cat = {
          id: data.nextId++, name, type: body.type,
          icon: String(body.icon || '🏷️').slice(0, 8),
          color: /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : '#64748b',
        };
        data.categories.push(cat); save();
        return cat;
      }
      if (method === 'DELETE') {
        const i = data.categories.findIndex(c => c.id === id);
        if (i < 0) throw new HttpError('Categoría no encontrada');
        data.categories.splice(i, 1);
        for (const t of data.transactions) if (t.category_id === id) t.category_id = null;
        save();
        return null;
      }
    }

    if (resource === 'transactions') {
      if (method === 'GET') return listTransactions(q);
      if (method === 'POST') {
        const t = { id: data.nextId++, ...validateTx(body), created_at: new Date().toISOString() };
        data.transactions.push(t); save();
        return withCategory(t);
      }
      const t = data.transactions.find(x => x.id === id);
      if (!t) throw new HttpError('Movimiento no encontrado');
      if (method === 'PUT') { Object.assign(t, validateTx(body)); save(); return withCategory(t); }
      if (method === 'DELETE') { data.transactions.splice(data.transactions.indexOf(t), 1); save(); return null; }
    }

    if (resource === 'summary') return summary(q.month);
    throw new HttpError('Ruta no encontrada');
  }

  /* ---------- respaldo ---------- */
  function exportBackup() {
    return JSON.stringify({ app: 'mis-gastos', exported_at: new Date().toISOString(), ...data }, null, 2);
  }

  function parseBackup(text) {
    let obj;
    try { obj = JSON.parse(text); } catch { throw new HttpError('El archivo no es un respaldo válido'); }
    if (!obj || !Array.isArray(obj.categories) || !Array.isArray(obj.transactions)) throw new HttpError('El archivo no es un respaldo válido');
    const categories = obj.categories
      .filter(c => Number.isInteger(c.id) && TYPES.includes(c.type) && c.name)
      .map(c => ({ id: c.id, name: String(c.name).slice(0, 40), type: c.type, icon: String(c.icon || '🏷️').slice(0, 8), color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#64748b' }));
    const catIds = new Set(categories.map(c => c.id));
    const transactions = obj.transactions
      .filter(t => Number.isInteger(t.id) && TYPES.includes(t.type) && Number(t.amount) > 0 && DATE_RE.test(t.date))
      .map(t => ({ id: t.id, type: t.type, amount: round2(Number(t.amount)), date: t.date, description: String(t.description ?? '').slice(0, 200), category_id: catIds.has(t.category_id) ? t.category_id : null, created_at: t.created_at || new Date().toISOString() }));
    return { categories, transactions };
  }

  /* Reemplaza todos los datos por los del respaldo. */
  function importBackup(text) {
    const { categories, transactions } = parseBackup(text);
    const maxId = Math.max(0, ...categories.map(c => c.id), ...transactions.map(t => t.id));
    data = { version: 1, nextId: maxId + 1, categories, transactions };
    save();
    return { added: transactions.length, skipped: 0 };
  }

  /* Agrega los datos del respaldo a los actuales, sin borrar nada y sin duplicar. */
  function mergeBackup(text) {
    const incoming = parseBackup(text);
    const norm = s => String(s).trim().toLocaleLowerCase('es');
    // Categorías: se reutilizan las que tienen el mismo nombre y tipo; las nuevas se agregan.
    const catMap = new Map();
    for (const c of incoming.categories) {
      let local = data.categories.find(x => x.type === c.type && norm(x.name) === norm(c.name));
      if (!local) { local = { ...c, id: data.nextId++ }; data.categories.push(local); }
      catMap.set(c.id, local.id);
    }
    // Movimientos: se omiten los que ya existen (mismo tipo, monto, fecha, descripción y categoría).
    const key = t => [t.type, t.amount, t.date, norm(t.description), t.category_id ?? ''].join('|');
    const existing = new Set(data.transactions.map(key));
    let added = 0, skipped = 0;
    for (const t of incoming.transactions) {
      const tx = { ...t, id: data.nextId++, category_id: t.category_id != null ? catMap.get(t.category_id) ?? null : null };
      const k = key(tx);
      if (existing.has(k)) { skipped++; continue; }
      existing.add(k);
      data.transactions.push(tx);
      added++;
    }
    save();
    return { added, skipped };
  }

  /* Trae los datos de la versión anterior (servidor en la PC), una sola vez. */
  async function migrateFromServer() {
    if (data.transactions.length || localStorage.getItem('gastos.migrated')) return 0;
    // Sólo tiene sentido cuando la app la sirve el servidor de la PC (npm start)
    const h = location.hostname;
    if (!(h === 'localhost' || h === '127.0.0.1' || /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\./.test(h))) return 0;
    try {
      const [cats, txs] = await Promise.all([
        fetch('api/categories').then(r => (r.ok ? r.json() : null)),
        fetch('api/transactions').then(r => (r.ok ? r.json() : null)),
      ]);
      if (!Array.isArray(cats) || !Array.isArray(txs)) return 0;
      localStorage.setItem('gastos.migrated', '1');
      if (!txs.length) return 0;
      importBackup(JSON.stringify({ categories: cats, transactions: txs }));
      return txs.length;
    } catch { return 0; }
  }

  return { request, exportBackup, importBackup, mergeBackup, toCSV, migrateFromServer, HttpError, _reset: () => { data = fresh(); save(); } };
})();

if (typeof module !== 'undefined') module.exports = LocalDB;
