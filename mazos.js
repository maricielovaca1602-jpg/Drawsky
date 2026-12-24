/* DrawSky · Mazos: decks of handwritten study cards.
   - decks nest up to 4 levels; a card is one or two small pages edited with the normal DrawSky tools
   - everything is saved in its own database ("drawsky-mazos") the moment it changes, then copied to Drive (folder DrawSky/Mazos)
   - each deck carries a yield seal (R1 high, R2 medium, R3 low) that she assigns; cards take the one of their topic
   - review with three buttons: No la sé = 1 day, Con duda = 2 days, La sé = 3, 7, 15, 30 days */
window.DSMazos = function (A) {
'use strict';
const { $, esc, svg, toast, clamp, newId } = A;
const MAX_LEVEL = 4, DAY = 864e5, KEEP_TRASH = 30 * DAY, LOCAL_MAX = 60e6;
const SHAPES = { h:{ name:'Horizontal', w:595, h:421 }, s:{ name:'Cuadrada', w:480, h:480 } };
/* yield: 1 high, 2 medium, 3 low, 0 not assigned. These three colors mean only this, everywhere */
const RC = { 0:'#ddd5c5', 1:'#bfd08f', 2:'#f6b27a', 3:'#e48d94' }, RN = { 0:'Sin asignar', 1:'R1 alta', 2:'R2 media', 3:'R3 baja' };
const seal = (r, attr) => `<${attr ? 'button type="button" ' + attr : 'span'} class="rs" style="background:${RC[r]}" ${attr ? `aria-label="Rentabilidad: ${RN[r]}. Cambiar"` : `title="${RN[r]}"`}>${r ? 'R' + r : '–'}</${attr ? 'button' : 'span'}>`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/* ---------- database ---------- */
let dbp = null;
const STORES = ['decks', 'cards', 'prog', 'body', 'thumbs', 'kv'];
function openDb(){
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('drawsky-mazos', 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath:'id' }));
    r.onsuccess = () => { const db = r.result; db.onclose = () => { dbp = null; }; db.onversionchange = () => { db.close(); dbp = null; }; res(db); };
    r.onerror = () => { dbp = null; rej(r.error); };
    r.onblocked = () => { dbp = null; rej(new Error('blocked')); };
  }));
}
async function tx(stores, mode, fn){
  const go = async () => {
    const db = await openDb();
    return new Promise((res, rej) => {
      let t; try { t = db.transaction(stores, mode, mode === 'readwrite' ? { durability:'strict' } : undefined); } catch(e){ dbp = null; rej(e); return; }
      let q; try { q = fn(t); } catch(e){ rej(e); return; }
      t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error || new Error('abort'));
    });
  };
  try { return await go(); } catch(e){ if (e && e.name === 'InvalidStateError') return go(); throw e; }
}
const getAll = s => tx([s], 'readonly', t => t.objectStore(s).getAll());
const getOne = (s, id) => tx([s], 'readonly', t => t.objectStore(s).get(id));

/* ---------- drawings: covers by specialty (Tabler Icons, MIT license), the DrawSky elephant, sparkles ---------- */
const MI = {"corazon":["Corazón","<path d=\"M19.5 13.572l-7.5 7.428l-2.896 -2.868m-6.117 -8.104a5 5 0 0 1 9.013 -3.022a5 5 0 1 1 7.5 6.572\" /><path d=\"M3 13h2l2 3l2 -6l1 3h3\" />"],"pulmon":["Pulmones","<path d=\"M6.081 20c1.612 0 2.919 -1.335 2.919 -2.98v-9.763c0 -.694 -.552 -1.257 -1.232 -1.257c-.205 0 -.405 .052 -.584 .15l-.13 .083c-1.46 1.059 -2.432 2.647 -3.404 5.824c-.42 1.37 -.636 2.962 -.648 4.775c-.012 1.675 1.261 3.054 2.877 3.161l.203 .007\" /><path d=\"M17.92 20c-1.613 0 -2.92 -1.335 -2.92 -2.98v-9.763c0 -.694 .552 -1.257 1.233 -1.257c.204 0 .405 .052 .584 .15l.13 .083c1.46 1.059 2.432 2.647 3.405 5.824c.42 1.37 .636 2.962 .648 4.775c.012 1.675 -1.261 3.054 -2.878 3.161l-.202 .007\" /><path d=\"M9 12a3 3 0 0 0 3 -3a3 3 0 0 0 3 3\" /><path d=\"M12 4v5\" />"],"cerebro":["Cerebro","<path d=\"M15.5 13a3.5 3.5 0 0 0 -3.5 3.5v1a3.5 3.5 0 0 0 7 0v-1.8\" /><path d=\"M8.5 13a3.5 3.5 0 0 1 3.5 3.5v1a3.5 3.5 0 0 1 -7 0v-1.8\" /><path d=\"M17.5 16a3.5 3.5 0 0 0 0 -7h-.5\" /><path d=\"M19 9.3v-2.8a3.5 3.5 0 0 0 -7 0\" /><path d=\"M6.5 16a3.5 3.5 0 0 1 0 -7h.5\" /><path d=\"M5 9.3v-2.8a3.5 3.5 0 0 1 7 0v10\" />"],"neuro":["Actividad","<path d=\"M3 12h4l3 8l4 -16l3 8h4\" />"],"estomago":["Estómago","<path d=\"M9 3v4.5c0 1.8-1 2.8-2.4 3.8C5 12.500 4 14 4 16.200 4 19 6.300 21 9.800 21 15.500 21 20 17.300 20 12c0-3-1.500-5-3.900-5C14.300 7 13 8.200 13 10V3\"/>"],"rinon":["Riñones","<path d=\"M8.500 4C5.200 4 3 7.500 3 12s2 8 5 8c2.300 0 3.200-1.800 2.300-3.700-.8-1.700-.8-3.100 0-4.700C11.600 9 11.300 4 8.500 4zM15.500 4C18.800 4 21 7.500 21 12s-2 8-5 8c-2.300 0-3.200-1.800-2.300-3.700\"/>"],"gota":["Gota","<path d=\"M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546\" />"],"hueso":["Hueso","<path d=\"M15 3a3 3 0 0 1 3 3a3 3 0 1 1 -2.12 5.122l-4.758 4.758a3 3 0 1 1 -5.117 2.297l0 -.177l-.176 0a3 3 0 1 1 2.298 -5.115l4.758 -4.758a3 3 0 0 1 2.12 -5.122l-.005 -.005\" />"],"ojo":["Ojo","<path d=\"M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\" /><path d=\"M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6\" />"],"oreja":["Oído","<path d=\"M6 10a7 7 0 1 1 13 3.6a10 10 0 0 1 -2 2a8 8 0 0 0 -2 3a4.5 4.5 0 0 1 -6.8 1.4\" /><path d=\"M10 10a3 3 0 1 1 5 2.2\" />"],"diente":["Diente","<path d=\"M12 5.5c-1.074 -.586 -2.583 -1.5 -4 -1.5c-2.1 0 -4 1.247 -4 5c0 4.899 1.056 8.41 2.671 10.537c.573 .756 1.97 .521 2.567 -.236c.398 -.505 .819 -1.439 1.262 -2.801c.292 -.771 .892 -1.504 1.5 -1.5c.602 0 1.21 .737 1.5 1.5c.443 1.362 .864 2.295 1.262 2.8c.597 .759 2 .993 2.567 .237c1.615 -2.127 2.671 -5.637 2.671 -10.537c0 -3.74 -1.908 -5 -4 -5c-1.423 0 -2.92 .911 -4 1.5\" /><path d=\"M12 5.5l3 1.5\" />"],"bebe":["Bebé","<path d=\"M6 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M16 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M2 5h2.5l1.632 4.897a6 6 0 0 0 5.693 4.103h2.675a5.5 5.5 0 0 0 0 -11h-.5v6\" /><path d=\"M6 9h14\" /><path d=\"M9 17l1 -3\" /><path d=\"M16 14l1 3\" />"],"mujer":["Mujer","<path d=\"M7 9a5 5 0 1 0 10 0a5 5 0 1 0 -10 0\" /><path d=\"M12 14v7\" /><path d=\"M9 18h6\" />"],"tijera":["Tijeras","<path d=\"M4 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /><path d=\"M14 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /><path d=\"M9.15 14.85l8.85 -10.85\" /><path d=\"M6 4l8.85 10.85\" />"],"jeringa":["Jeringa","<path d=\"M17 3l4 4\" /><path d=\"M19 5l-4.5 4.5\" /><path d=\"M11.5 6.5l6 6\" /><path d=\"M16.5 11.5l-6.5 6.5h-4v-4l6.5 -6.5\" /><path d=\"M7.5 12.5l1.5 1.5\" /><path d=\"M10.5 9.5l1.5 1.5\" /><path d=\"M3 21l3 -3\" />"],"pastilla":["Medicina","<path d=\"M4.5 12.5l8 -8a4.94 4.94 0 0 1 7 7l-8 8a4.94 4.94 0 0 1 -7 -7\" /><path d=\"M8.5 8.5l7 7\" />"],"virus":["Virus","<path d=\"M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0\" /><path d=\"M12 7v-4\" /><path d=\"M11 3h2\" /><path d=\"M15.536 8.464l2.828 -2.828\" /><path d=\"M17.657 4.929l1.414 1.414\" /><path d=\"M17 12h4\" /><path d=\"M21 11v2\" /><path d=\"M15.535 15.536l2.829 2.828\" /><path d=\"M19.071 17.657l-1.414 1.414\" /><path d=\"M12 17v4\" /><path d=\"M13 21h-2\" /><path d=\"M8.465 15.536l-2.829 2.828\" /><path d=\"M6.343 19.071l-1.413 -1.414\" /><path d=\"M7 12h-4\" /><path d=\"M3 13v-2\" /><path d=\"M8.464 8.464l-2.828 -2.828\" /><path d=\"M4.929 6.343l1.414 -1.413\" />"],"adn":["ADN","<path d=\"M17 3v1c-.01 3.352 -1.68 6.023 -5.008 8.014c-3.328 1.99 3.336 -2 .008 -.014c-3.328 1.99 -5 4.662 -5.008 8.014v1\" /><path d=\"M17 21.014v-1c-.01 -3.352 -1.68 -6.023 -5.008 -8.014c-3.328 -1.99 3.336 2 .008 .014c-3.328 -1.991 -5 -4.662 -5.008 -8.014v-1\" /><path d=\"M7 4h10\" /><path d=\"M7 20h10\" /><path d=\"M8 8h8\" /><path d=\"M8 16h8\" />"],"lazo":["Lazo","<path d=\"M7 21s9.286 -9.841 9.286 -13.841a3.864 3.864 0 0 0 -1.182 -3.008a4.13 4.13 0 0 0 -3.104 -1.144a4.13 4.13 0 0 0 -3.104 1.143a3.864 3.864 0 0 0 -1.182 3.01c0 4 9.286 13.84 9.286 13.84\" />"],"micro":["Microscopio","<path d=\"M5 21h14\" /><path d=\"M6 18h2\" /><path d=\"M7 18v3\" /><path d=\"M9 11l3 3l6 -6l-3 -3l-6 6\" /><path d=\"M10.5 12.5l-1.5 1.5\" /><path d=\"M17 3l3 3\" /><path d=\"M12 21a6 6 0 0 0 3.715 -10.712\" />"],"matraz":["Matraz","<path d=\"M9 3l6 0\" /><path d=\"M10 9l4 0\" /><path d=\"M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6\" />"],"ambulancia":["Emergencia","<path d=\"M5 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M15 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M5 17h-2v-11a1 1 0 0 1 1 -1h9v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5\" /><path d=\"M6 10h4m-2 -2v4\" />"],"curita":["Curita","<path d=\"M14 12l0 .01\" /><path d=\"M10 12l0 .01\" /><path d=\"M12 10l0 .01\" /><path d=\"M12 14l0 .01\" /><path d=\"M4.5 12.5l8 -8a4.94 4.94 0 0 1 7 7l-8 8a4.94 4.94 0 0 1 -7 -7\" />"],"esteto":["Estetoscopio","<path d=\"M6 4h-1a2 2 0 0 0 -2 2v3.5a5.5 5.5 0 0 0 11 0v-3.5a2 2 0 0 0 -2 -2h-1\" /><path d=\"M8 15a6 6 0 1 0 12 0v-3\" /><path d=\"M11 3v2\" /><path d=\"M6 3v2\" /><path d=\"M18 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" />"],"informe":["Informe","<path d=\"M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2\" /><path d=\"M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2\" /><path d=\"M10 14l4 0\" /><path d=\"M12 12l0 4\" />"],"mundo":["Salud pública","<path d=\"M21 12a9 9 0 1 0 -9.679 8.974\" /><path d=\"M3.6 9h16.8\" /><path d=\"M3.6 15h6.9\" /><path d=\"M11.5 3a17 17 0 0 0 0 18\" /><path d=\"M12.5 3a16.983 16.983 0 0 1 2.556 8.136\" /><path d=\"M18 22l3.35 -3.284a2.143 2.143 0 0 0 .005 -3.071a2.242 2.242 0 0 0 -3.129 -.006l-.224 .22l-.223 -.22a2.242 2.242 0 0 0 -3.128 -.006a2.143 2.143 0 0 0 -.006 3.071l3.355 3.296\" />"],"manzana":["Nutrición","<path d=\"M4 11.319c0 3.102 .444 5.319 2.222 7.978c1.351 1.797 3.156 2.247 5.08 .988c.426 -.268 .97 -.268 1.397 0c1.923 1.26 3.728 .809 5.079 -.988c1.778 -2.66 2.222 -4.876 2.222 -7.977c0 -2.661 -1.99 -5.32 -4.444 -5.32c-1.267 0 -2.41 .693 -3.22 1.44a.5 .5 0 0 1 -.672 0c-.809 -.746 -1.953 -1.44 -3.22 -1.44c-2.454 0 -4.444 2.66 -4.444 5.319\" /><path d=\"M7 12c0 -1.47 .454 -2.34 1.5 -3\" /><path d=\"M12 7c0 -1.2 .867 -4 3 -4\" />"],"correr":["Deporte","<path d=\"M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M4 17l5 1l.75 -1.5\" /><path d=\"M15 21v-4l-4 -3l1 -6\" /><path d=\"M7 12v-3l5 -1l3 3l3 1\" />"],"cama":["Cama","<path d=\"M5 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /><path d=\"M22 17v-3h-20\" /><path d=\"M2 8v9\" /><path d=\"M12 14h10v-2a3 3 0 0 0 -3 -3h-7v5\" />"],"libro":["Libro","<path d=\"M19 4v16h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h12\" /><path d=\"M19 16h-12a2 2 0 0 0 -2 2\" /><path d=\"M9 8h6\" />"]};
const mi = (k, z) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MI[k][1]}</svg>`;
/* the name decides the drawing; the first match wins, and she can change it */
const GUESS = [['corazon', 'cardio|corazon|infarto|arritm|hipertens'], ['pulmon', 'neumo|pulmon|respirat|asma|tubercul|tbc'], ['cerebro', 'psiq|neuro|mental|cerebr|epilep'], ['ojo', 'oftal|ocul|ojo|glaucoma|retina|pterig'], ['oreja', 'otorr|\\borl\\b|oido|otitis'], ['bebe', 'pedia|neonat|nino|infant|lactan|crecimiento'], ['mujer', 'gineco|obste|embaraz|\\bparto|mama\\b|mujer'], ['hueso', 'traumat|ortop|reuma|fractura|hueso|artritis'], ['rinon', 'nefro|urolo|renal|rinon|prostat'], ['estomago', 'gastro|digest|hepat|estomag|intestin|apendic|vesicul|abdomen'], ['jeringa', 'anest|vacuna|inmuniz'], ['tijera', 'cirug|quirur|hernia'], ['lazo', 'onco|cancer|tumor'], ['gota', 'hemato|sangre|anemia|endocr|diabet'], ['virus', 'infec|virus|parasit|microbio|vih'], ['curita', 'derma|piel|quemad|herida'], ['adn', 'genet|biolog|embrio'], ['ambulancia', 'emerg|urgen|\\buci\\b|intensiv|trauma'], ['pastilla', 'farmac|toxic|medicament'], ['mundo', 'salud publ|epidem|comunit|prevent|norma'], ['informe', 'legal|etica|gestion|admin|investig|estadist'], ['manzana', 'nutri|alimen|dieta'], ['correr', 'deport|futbol|rehab|fisic'], ['diente', 'odonto|dental'], ['micro', 'patolog|laborat|histol|bioqu'], ['cama', 'geriat|paliat'], ['esteto', 'medicina|clinic|interna|semiolog']].map(([k, r]) => [k, new RegExp(r)]);
const plain = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const guess = n => { const t = plain(n), g = GUESS.find(x => x[1].test(t)); return g && g[0]; };
function iconOf(id){ const L = path(id).reverse(); for (const d of L){ const k = MI[d.ic] ? d.ic : guess(d.name); if (k) return k; } return 'libro'; }
const ELE = c => `<g fill="none" stroke="${c}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path d="M158 132C168 126 178 130 184 142C196 162 206 178 230 180C250 182 262 168 286 168"/><path d="M286 168C316 166 342 186 344 216C346 246 324 266 300 262C284 259 278 244 290 236"/><path d="M140 150C150 176 176 200 196 212C208 219 214 224 214 236"/><path d="M214 236C212 276 208 316 208 356L228 356"/><path d="M316 258C352 268 378 300 376 332C374 352 356 360 330 360L254 360"/><path d="M254 360C232 358 228 330 246 320C258 314 272 322 272 334"/><path d="M375 338C388 342 398 338 406 328"/><path d="M250 196q7-6 14 0"/></g><path d="M138 152L160 130L110 102Z" fill="#F7C9A3" stroke="${c}" stroke-width="10.400" stroke-linejoin="round"/><path d="M110 102L127 108L117 119Z" fill="${c}" stroke="${c}" stroke-width="7.800"/><path d="M104 96C92 84 78 90 84 102C88 110 80 116 72 110" fill="none" stroke="#E8836F" stroke-width="8" stroke-linecap="round"/>`;
const elephant = w => `<svg class="ele" width="${w}" height="${Math.round(w * .84)}" viewBox="56 76 364 298" aria-hidden="true">${ELE('currentColor')}</svg>`;
const SPARK = 'M17 2q3 12 14 15-11 3-14 15Q14 20 3 17 14 14 17 2Z', spark = (z, st) => `<svg class="spk" width="${z}" height="${z}" viewBox="0 0 34 34" style="${st}" aria-hidden="true"><path d="${SPARK}" fill="#edbe62"/></svg>`;
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const look = () => cssVar('--grid') || 'x';

/* ---------- state ---------- */
const decks = new Map(), cards = new Map(), prog = new Map(), bodies = new Map(), thumbs = new Map(), days = new Map(); /* days: what was studied each day, one record per device, plus the goal */
let ready = null, loaded = false, kv = { id:'sync' };
let on = false, view = 'box', cur = null, saveSt = 'ok', driveSt = '';
function load(){
  return ready || (ready = (async () => {
    await replay();
    const [d, c, p, k, x] = await Promise.all([getAll('decks'), getAll('cards'), getAll('prog'), getOne('kv', 'sync'), getAll('kv')]);
    x.forEach(r => { if (r.id !== 'sync') days.set(r.id, r); });
    d.forEach(x => decks.set(x.id, x)); c.forEach(x => cards.set(x.id, x)); p.forEach(x => { if (!x.void) prog.set(x.id, x); });
    if (k) kv = k;
    loaded = true;
  })().catch(e => { ready = null; throw e; }));
}

/* ---------- saving: every change goes to the database at once; a failed write stays in line and is tried again ---------- */
const pend = new Map(); let pumping = false, retryT = 0, flying = [];
function put(store, rec){ pend.set(store + '|' + rec.id, { store, rec }); pump(); }
async function pump(){
  if (pumping || !pend.size) return;
  pumping = true; clearTimeout(retryT); setSave('busy');
  try {
    while (pend.size){
      const batch = [...pend.entries()]; pend.clear(); flying = batch;
      try { await tx([...new Set(batch.map(b => b[1].store))], 'readwrite', t => { batch.forEach(([, b]) => t.objectStore(b.store).put(b.rec)); }); }
      catch(e){
        console.warn('mazos: no se pudo guardar', e);
        batch.forEach(([k, b]) => { if (!pend.has(k)) pend.set(k, b); });
        setSave('error'); retryT = setTimeout(pump, 4000); return;
      }
    }
    setSave('ok');
  } finally { pumping = false; flying = []; }
}
/* the app is closing with something still on its way to the database: leave it written in the quick storage, which does not wait */
const JKEY = 'drawsky:mz:journal';
function journal(){
  const L = flying.concat([...pend.entries()]).map(x => x[1]).filter(b => b.rec.id !== 'sync'); if (!L.length) return;
  try { localStorage.setItem(JKEY, JSON.stringify(L)); } catch(e){ console.warn(e); }
}
window.addEventListener('pagehide', () => { A.docs.forEach(d => { if (d.kind === 'card') A.flush(d); }); journal(); });
async function replay(){
  let L = null; try { L = JSON.parse(localStorage.getItem(JKEY)); } catch(e){} if (!Array.isArray(L)) return;
  const age = r => r.ct || r.t || Math.max(r.last || 0, r.back || 0);
  for (const { store, rec } of L){
    const old = await getOne(store, rec.id); if (old && (store === 'cards' ? (old.ct || 0) >= (rec.ct || 0) && (old.t || 0) >= (rec.t || 0) : age(old) >= age(rec))) continue;
    await tx([store], 'readwrite', t => t.objectStore(store).put(rec));
  }
  localStorage.removeItem(JKEY);
}
let warned = 0;
function setSave(s){
  saveSt = s; paintBarState(); paintSync();
  if (s === 'error' && Date.now() - warned > 20000){ warned = Date.now(); toast('¡Ojo! La tableta no está pudiendo guardar. No cierres la app: libera espacio y sigo intentando.'); }
}
window.addEventListener('beforeunload', e => { if (pend.size || pumping){ e.preventDefault(); e.returnValue = ''; } });
const putDeck = d => { d.t = Date.now(); decks.set(d.id, d); put('decks', d); markSync(8000); };
const putCard = c => { c.t = Date.now(); cards.set(c.id, c); put('cards', c); markSync(8000); };
function remember(id, b){ bodies.delete(id); bodies.set(id, b); while (bodies.size > 24) bodies.delete(bodies.keys().next().value); }

/* ---------- tree ---------- */
const byName = (a, b) => (a.ord || 0) - (b.ord || 0) || a.name.localeCompare(b.name, 'es', { numeric:true });
const live = x => x && !x.del;
const kids = id => [...decks.values()].filter(d => live(d) && (d.parent || null) === (id || null)).sort(byName);
const level = id => { let n = 0; for (let d = decks.get(id); d; d = decks.get(d.parent)) n++; return n; };
const height = id => 1 + Math.max(0, ...kids(id).map(k => height(k.id)));
const tree = id => [id].concat(...kids(id).map(k => tree(k.id)));
const cardsIn = id => [...cards.values()].filter(c => live(c) && c.deck === id).sort((a, b) => (a.ord || 0) - (b.ord || 0));
const cardsUnder = ids => { const s = new Set(ids); return [...cards.values()].filter(c => live(c) && s.has(c.deck)); };
const allCards = () => [...cards.values()].filter(c => live(c) && live(decks.get(c.deck)));
const path = id => { const out = []; for (let d = decks.get(id); d; d = decks.get(d.parent)) out.unshift(d); return out; };
const pathTxt = id => path(id).map(d => d.name).join(' › ');
/* the topic rules: a deck inside a topic takes the topic's seal; a topic without seal is "not assigned", even if its specialty has one */
const rOf = id => { const P = path(id); for (let i = P.length - 1; i >= 1; i--) if (P[i].r) return P[i].r; return P.length === 1 ? P[0].r || 0 : 0; };
const isErr = c => { const p = prog.get(c.id); return !!p && (p.g === 1 || p.g === 2); };
const isDue = c => { const p = prog.get(c.id); return !p || p.due <= Date.now(); };

/* ---------- schedule ---------- */
const STEPS = [3, 7, 15, 30];
const dayOf = t => { const d = new Date(t - 4 * 36e5); d.setHours(4, 0, 0, 0); return d.getTime(); };
const stepOf = p => p.st != null ? p.st : STEPS.filter(x => x <= (p.iv || 0)).length - 1; /* cards reviewed before this version */
function nextProg(p, g, now = Date.now()){ /* g: 1 no la sé · 2 con duda · 3 la sé */
  let st = p ? stepOf(p) : -1, iv; const reps = ((p && p.reps) || 0) + 1, lapses = ((p && p.lapses) || 0) + (g === 1 ? 1 : 0);
  /* missed today and right on the second try: it still comes back on the date it already had */
  if (p && p.last && p.g && p.g < 3 && g > p.g && dayOf(p.last) === dayOf(now)) return Object.assign({}, p, { last:now, reps });
  if (g === 1){ st = -1; iv = 1; }
  else if (g === 2) iv = st < 0 ? 2 : Math.max(2, Math.floor(STEPS[Math.min(st + 1, 3)] / 2));
  else { st = Math.min(st + 1, 3); iv = STEPS[st]; }
  return { st, g, iv, s:iv, d:5, last:now, due:dayOf(now) + iv * DAY, reps, lapses };
}
const daysTo = p => Math.max(1, Math.round((p.due - dayOf(Date.now())) / DAY));
const options = p => ({ 1:nextProg(p, 1), 2:nextProg(p, 2), 3:nextProg(p, 3) });
const ivTxt = n => n <= 1 ? 'mañana' : n < 45 ? `en ${n} días` : n < 365 ? `en ${Math.round(n / 30)} meses` : `en ${(n / 365).toFixed(1).replace('.0', '')} años`;
const dueTxt = c => { const p = prog.get(c.id); if (!p) return 'Nueva'; return p.due <= Date.now() ? 'Toca hoy' : 'Vuelve ' + ivTxt(daysTo(p)); };

/* ---------- what was studied: goal, streak, statistics ---------- */
const pad = n => String(n).padStart(2, '0');
const dayStr = t => { const d = new Date(dayOf(t)); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const DEV = (() => { let v = null; try { v = localStorage.getItem('drawsky:mz:dev'); if (!v){ v = newId(); localStorage.setItem('drawsky:mz:dev', v); } } catch(e){} return v || newId(); })();
function addDay(delta, sign = 1){
  const d = dayStr(Date.now()), id = 'day:' + d + ':' + DEV, r = Object.assign({ id, d, n:0, no:0, du:0, ok:0, pom:0, min:0 }, days.get(id));
  for (const k in delta) r[k] = Math.max(0, r[k] + sign * delta[k]);
  r.t = Date.now(); days.set(id, r); put('kv', r); markSync(20000);
}
function daySum(d){ const o = { n:0, no:0, du:0, ok:0, pom:0, min:0 }; for (const r of days.values()) if (r.d === d) for (const k in o) o[k] += +r[k] || 0; return o; }
const today = () => daySum(dayStr(Date.now()));
const goal = () => { const g = days.get('set:goal'); return g ? g.v : 60; };
function setGoal(v){ const r = { id:'set:goal', v:clamp(Math.round(v) || 60, 1, 999), t:Date.now() }; days.set(r.id, r); put('kv', r); markSync(8000); }
const lastDays = n => Array.from({ length:n }, (_, i) => dayStr(dayOf(Date.now()) - (n - 1 - i) * DAY + 36e5 * 6));
function streak(){ let n = 0, t = dayOf(Date.now()) + 36e5 * 6; const did = x => { const s = daySum(dayStr(x)); return s.n + s.no + s.du + s.ok > 0; }; if (!did(t)) t -= DAY; while (did(t)){ n++; t -= DAY; } return n; }
const isDom = c => { const p = prog.get(c.id); return !!p && !isErr(c) && (p.iv || 0) >= 15; };

/* ---------- Pomodoro: every time is hers to set ---------- */
const TK = 'drawsky:mz:pomo', PH = { w:'Estudio', b:'Descanso', l:'Descanso largo' };
const T = (() => { let v = null; try { v = JSON.parse(localStorage.getItem(TK)); } catch(e){} v = v || {}; return Object.assign({ ph:'w', run:false, end:0, left:null, n:0 }, v, { cfg:Object.assign({ w:25, b:5, l:15, every:4, auto:true }, v.cfg) }); })();
if (T.left == null) T.left = T.cfg.w * 6e4;
const tSave = () => { try { localStorage.setItem(TK, JSON.stringify(T)); } catch(e){} };
const tFull = () => T.cfg[T.ph] * 6e4, tLeft = () => T.run ? Math.max(0, T.end - Date.now()) : T.left;
const mmss = ms => { const x = Math.ceil(ms / 1000); return pad(Math.floor(x / 60)) + ':' + pad(x % 60); };
const tFresh = () => !T.run && T.left >= tFull();
let actx = null, tInt = 0, lock = null;
function tGo(){ try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch(e){} if (T.left <= 0) T.left = tFull(); if (T.left >= tFull()) T.tot = T.cfg[T.ph]; T.end = Date.now() + T.left; T.run = true; tSave(); tTick(); wake(); paintT(); }
function tPause(){ T.left = tLeft(); T.run = false; tSave(); wake(); paintT(); }
function tReset(){ T.run = false; T.left = tFull(); tSave(); wake(); paintT(); }
function tPhase(ph, go){ T.ph = ph; T.run = false; T.left = tFull(); if (go) tGo(); else { tSave(); wake(); paintT(); } }
function tTick(){
  clearInterval(tInt); if (!T.run) return;
  const f = () => { if (!T.run){ clearInterval(tInt); return; } if (Date.now() >= T.end) tDone(); else paintClock(); };
  tInt = setInterval(f, 500); f();
}
async function tDone(){
  const late = Date.now() - T.end > 6e4, was = T.ph, min = T.tot || T.cfg.w; T.run = false; clearInterval(tInt);
  if (was === 'w'){ T.n++; T.ph = T.n % T.cfg.every === 0 ? 'l' : 'b'; } else T.ph = 'w';
  T.left = tFull(); tSave(); if (R && was === 'w') R.rest = true;
  if (was === 'w'){ await load().catch(() => {}); if (loaded) addDay({ pom:1, min }); }
  chime(); toast(was === 'w' ? `Terminó tu tiempo de estudio. Descansa ${plural(T.cfg[T.ph], 'minuto', 'minutos')}.` : 'Se acabó el descanso. ¡A seguir!');
  if (T.cfg.auto && !late) tGo(); else { wake(); paintT(); }
  if (on && !R && !menuOpen() && view !== 'timer') render();
}
function chime(){
  try { navigator.vibrate && navigator.vibrate([200, 90, 200]); } catch(e){}
  if (!actx) return; try { [0, .22, .44].forEach((d, i) => { const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + d; o.frequency.value = [660, 784, 988][i]; o.connect(g); g.connect(actx.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.start(t); o.stop(t + .55); }); } catch(e){}
}
/* the screen stays on while the clock runs inside Mazos */
async function wake(){ try { if (T.run && !lock && (on || R) && document.visibilityState === 'visible' && navigator.wakeLock){ lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!T.run && lock){ const l = lock; lock = null; await l.release(); } } catch(e){} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && T.run){ tTick(); wake(); } });
function paintClock(){ const v = mmss(tLeft()), p = 1 - tLeft() / tFull(); document.querySelectorAll('[data-clock]').forEach(e => { e.textContent = v; }); document.querySelectorAll('[data-cring]').forEach(e => { e.setAttribute('stroke-dashoffset', 100 * (1 - clamp(p, 0, 1))); e.style.opacity = p > .002 ? 1 : 0; }); }
function tBtns(small){ return `<button type="button" class="btn primary" data-t="${T.run ? 'pause' : 'go'}">${T.run ? 'Pausar' : tFresh() ? 'Iniciar' : 'Continuar'}</button><button type="button" class="btn" data-t="reset" ${tFresh() ? 'disabled' : ''}>Reiniciar</button>${small ? '' : `<button type="button" class="btn" data-t="skip">${T.ph === 'w' ? 'Pasar al descanso' : 'Saltar descanso'}</button>`}`; }
function paintT(){
  document.querySelectorAll('[data-tph]').forEach(e => { e.textContent = PH[T.ph]; });
  document.querySelectorAll('[data-tb]').forEach(e => { e.innerHTML = tBtns(e.dataset.tb === 's'); });
  document.querySelectorAll('[data-dots]').forEach(e => { e.innerHTML = dots(); }); paintClock(); paintRest();
}
const dots = () => { const k = T.n % T.cfg.every || (T.ph === 'l' ? T.cfg.every : 0); return Array.from({ length:T.cfg.every }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join(''); };
function setCfg(k, v){ const fresh = tFresh(); T.cfg[k] = v; if (fresh) T.left = tFull(); tSave(); paintT(); }
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-t]'); if (!b || b.disabled) return; const a = b.dataset.t;
  if (a === 'go') tGo(); else if (a === 'pause') tPause(); else if (a === 'reset') tReset();
  else if (a === 'skip'){ const r = T.run; tPhase(T.ph === 'w' ? 'b' : 'w', r); }
});
/* number field with − and +, and any value typed by hand */
const LIM = { w:[1, 180], b:[1, 60], l:[1, 90], every:[1, 12], goal:[1, 999] };
const num = (k, l, v, u) => `<div class="nf"><label for="nf-${k}">${l}</label><div><button type="button" data-inc="${k}" data-d="-1" aria-label="Menos ${l}">${svg('minus', 18)}</button><input type="number" inputmode="numeric" id="nf-${k}" data-num="${k}" min="${LIM[k][0]}" max="${LIM[k][1]}" value="${v}"><button type="button" data-inc="${k}" data-d="1" aria-label="Más ${l}">${svg('plus', 18)}</button><span>${u}</span></div></div>`;
function numbers(box, set){
  const val = (k, v) => clamp(Math.round(+v) || LIM[k][0], LIM[k][0], LIM[k][1]);
  box.addEventListener('click', e => { const b = e.target.closest('[data-inc]'); if (!b) return; const i = box.querySelector(`[data-num="${b.dataset.inc}"]`); i.value = val(b.dataset.inc, +i.value + +b.dataset.d); set(b.dataset.inc, +i.value); });
  box.addEventListener('input', e => { const k = e.target.dataset.num; if (k && +e.target.value >= LIM[k][0]) set(k, val(k, e.target.value)); });
  box.addEventListener('change', e => { const k = e.target.dataset.num; if (k){ e.target.value = val(k, e.target.value); set(k, +e.target.value); } });
}

/* ---------- card contents ---------- */
const blankPage = (shape, tpl) => ({ src:{ kind:'blank' }, w:SHAPES[shape].w, h:SHAPES[shape].h, tpl:tpl || null, strokes:[] });
const specOf = p => ({ src:p.src, w:p.wPt, h:p.hPt, tpl:p.tpl || null, strokes:p.strokes.slice() });
async function getBody(id){
  const k = pend.get('body|' + id); if (k) return k.rec;
  if (bodies.has(id)) return bodies.get(id);
  let b = await getOne('body', id);
  const c = cards.get(id);
  if (c && (!b || (c.need && c.need > (b.ct || 0)))) b = await fetchBody(c) || b;
  if (b) remember(id, b);
  return b || null;
}
function usedImgs(b){ const s = new Set(); (b.pages || []).forEach(p => (p.strokes || []).forEach(x => { if (x.t === 'stk' && String(x.k).startsWith('u:')) s.add(x.k); })); return [...s]; }
function writeBody(c, b){
  b.id = c.id; b.ct = c.ct = Date.now(); c.sz = 0; c.op = Date.now(); delete c.need;
  thumbs.delete(c.id); remember(c.id, b); put('body', b); putCard(c);
}
function newCard(deckId){
  const d = decks.get(deckId), n = cardsIn(deckId), shape = d.shape || 'h', faces = d.faces || 2;
  const last = n[n.length - 1];
  const c = { id:newId(), deck:deckId, name:'Tarjeta ' + (n.length + 1), faces, shape, ord:(last ? last.ord || 0 : 0) + 1, made:Date.now() };
  const tpl = d.tpl ? { type:d.tpl, mm:7 } : null;
  writeBody(c, { pages:Array.from({ length:faces }, () => blankPage(shape, tpl && Object.assign({}, tpl))), own:[] });
  return c;
}

/* a card written with the keyboard is a normal card whose text is already placed: the pen can add to it later */
function textPage(shape, tpl, text, big){
  const pg = blankPage(shape, tpl), m = 38, maxW = pg.w - m * 2, maxH = pg.h - m * 2; let size = big ? 27 : 21, L;
  for (;; size -= 1){
    L = [];
    for (const par of text.split('\n')){ let line = ''; for (const w of par.split(' ')){ const t = line ? line + ' ' + w : w; if (line && A.textBox(t, size).w > maxW){ L.push(line); line = w; } else line = t; } L.push(line); }
    const b = A.textBox(L.join('\n'), size); if (size <= 8 || (b.h <= maxH && b.w <= maxW)){ pg.strokes.push(A.makeText(Math.max(m, (pg.w - b.w) / 2), Math.max(m, (pg.h - b.h) / 2), L.join('\n'), size, '#33251c')); return pg; }
  }
}
function typedCard(deckId, q, a, hint){
  const c = newCard(deckId), d = decks.get(deckId), tpl = () => d.tpl ? { type:d.tpl, mm:7 } : null;
  c.name = q.replace(/\s+/g, ' ').slice(0, 60); c.faces = 2; if (hint) c.hint = hint;
  writeBody(c, { pages:[textPage(c.shape, tpl(), q, true), textPage(c.shape, tpl(), a, false)], own:[] });
}

/* ---------- drawing one side of a card ---------- */
async function paintFace(pg, cssW, tapes, dpr){
  const cv = document.createElement('canvas'), r = dpr || Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.max(1, Math.round(cssW * r)); cv.height = Math.max(1, Math.round(cv.width * pg.h / pg.w));
  const sc = cv.width / pg.w, ctx = cv.getContext('2d', { alpha:false });
  if (pg.tpl && String(pg.tpl.type).startsWith('img:')) await new Promise(res => { setTimeout(res, 1500); if (A.tplImage(pg.tpl.type, res)) res(); });
  await A.stkPreload(pg.strokes);
  await A.renderBase({ src:{ kind:'blank' }, tpl:pg.tpl, wPt:pg.w, hPt:pg.h, doc:{ kind:'card' } }, ctx, sc, () => true, false);
  for (const s of pg.strokes.filter(x => x.t === 'hl')){ ctx.save(); ctx.globalCompositeOperation = 'multiply'; A.drawStroke(ctx, s, sc); ctx.restore(); }
  const top = pg.strokes.filter(x => x.t !== 'hl' && (tapes || x.t !== 'tape'));
  top.filter(x => x.st === 'lapiz').concat(top.filter(x => x.st !== 'lapiz')).forEach(s => A.drawStroke(ctx, s, sc));
  return cv;
}
async function thumbOf(id){
  if (thumbs.has(id)) return thumbs.get(id);
  const c = cards.get(id); if (!c) return '';
  const t = await getOne('thumbs', id).catch(() => null);
  if (t && t.ct === c.ct && t.lk === look()){ thumbs.set(id, t.url); return t.url; }
  const b = await getBody(id).catch(() => null); if (!b) return (t && t.url) || '';
  const lk = look(), cv = await paintFace(b.pages[0], 340, true, 1), url = cv.toDataURL('image/jpeg', .8); cv.width = 0;
  thumbs.set(id, url); tx(['thumbs'], 'readwrite', x => { x.objectStore('thumbs').put({ id, ct:c.ct, lk, url }); }).catch(() => {});
  return url;
}
let paintQ = Promise.resolve();
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; io.unobserve(e.target);
  const im = e.target; paintQ = paintQ.then(async () => { if (!im.isConnected) return; const u = await thumbOf(im.dataset.th).catch(() => ''); if (u){ im.src = u; im.classList.add('ok'); } });
}), { rootMargin:'200px' });
const watchThumbs = root => root.querySelectorAll('img[data-th]').forEach(i => io.observe(i));

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
.mz{position:absolute;inset:0;z-index:13;background:var(--bg);display:flex;flex-direction:column}
.mz-top{display:flex;align-items:center;gap:10px;padding:14px 18px 10px;flex-wrap:wrap}
.mz-top h2{margin:0;font:700 22px/1.2 var(--font-display);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mz-sp{flex:1}
.mz-crumbs{display:flex;align-items:center;gap:2px;flex-wrap:wrap;padding:0 18px 6px;font-size:13.5px;color:var(--muted)}
.mz-crumbs button{border:0;background:none;padding:8px 6px;font-weight:600;color:var(--muted);border-radius:8px}
.mz-crumbs button:last-child{color:var(--fg)}
.mz-body{flex:1;min-height:0;overflow:auto;padding:6px 18px 60px;touch-action:pan-y}
.mz-sec{font-size:12.5px;font-weight:700;color:var(--muted);margin:16px 0 10px}
.mz-sync{border:0;background:none;color:var(--muted);font-size:12.5px;font-weight:600;padding:8px 4px;display:inline-flex;gap:6px;align-items:center}
.mz-sync.warn{color:#c9791a}.mz-sync.bad{color:var(--danger)}
.mz-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:22px 18px}
.mz-deck{position:relative;cursor:pointer;display:flex;flex-direction:column;gap:10px;min-width:0}
.mz-pile{position:relative;aspect-ratio:1.42;margin:6px 8px 0}
.mz-pile i{position:absolute;inset:0;border-radius:10px;background:#fff;border:1px solid rgba(40,50,80,.16);box-shadow:0 1px 3px rgba(20,30,50,.12)}
.mz-pile i:nth-child(1){transform:rotate(-4deg) translate(-3px,3px)}.mz-pile i:nth-child(2){transform:rotate(2.6deg) translate(3px,1px)}
.mz-pile b{position:absolute;inset:0;border-radius:10px;background:var(--c);display:grid;place-items:center;color:rgba(45,28,34,.62);box-shadow:0 1px 3px rgba(20,30,50,.18)}
.mz-pile .n{position:absolute;left:8px;bottom:8px;background:#fff;color:#2b3346;border-radius:99px;font:700 11.5px/1 var(--font-ui);padding:5px 8px}
.mz-star{position:absolute;top:2px;right:4px;width:44px;height:44px;border:0;background:none;display:grid;place-items:center;padding:0;color:rgba(45,28,34,.45);z-index:2}
.mz-star[aria-pressed="true"]{color:#8a5a00}.mz-star[aria-pressed="true"] svg{fill:#ffd45e}
.mz-meta{display:flex;align-items:flex-start;gap:4px;padding:0 4px 0 10px}
.mz-meta div{flex:1;min-width:0}.mz-meta strong{display:block;font-size:15px;line-height:1.25;overflow-wrap:anywhere}
.mz-meta small{color:var(--muted);font-size:12.5px}.mz-meta small em{font-style:normal;font-weight:700;color:var(--danger)}
.mz-more{flex:none;width:36px;height:36px;border:0;background:none;color:var(--muted);display:grid;place-items:center;padding:0;border-radius:10px}
.mz-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:16px}
.mz-card{display:flex;flex-direction:column;gap:6px;min-width:0;cursor:pointer}
.mz-th{aspect-ratio:1.42;border-radius:10px;background:#fff;border:1px solid var(--line);display:grid;place-items:center;overflow:hidden;padding:0}
.mz-th.sq{padding:0}.mz-th img{width:100%;height:100%;object-fit:contain;opacity:0}.mz-th img.ok{opacity:1}
.mz-card.new .mz-th{background:none;border:1.5px dashed var(--muted);color:var(--fg);width:100%}
.mz-empty{max-width:440px;margin:7vh auto 0;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px;color:var(--muted)}
.mz-empty strong{font-size:19px;color:var(--fg)}
.mz-menu{position:fixed;z-index:36}
.mz-sheet .cb[aria-pressed="true"]{border-color:var(--accent)}
.mz-cols{display:flex;flex-wrap:wrap;gap:9px}.mz-cols button{width:38px;height:38px;border-radius:50%;border:3px solid var(--surface);background:var(--c);box-shadow:0 0 0 1px var(--line);padding:0}
.mz-cols button[aria-pressed="true"]{box-shadow:0 0 0 3px var(--accent)}
.mz-tree{display:flex;flex-direction:column;gap:2px;max-height:44vh;overflow:auto;margin:0 -6px}
.mz-tree label,.mz-tree>button{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 10px;padding-left:calc(10px + var(--l,0)*24px);border-radius:10px;border:0;background:none;font-weight:600;font-size:14.5px;text-align:left}
.mz-tree label span,.mz-tree>button span{flex:1;min-width:0;overflow-wrap:anywhere}.mz-tree small{color:var(--muted);font-weight:600}
.mz-tree input{width:22px;height:22px;accent-color:var(--accent);flex:none}
.mz-tree i{width:14px;height:14px;border-radius:4px;background:var(--c);flex:none}
.mz-tree>button[aria-pressed="true"]{background:color-mix(in srgb,var(--accent) 16%,transparent)}.mz-tree>button:disabled{opacity:.35}
.cardbar{display:flex;align-items:center;gap:8px;padding:7px 12px;background:var(--surface);border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none}
.cardbar[hidden]{display:none}.cardbar>*{flex:none}.cardbar>.mz-sp{flex:1}
.cardbar .btn{height:40px;padding:0 12px;white-space:nowrap}.cardbar .back span{max-width:150px;overflow:hidden;text-overflow:ellipsis}
.cardbar .seg button{min-height:34px;white-space:nowrap}
.cardbar .st{font-size:12.5px;color:var(--muted);font-weight:600;white-space:nowrap}.cardbar .st.bad{background:var(--danger);color:#fff;padding:7px 10px;border-radius:9px}
.app.card-on{grid-template-rows:auto auto auto minmax(0,1fr) auto}
.app.focus.card-on{grid-template-rows:auto minmax(0,1fr)}.app.focus.card-on .cardbar{padding-left:62px}
.app.card-on #pagesBtn,.app.card-on #noteBtn,.app.card-on #markBtn,.app.card-on #cardsBtn,.app.card-on #searchBtn{display:none}
.app.card-on .pages{padding-bottom:60px}
.app.card-on ~ .note-chip [data-nc="note"]{display:none}
.app.card-on .pnum{right:auto;left:2px;font-weight:600}
.mzr{position:fixed;inset:0;z-index:26;background:var(--desk);display:flex;flex-direction:column;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);user-select:none;-webkit-user-select:none}
.mzr[hidden]{display:none}
.mzr-top{display:flex;align-items:center;gap:8px;padding:10px 14px}
.mzr-top .t{flex:1;min-width:0;text-align:center}.mzr-top strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14.5px}
.mzr-top small{color:var(--muted);font-variant-numeric:tabular-nums;font-weight:600}
.mzr-stage{flex:1;min-height:0;position:relative;touch-action:none;overflow:hidden}
.mzr-pile{position:absolute;inset:0;transform-origin:50% 50%}
.mzr-c{position:absolute;left:50%;top:50%;width:var(--w);height:var(--h);margin:calc(var(--h)/-2) 0 0 calc(var(--w)/-2);perspective:1800px;will-change:transform;transition:transform .42s cubic-bezier(.22,1.12,.36,1)}
.mzr-c.drag{transition:none}
.mzr-f{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,.9,.3,1)}
.mzr-c.flip .mzr-f{transform:rotateY(180deg)}
.mzr-s{position:absolute;inset:0;background:#fff;border-radius:14px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 1px 2px rgba(20,30,50,.2),0 8px 20px rgba(20,30,50,.16)}
.mzr-s.b{transform:rotateY(180deg)}
.mzr-s canvas,.mzr-s svg{position:absolute;inset:0;width:100%;height:100%;display:block}.mzr-s svg{pointer-events:none}

.mzr-tag{box-shadow:0 2px 8px rgba(20,30,50,.25);position:absolute;top:16px;left:50%;transform:translateX(-50%);padding:9px 18px;border-radius:99px;font-weight:700;font-size:16px;color:#33251c;opacity:0;z-index:40;pointer-events:none}
.g1{background:var(--g1,#fcf7ec)}.g2{background:var(--g2,#dfd0b9)}.g3{background:var(--g3,#80624a)}.mzr-tag.g3,.mzr-foot .gr.g3{color:var(--g3t,#fff)}.mzr .mzr-foot .gr{border:1px solid var(--gl,rgba(90,65,45,.38))}
.mzr-foot{padding:10px 14px 14px;min-height:78px;display:flex;align-items:center;justify-content:center;gap:10px;box-sizing:border-box}
.mzr-foot .btn{height:52px;min-width:190px;justify-content:center;font-size:15.5px}
.mzr-foot .gr{flex:1;max-width:220px;height:56px;border:0;border-radius:14px;color:#33251c;font-weight:700;font-size:15.5px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.mzr-foot .gr small{font-weight:500;font-size:12px}
.mzr-mesa{position:absolute;inset:0;overflow:auto;padding:16px 26px 40px;box-sizing:border-box;touch-action:pan-y;transform-origin:50% 40%;animation:mzIn .34s cubic-bezier(.2,.9,.3,1)}
@keyframes mzIn{from{transform:scale(1.5);opacity:0}to{transform:none;opacity:1}}
.mzr-mesa .g{display:flex;flex-wrap:wrap;gap:34px 38px;justify-content:center;align-items:flex-start;padding-top:12px}
.mzr-st{width:210px;border:0;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:14px;transition:transform .25s}
.mzr-st .p{position:relative;width:200px;height:142px}
.mzr-st .p span{position:absolute;inset:0;border-radius:9px;background:#fff;box-shadow:0 1px 4px rgba(20,30,50,.25);overflow:hidden;display:grid;place-items:center;border-top:7px solid var(--c)}
.mzr-st img{width:100%;height:100%;object-fit:contain;opacity:0;min-height:0}.mzr-st img.ok{opacity:1}
.mzr-st b{font-size:14.5px;overflow-wrap:anywhere}.mzr-st small{color:var(--muted);font-weight:600;margin-top:-10px}
.mzr-st.done{opacity:.55}
.mzr-end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;padding:20px}
.mzr-end strong{font-size:24px}.mzr-end p{margin:0;color:var(--muted);max-width:420px}.mzr-end div{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:8px}

.rs{display:inline-grid;place-items:center;flex:none;min-width:34px;height:24px;padding:0 6px;box-sizing:border-box;border:0;border-radius:7px;color:#33251c;font:700 12.5px/1 var(--font-ui)}
button.rs{position:relative}button.rs::after{content:"";position:absolute;inset:-10px -6px}
.mz-pile .rs{position:absolute;right:8px;bottom:8px;background:#fffdf8!important;height:28px}
.bx{flex:1;min-height:0;display:grid;grid-template-columns:304px minmax(0,1fr) 218px;gap:14px;padding:4px 18px 16px}
.bx.nl{grid-template-columns:48px minmax(0,1fr) 218px}.bx.nr{grid-template-columns:304px minmax(0,1fr) 48px}.bx.nl.nr{grid-template-columns:48px minmax(0,1fr) 48px}
.bx-p{background:var(--surface);border:1px solid var(--line);border-radius:16px;display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden}
.bx-p>header{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 4px 4px 14px;font-weight:700;font-size:14.5px;flex:none}
.bx-p>header button{width:44px;height:44px;border:0;background:none;color:var(--muted);display:grid;place-items:center;padding:0}
.bx.nl .bx-l>:not(header),.bx.nr .bx-r>:not(header),.bx.nl .bx-l header span,.bx.nr .bx-r header span{display:none}.bx.nl .bx-l header,.bx.nr .bx-r header{padding:4px 1px}
.bx-s{flex:1;min-height:0;overflow:auto;padding:0 14px 12px}
.bx-s .lab{margin:12px 0 7px;font-weight:600;font-size:12.5px;color:var(--muted)}
.bx .chips{display:flex;flex-wrap:wrap;gap:6px;margin:0}.bx .cb{min-height:38px}
.bx .cb.r{color:#33251c;border-color:transparent;background:var(--c)}.bx .cb.r[aria-pressed="true"]{box-shadow:0 0 0 2px var(--surface),0 0 0 4px var(--fg)}
.bx .mz-tree{max-height:none;margin:0 -8px}.bx .mz-tree label{gap:9px;padding-right:8px;padding-left:calc(8px + var(--l,0)*18px)}
.bx-t{border:0;background:none;color:var(--accent);font:700 13px/1 var(--font-ui);padding:0 9px;height:40px}
.bx-go{padding:12px 14px;border-top:1px solid var(--line);flex:none}.bx-go .btn{width:100%;height:48px;justify-content:center;font-size:15px}
.bx-c{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;min-height:0;gap:16px;text-align:center}
.tray{position:relative;width:min(92%,560px);max-height:100%;aspect-ratio:1.3}
.tray .back{position:absolute;inset:0;background:var(--boxd);border:1.5px solid var(--boxl);border-radius:14px}
.tray .lip{position:absolute;left:-1.6%;right:-1.6%;bottom:0;height:24%;background:var(--box);border:1.5px solid var(--boxl);border-radius:10px 10px 18px 18px;display:grid;place-items:center;color:var(--boxt);font-weight:700;font-size:15px}
.tray .tabs2{position:absolute;left:6%;right:6%;top:-20px;display:flex;gap:6px;align-items:flex-end;height:58px}
.tb2{flex:1;height:44px;border:1.5px solid rgba(60,40,25,.16);border-bottom:0;border-radius:12px 12px 0 0;background:var(--c);color:#33251c;font:700 13px/1 var(--font-ui);padding:0 4px 22px;transition:height .25s;white-space:nowrap;overflow:hidden}
.tb2.up{height:58px}.tb2.off{background:var(--boxd);color:var(--boxt);opacity:.75}
.tray .pc{position:absolute;left:5%;right:5%;top:32px;bottom:8%;border-radius:12px;background:#fff;border:1px solid var(--line);padding:0;overflow:hidden;display:grid;place-items:center;color:#6b5e4e}
.tray .pc:nth-of-type(1){transform:rotate(-1.2deg)}
.tray .pc img{width:100%;height:auto;align-self:start;opacity:0}.tray .pc img.ok{opacity:1}
.bx-nx{display:flex;flex-direction:column;gap:8px}.bx-nx div{display:flex;gap:9px;align-items:center;min-width:0;font-size:13px;font-weight:600}
.bx-nx img{width:62px;height:44px;flex:none;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:6px;opacity:0}.bx-nx img.ok{opacity:1}.bx-nx span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mzr-box{position:absolute;left:50%;top:50%;width:calc(var(--w) + 34px);height:calc(var(--h) + 34px);transform:translate(-50%,calc(-50% + 4px));background:var(--boxd);border:1.5px solid var(--boxl);border-radius:20px;transition:width .3s,height .3s}
.mzr-box .tabs2{position:absolute;left:26px;right:26px;top:-28px;height:44px;display:flex;gap:7px;align-items:flex-end;justify-content:center}
.mzr-box .tb2{max-width:170px;height:32px;padding-bottom:6px;display:grid;place-items:center}.mzr-box .tb2.up{height:44px;padding-bottom:14px}
.mzr-hint{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);max-width:min(560px,86%);background:#fff7dd;color:#33251c;border:1px solid #e8d9a8;border-radius:12px;padding:12px 16px;font-size:15.5px;line-height:1.45;z-index:30;pointer-events:none;white-space:pre-wrap}
.mzr-top .t small{font-family:ui-monospace,"Roboto Mono",monospace}.mzr-top .t strong{display:flex;gap:8px;align-items:center;justify-content:center}.mzr-top .t strong span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis}
.mzr-top [aria-pressed="true"] svg{fill:#ffd45e}
.mz-sheet textarea{font:inherit;font-weight:500;font-size:15px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);resize:vertical;user-select:text;-webkit-user-select:text;width:100%;box-sizing:border-box}
.mz-top .seg{overflow-x:auto;scrollbar-width:none;max-width:100%}.mz-top .seg button{white-space:nowrap;min-height:38px}
.nf{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0}.nf label{font-weight:600;font-size:14.5px}.nf>div{display:flex;align-items:center;gap:6px}.nf span{color:var(--muted);font-size:13px;min-width:44px}
.nf button{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);display:grid;place-items:center;padding:0}
.nf input{width:62px;height:44px;box-sizing:border-box;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);text-align:center;font:700 17px/1 ui-monospace,"Roboto Mono",monospace;-moz-appearance:textfield;user-select:text;-webkit-user-select:text}.nf input::-webkit-inner-spin-button{display:none}
.clock{font:700 26px/1 ui-monospace,"Roboto Mono",monospace;font-variant-numeric:tabular-nums}
.ring{position:relative;display:grid;place-items:center;flex:none}.ring svg{width:100%;height:100%;transform:rotate(-90deg)}.ring circle{fill:none;stroke-width:9;stroke:var(--line)}.ring circle+circle{stroke:var(--ring,var(--accent));stroke-linecap:round;transition:stroke-dashoffset .4s}.ring>div{position:absolute;text-align:center}
.bx-m{padding:0 14px 12px;border-bottom:1px solid var(--line);margin-bottom:10px}.bx-m button.gl{display:flex;width:100%;align-items:center;gap:12px;border:0;background:none;padding:2px 0;text-align:left;min-height:62px}.bx-m .gl b{display:block;font:700 20px/1.2 ui-monospace,"Roboto Mono",monospace}.bx-m small{color:var(--muted);font-weight:600;font-size:12.5px}
.bx-m .pm{display:flex;align-items:baseline;justify-content:space-between;margin:0 0 9px}.bx-m .tb{display:flex;gap:6px}.bx-m .tb .btn{flex:1;justify-content:center;padding:0 6px;font-size:13px}
.st{max-width:940px;margin:0 auto}.mz .st h3,.tm h3{font-size:16px;margin:26px 0 10px}
.kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:8px}.kp>*{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:13px 15px;text-align:left}.kp small{color:var(--muted);font-weight:600;font-size:12.5px;display:block}.kp b{font-size:27px;line-height:1.25;display:block}.kp em{font-style:normal;font-size:12.5px;color:var(--muted)}
.dc{display:flex;align-items:flex-end;gap:2px;height:150px;position:relative;border-bottom:1px solid var(--line);margin-top:24px}.dc button{flex:1;height:100%;border:0;background:none;padding:0;display:flex;align-items:flex-end;justify-content:center}.dc button i{width:min(24px,70%);background:var(--ring,var(--accent));border-radius:4px 4px 0 0;min-height:0}.dc button:hover i,.dc button:focus-visible i{opacity:.75}
.dc .gline{position:absolute;left:0;right:0;border-top:1.5px dashed var(--muted);pointer-events:none}.dc .gline span{position:absolute;right:0;bottom:3px;font-size:12px;color:var(--muted);background:var(--bg);padding:0 4px;font-weight:600}
.dx{display:flex;gap:2px;font-size:11.5px;color:var(--muted);padding-top:5px}.dx span{flex:1;text-align:center}.dtip{min-height:22px;font-size:13.5px;font-weight:600;margin-top:8px}
.br{display:grid;grid-template-columns:minmax(120px,230px) minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:9px 0;border:0;border-bottom:1px solid var(--line);background:none;width:100%;text-align:left;font-size:14.5px}.br strong{display:flex;gap:9px;align-items:center;font-weight:600;overflow-wrap:anywhere}.br .tr{height:10px;border-radius:5px;background:var(--line);overflow:hidden}.br .tr i{display:block;height:100%;background:var(--c,var(--ring,var(--accent)));border-radius:5px}.br small{color:var(--muted);font-size:12.5px;text-align:right;min-width:150px;font-weight:600}
.tm{max-width:820px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}.tm section{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:18px 20px}.tm h3{margin:0 0 8px}.tm .face{display:flex;flex-direction:column;align-items:center;gap:16px}.tm .face .ring{width:min(240px,60vw)}.tm .face .clock{font-size:44px}.tm .tb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.dots{display:flex;gap:7px;justify-content:center;margin-top:10px}.dots i{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--accent);box-sizing:border-box}.dots i.on{background:var(--accent)}
.tm .row{padding:10px 0}
.mzr-rest{position:absolute;inset:0;z-index:45;background:var(--desk);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}.mzr-rest .clock{font-size:64px}.mzr-rest strong{font-size:20px}.mzr-rest .tb{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.mzr-top .pmx{font-family:ui-monospace,"Roboto Mono",monospace;font-variant-numeric:tabular-nums}
@media (max-width:700px){.kp{grid-template-columns:repeat(2,minmax(0,1fr))}.tm{grid-template-columns:minmax(0,1fr)}.br{grid-template-columns:minmax(0,1fr) auto}.br .tr{grid-column:1/-1;order:3}.br small{min-width:0}}
@font-face{font-family:'DSHand';src:url(caveat-700.woff2) format('woff2');font-weight:700;font-display:swap}
/* handwriting only in titles */
.mz-top h2,.mz .st h3,.tm h3,.lb,.mz-deck .mz-meta strong,.mz-empty strong,.mzr-end>strong,.mzr-rest>strong,.shr-t,.calh strong{font-family:'DSHand',Caveat,var(--font-ui);font-weight:700;letter-spacing:0}
.mz-top h2{font-size:34px;line-height:1.1;padding-right:4px}.mz .st h3{font-size:29px;line-height:1.1}.tm h3{font-size:28px;line-height:1.1}.mz-deck .mz-meta strong{font-size:22.5px;line-height:1.05}.mz-empty strong{font-size:30px;line-height:1.1}.mzr-end>strong{font-size:42px;line-height:1.1}.mzr-rest>strong{font-size:40px;line-height:1.1}
.ele{color:var(--fg);display:block}.spk{position:absolute;pointer-events:none}
.lb{position:relative;background:#fffdf9;color:#3a2e24;border:1px solid var(--boxl);border-radius:4px;padding:5px 26px 6px;font-size:27px;line-height:1.1;transform:rotate(-2deg)}
.lb::before,.lb::after{content:"";position:absolute;width:44px;height:16px;background:repeating-linear-gradient(45deg,#f6d9a8 0 5px,#fff8e6 5px 9px);opacity:.93}.lb::before{left:-21px;top:-7px;transform:rotate(-34deg)}.lb::after{right:-21px;bottom:-6px;transform:rotate(-30deg)}
.tray .lip{align-content:center;gap:7px}.tray .lip small{font-size:13px;font-weight:600}
.mz-pile b svg{opacity:.85}
.icg{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px}.icg button{height:46px;border-radius:12px;border:1.5px solid transparent;background:var(--surface-2);color:var(--fg);display:grid;place-items:center;padding:0}.icg button[aria-pressed="true"]{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent)}
.calh{display:flex;align-items:center;gap:6px}.calh{max-width:520px}.calh strong{flex:1;font-size:26px}.calh button{width:44px;height:44px;border:0;background:none;color:var(--fg);display:grid;place-items:center;padding:0}.calh button:disabled{opacity:.25}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;max-width:520px;font-size:13px;text-align:center}.cal>small{color:var(--muted);font-weight:600;padding:4px 0}.cal button{border:0;border-radius:10px;height:44px;color:var(--fg);font-weight:600;padding:0;background:var(--k,transparent)}.cal button.now{outline:2px solid var(--accent);outline-offset:1px}.cal button:disabled{color:var(--muted);opacity:.55}
.k0{--k:color-mix(in srgb,var(--line) 45%,transparent)}.k1{--k:color-mix(in srgb,var(--ring,var(--accent)) 22%,var(--surface))}.k2{--k:color-mix(in srgb,var(--ring,var(--accent)) 45%,var(--surface))}.k3{--k:color-mix(in srgb,var(--ring,var(--accent)) 78%,var(--surface))}
.cal button.k3{color:var(--kt,#fff)}.leg{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted);margin-top:10px;font-weight:600;flex-wrap:wrap}.leg i{width:17px;height:17px;border-radius:5px;background:var(--k)}
.shr{display:block;margin:0 auto;height:min(56vh,520px);border-radius:16px;border:1px solid var(--line)}
.mzr{animation:mzFade .22s}@keyframes mzFade{from{opacity:0}to{opacity:1}}
.mzr.out{pointer-events:none;background:transparent;transition:background .34s}.mzr.out .mzr-top,.mzr.out .mzr-foot,.mzr.out .mzr-box,.mzr.out .mzr-c:not(.fly){opacity:0;transition:opacity .16s}.mzr .mzr-c.fly{transition:transform .5s cubic-bezier(.3,.85,.3,1)}
@media (max-width:900px){.bx,.bx.nl,.bx.nr,.bx.nl.nr{display:block;overflow:auto;padding:4px 12px 40px}.bx-p{overflow:visible;margin-bottom:14px}.bx-s{overflow:visible}.bx-c{padding:26px 0 20px}.bx.nl .bx-l header,.bx.nr .bx-r header{padding:4px 4px 4px 14px}.bx.nl .bx-l header span,.bx.nr .bx-r header span{display:inline}.mzr-top .lbl2{display:none}}
@media (max-width:640px){.lb{font-size:21px;padding:3px 18px 4px}.tray .lip{gap:3px}.tray .lip small{font-size:12px}.mz-grid,.mz-cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}.mz-top{padding:12px 12px 8px}.mz-body{padding:4px 12px 60px}.mz-crumbs{padding:0 12px 4px}.mzr-foot .btn{min-width:0;flex:1}.mzr-top .btn span{display:none}.mzr-st{width:150px}.mzr-st .p{width:140px;height:100px}}
@media (prefers-reduced-motion:reduce){.mzr-c,.mzr-f,.mzr-mesa{transition-duration:.01s;animation-duration:.01s}}
`;
document.head.appendChild(css);

/* ---------- screens ---------- */
const root = document.createElement('section'); root.className = 'mz'; root.hidden = true; root.setAttribute('aria-label', 'Mazos'); $('#stage').appendChild(root);
const bar = document.createElement('div'); bar.className = 'cardbar'; bar.hidden = true; $('#stage').before(bar);
const wrap = document.createElement('div'); wrap.className = 'sheet-wrap'; wrap.hidden = true; wrap.innerHTML = '<section class="sheet mz-sheet" role="dialog" aria-modal="true"></section>'; document.body.appendChild(wrap);
const sheet = wrap.firstChild;
const menu = document.createElement('div'); menu.className = 'menu mz-menu'; menu.hidden = true; document.body.appendChild(menu);
const rev = document.createElement('section'); rev.className = 'mzr'; rev.hidden = true; rev.setAttribute('aria-label', 'Repasar'); document.body.appendChild(rev);
const imgIn = document.createElement('input'); imgIn.type = 'file'; imgIn.accept = 'image/*'; imgIn.hidden = true; document.body.appendChild(imgIn);

async function show(deckId, v){
  A.showHome(); on = true; root.hidden = false;
  if (v) view = v;
  if (deckId !== undefined) cur = deckId;
  if (cur && view === 'box') view = 'decks';
  A.renderTabs(); $('#docName').textContent = 'Mazos'; $('#docMeta').textContent = '';
  if (!loaded) root.innerHTML = '<div class="mz-empty">Abriendo tus mazos…</div>';
  try { await load(); wake(); }
  catch(e){ console.warn(e); root.innerHTML = '<div class="mz-empty"><strong>No pude abrir tus mazos</strong><span>No se borró nada. La tableta no dejó leer la memoria del navegador.</span><button type="button" class="btn primary" data-a="retry">Reintentar</button></div>'; return; }
  render(); markSync(1500, true);
}
function hide(){ if (on){ on = false; root.hidden = true; } menu.hidden = true; }
function syncLabel(){
  if (saveSt === 'error') return ['bad', 'cloud', 'No se está guardando en la tableta'];
  return { none:['warn', 'cloud', 'Solo en la tableta · Conectar Drive'], auth:['warn', 'cloud', 'Guardado en la tableta · Toca para subir a Drive'], offline:['', 'cloud', 'Guardado en la tableta · Sin internet'], pend:['', 'cloud', 'Guardado en la tableta · Sube en un momento'],
    saving:['', 'cloud', 'Subiendo a Drive…'], error:['warn', 'cloud', 'Guardado en la tableta · Reintentar Drive'], saved:['', 'check', 'Guardado en la tableta y en Drive'] }[driveSt] || ['', 'check', 'Guardado en la tableta'];
}
function paintSync(){ const b = root.querySelector('.mz-sync'); if (!b) return; const [c, ic, t] = syncLabel(); b.className = 'mz-sync ' + c; b.innerHTML = svg(ic, 16) + t; }
function deckTile(d, showPath){
  const all = cardsUnder(tree(d.id)), due = all.filter(isDue).length, sub = kids(d.id).length;
  return `<div class="mz-deck" role="button" tabindex="0" data-deck="${d.id}" aria-label="Abrir mazo ${esc(d.name)}">
    <div class="mz-pile" style="--c:${RC[rOf(d.id)]}"><i></i><i></i><b>${mi(iconOf(d.id), 46)}</b>${sub ? `<span class="n">${plural(sub, 'tema', 'temas')}</span>` : ''}${seal(rOf(d.id), `data-seal="${d.id}"`)}
      <button type="button" class="mz-star" data-star="${d.id}" aria-pressed="${!!d.fav}" aria-label="${d.fav ? 'Quitar de Mis favoritos' : 'Agregar a Mis favoritos'}">${svg('star', 24)}</button></div>
    <div class="mz-meta"><div><strong>${esc(d.name)}</strong><small>${showPath && d.parent ? esc(pathTxt(d.parent)) + '<br>' : ''}${plural(all.length, 'tarjeta', 'tarjetas')}${due ? ` · <em>${due} para hoy</em>` : ''}</small></div>
      <button type="button" class="mz-more" data-dmenu="${d.id}" aria-label="Opciones de ${esc(d.name)}">${svg('dots', 20)}</button></div></div>`;
}
function cardTile(c){
  return `<div class="mz-card" role="button" tabindex="0" data-card="${c.id}" aria-label="Abrir ${esc(c.name)}"><div class="mz-th"><img alt="" data-th="${c.id}"></div>
    <div class="mz-meta" style="padding-left:2px"><div><strong style="font-size:14px">${esc(c.name)}</strong><small>${dueTxt(c)}${c.faces === 2 ? ' · 2 caras' : ''}</small></div><button type="button" class="mz-more" data-cmenu="${c.id}" aria-label="Opciones de ${esc(c.name)}">${svg('dots', 20)}</button></div></div>`;
}
function render(){
  if (!on || !loaded) return;
  if (cur && !live(decks.get(cur))) cur = null;
  const keep = root.querySelector('.mz-body'), st = keep && root.dataset.at === view + cur ? keep.scrollTop : 0;
  const kb = root.querySelector('.bx-l .bx-s'), keepBox = kb ? kb.scrollTop : null;
  const d = cur && decks.get(cur), all = d ? cardsUnder(tree(d.id)) : allCards(), due = all.filter(isDue).length;
  let h = '<div class="mz-top">';
  if (d) h += `<button type="button" class="btn back-btn" data-a="up" aria-label="Volver">${svg('left', 18)}</button><h2>${esc(d.name)}</h2><button type="button" class="mz-star" style="position:static;color:var(--muted)" data-star="${d.id}" aria-pressed="${!!d.fav}" aria-label="${d.fav ? 'Quitar de Mis favoritos' : 'Agregar a Mis favoritos'}">${svg('star', 24)}</button>${seal(rOf(d.id), `data-seal="${d.id}"`)}`;
  else h += `<div class="seg">${[['box', 'Mi Caja'], ['decks', 'Mis mazos'], ['stats', 'Estadísticas'], ['timer', 'Temporizador']].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === (view === 'fav' || view === 'trash' ? 'decks' : view)}">${l}</button>`).join('')}</div>`;
  h += '<span class="mz-sp"></span>';
  if (view === 'decks' || view === 'fav' || d){
    if (all.length && (d || view === 'fav')) h += `<button type="button" class="btn${d ? '' : ' primary'}" data-a="review">${svg('cards', 18)}Repasar${due ? ` (${due})` : ''}</button>`;
    if (!d) h += `<button type="button" class="btn" data-a="io">${svg('folder', 18)}Importar / exportar</button><button type="button" class="btn primary" data-a="newdeck">${svg('plus', 18)}Especialidad</button>`;
    else { if (level(d.id) < MAX_LEVEL) h += `<button type="button" class="btn" data-a="newdeck">${svg('plus', 18)}Tema</button>`; h += `<button type="button" class="btn primary" data-a="newcard">${svg('plus', 18)}Tarjeta</button>`; }
  }
  h += '</div>';
  if (d) h += `<nav class="mz-crumbs" aria-label="Ubicación"><button type="button" data-go="">${view === 'fav' ? 'Mis favoritos' : 'Mis mazos'}</button>${path(d.id).map(x => `›<button type="button" data-go="${x.id}">${esc(x.name)}</button>`).join('')}</nav>`;
  if (!d && view === 'box'){
    root.innerHTML = h.replace('<span class="mz-sp"></span>', '<span class="mz-sp"></span><button type="button" class="mz-sync"></button>') + boxHtml(); root.dataset.at = 'box';
    if (keepBox != null) root.querySelector('.bx-l .bx-s').scrollTop = keepBox; paintSync(); watchThumbs(root); return;
  }
  if (!d && (view === 'stats' || view === 'timer')){
    root.innerHTML = h.replace('<span class="mz-sp"></span>', '<span class="mz-sp"></span><button type="button" class="mz-sync"></button>') + `<div class="mz-body">${view === 'stats' ? statsHtml() : timerHtml()}</div>`;
    root.dataset.at = view + cur; root.querySelector('.mz-body').scrollTop = st; paintSync(); return;
  }
  h += '<div class="mz-body">';
  if (!d) h += `<div class="chips" style="display:flex;gap:7px;margin:0 0 2px">${[['decks', 'Todos'], ['fav', 'Favoritos'], ['trash', 'Papelera']].map(([v, l]) => `<button type="button" class="cb" data-v="${v}" aria-pressed="${view === v}">${l}</button>`).join('')}</div>`;
  h += '<button type="button" class="mz-sync"></button>';
  if (d){
    const sub = kids(d.id), cs = cardsIn(d.id);
    if (sub.length) h += `<div class="mz-sec">Temas</div><div class="mz-grid">${sub.map(x => deckTile(x)).join('')}</div><div class="mz-sec">Tarjetas de aquí</div>`;
    h += `<div class="mz-cards"><div class="mz-card new" role="button" tabindex="0" data-a="newcard"><div class="mz-th">${svg('plus', 28)}</div><strong style="font-size:14px;padding-left:2px">Escribir con lápiz</strong></div><div class="mz-card new" role="button" tabindex="0" data-a="typed"><div class="mz-th">${svg('text', 28)}</div><strong style="font-size:14px;padding-left:2px">Rápida con teclado</strong></div>${cs.map(cardTile).join('')}</div>`;
  } else if (view === 'trash') h += trashHtml();
  else {
    const list = view === 'fav' ? [...decks.values()].filter(x => live(x) && x.fav).sort(byName) : kids(null);
    const fc = view === 'fav' ? allCards().filter(c => c.fav) : [];
    if (list.length || fc.length) h += (list.length ? `<div class="mz-grid" style="margin-top:10px">${list.map(x => deckTile(x, view === 'fav')).join('')}</div>` : '') + (fc.length ? `<div class="mz-sec">Tarjetas favoritas</div><div class="mz-cards">${fc.map(cardTile).join('')}</div>` : '');
    else h += view === 'fav' ? `<div class="mz-empty">${elephant(120)}<strong>Aún no tienes favoritos</strong><span>Toca la estrella de una especialidad, un tema o una tarjeta y aparecerá aquí.</span></div>`
      : `<div class="mz-empty">${elephant(120)}<strong>Crea tu primera especialidad</strong><span>Por ejemplo, Cirugía general. Adentro puedes poner temas y tarjetas.</span><button type="button" class="btn primary" data-a="newdeck">${svg('plus', 18)}Especialidad</button></div>`;
  }
  root.innerHTML = h + '</div>'; root.dataset.at = view + cur;
  root.querySelector('.mz-body').scrollTop = st; paintSync(); watchThumbs(root);
}
/* ---------- Mi Caja: choose what to study; the tabs of the box are the yield filter ---------- */
const P = A.prefs, offSet = () => new Set(P.mzOff || []);
const rank = c => rOf(c.deck) || 4;
function treeOrder(){ const o = new Map(); const go = id => kids(id).forEach(d => { o.set(d.id, o.size); go(d.id); }); go(null); return o; }
const ofMode = (L, m) => m === 'due' ? L.filter(isDue) : m === 'err' ? L.filter(isErr) : L;
function order(L, how){
  if (how === 'mix') return shuffle(L.slice());
  const o = treeOrder(); return L.slice().sort((a, b) => rank(a) - rank(b) || o.get(a.deck) - o.get(b.deck) || (a.ord || 0) - (b.ord || 0));
}
const boxMode = () => P.mzMode || 'due', boxOrd = () => P.mzOrd || 'r';
function boxList(){ const off = offSet(), r = P.mzR || 0; return ofMode(allCards(), boxMode()).filter(c => !off.has(c.deck) && (!r || (rOf(c.deck) || 9) === r)); }
function rTabs(count, act, tag){ return [1, 2, 3, 9].filter(r => r < 9 || count(9)).map(r => { const n = count(r), u = act === r; return `<${tag} class="tb2${u ? ' up' : n ? '' : ' off'}" style="--c:${RC[r % 9]}"${tag === 'button' ? ` type="button" data-br="${u ? 0 : r}" aria-pressed="${u}"` : ''}>${r < 9 ? 'R' + r : 'Sin R'} · ${n}</${tag}>`; }).join(''); }
function boxHtml(){
  const all = allCards();
  if (!kids(null).length) return `<div class="mz-empty">${elephant(120)}<strong>Tu caja está vacía</strong><span>Crea una especialidad, por ejemplo Cirugía general. Adentro pones sus temas y sus tarjetas.</span><button type="button" class="btn primary" data-a="newdeck">${svg('plus', 18)}Especialidad</button></div>`;
  const off = offSet(), r = P.mzR || 0, base = ofMode(all, boxMode()), on1 = base.filter(c => !off.has(c.deck)), L = order(boxList(), boxOrd() === 'mix' ? 'r' : 'r');
  const cnt = k => on1.filter(c => (rOf(c.deck) || 9) === k).length, hit = c => !r || (rOf(c.deck) || 9) === r;
  const ch = (k, v, now, t) => `<button type="button" class="cb" data-bk="${k}" data-bv="${v}" aria-pressed="${v === now}">${t}</button>`;
  const rows = treeRows(kids(null), (d, l) => { const n = base.filter(c => hit(c)).filter(c => path(c.deck).some(x => x.id === d.id)).length, T = tree(d.id); return r && !n ? '' : `<label style="--l:${l}"><input type="checkbox" data-bpick="${d.id}" ${T.every(i => !off.has(i)) ? 'checked' : ''}><span>${esc(d.name)}</span><small>${n}</small>${seal(rOf(d.id), `data-seal="${d.id}"`)}</label>`; });
  const top = L[0], none = all.length ? { due:'Nada pendiente para hoy con estos filtros.', err:'No tienes errores ni dudas con estos filtros.', free:'No hay tarjetas con estos filtros.' }[boxMode()] : 'Aún no tienes tarjetas. Créalas en Mis mazos.';
  return `<div class="bx${P.mzNl ? ' nl' : ''}${P.mzNr ? ' nr' : ''}">
    <section class="bx-p bx-l" aria-label="Seleccionar tarjetas"><header><span>Seleccionar tarjetas</span><button type="button" data-bside="mzNl" aria-label="${P.mzNl ? 'Mostrar' : 'Contraer'} el panel">${svg(P.mzNl ? 'right' : 'left', 20)}</button></header>
      <div class="bx-s"><div class="chips"><button type="button" class="cb" data-br="0" aria-pressed="${!r}">Todas</button>${[1, 2, 3].map(k => `<button type="button" class="cb r" style="--c:${RC[k]}" data-br="${k}" aria-pressed="${r === k}">R${k}</button>`).join('')}</div>
      <div class="lab">Qué tarjetas</div><div class="chips">${ch('mzMode', 'due', boxMode(), 'Para hoy')}${ch('mzMode', 'err', boxMode(), 'Errores y dudas')}${ch('mzMode', 'free', boxMode(), 'Todas')}</div>
      <div class="lab">Orden</div><div class="chips">${ch('mzOrd', 'r', boxOrd(), 'R1 → R2 → R3')}${ch('mzOrd', 'mix', boxOrd(), 'Aleatorio')}</div>
      <div class="lab" style="display:flex;align-items:center;gap:4px;margin:8px 0 0"><span style="flex:1">Especialidades</span><button type="button" class="bx-t" data-ball="1">Todo</button><button type="button" class="bx-t" data-ball="0">Limpiar</button></div>
      <div class="mz-tree" style="margin-top:0">${rows || '<p class="hint" style="padding:0 8px">Ningún tema tiene este sello.</p>'}</div></div>
      <div class="bx-go"><button type="button" class="btn primary" data-a="go" ${L.length ? '' : 'disabled'}>Estudiar selección (${L.length})</button></div></section>
    <section class="bx-c"><div class="tray"><div class="tabs2">${rTabs(cnt, r, 'button')}</div><div class="back" style="top:18px"></div>
      ${top ? `<div class="pc"></div><button type="button" class="pc" data-a="go" aria-label="Estudiar selección"><img alt="" data-th="${top.id}"></button>` : `<div class="pc"><span style="padding:0 20px 22%;font-size:15px">${none}</span></div>`}<div class="lip"><span class="lb">Caja de estudio</span><small>${L.length ? plural(L.length, 'tarjeta lista', 'tarjetas listas') : 'Sin tarjetas con estos filtros'}</small></div>${spark(26, 'right:-5%;top:-30px')}${spark(15, 'right:-7%;top:4px')}${spark(18, 'left:-6%;bottom:30%')}</div></section>
    <section class="bx-p bx-r" aria-label="Tu día"><header><span>Tu día</span><button type="button" data-bside="mzNr" aria-label="${P.mzNr ? 'Mostrar' : 'Contraer'} el panel">${svg(P.mzNr ? 'left' : 'right', 20)}</button></header>${dayHtml()}
      <div class="bx-s bx-nx"><small style="font-weight:700">Próximas tarjetas</small>${boxOrd() === 'mix' ? '<p class="hint">En orden aleatorio, la siguiente es sorpresa.</p>' : L.slice(0, 8).map(c => `<div><img alt="" data-th="${c.id}">${seal(rOf(c.deck))}<span>${esc(c.name)}</span></div>`).join('') || '<p class="hint">Aquí verás las que siguen.</p>'}</div></section></div>`;
}
const ringSvg = (p, attr = '') => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" pathLength="100"/><circle cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 * (1 - clamp(p, 0, 1))}" ${attr} ${p > .002 ? '' : 'style="opacity:0"'}/></svg>`;
function dayHtml(){
  const t = today(), g = goal(), k = streak();
  return `<div class="bx-m"><button type="button" class="gl" data-a="goal" aria-label="Meta de hoy: ${t.n} de ${g}. Cambiar meta"><span class="ring" style="width:54px;height:54px">${ringSvg(t.n / g)}</span><span><small>Meta de hoy</small><b>${t.n}/${g}</b></span></button><small>${k ? `Racha: ${plural(k, 'día', 'días')}` : 'Tu racha empieza con la primera tarjeta'}</small></div>
    <div class="bx-m"><div class="pm"><small data-tph>${PH[T.ph]}</small><span class="clock" data-clock>${mmss(tLeft())}</span></div><div class="tb" data-tb="s">${tBtns(true)}</div><button type="button" class="bx-t" style="padding:0" data-a="timer">Cambiar tiempos</button></div>`;
}
function timerHtml(){
  const t = today();
  return `<div class="tm"><section class="face"><strong data-tph>${PH[T.ph]}</strong><div class="ring">${ringSvg(1 - tLeft() / tFull(), 'data-cring')}<div><div class="clock" data-clock>${mmss(tLeft())}</div><div class="dots" data-dots aria-hidden="true">${dots()}</div></div></div><div class="tb" data-tb="b">${tBtns()}</div><small style="color:var(--muted);font-weight:600">Hoy: ${plural(t.pom, 'sesión completa', 'sesiones completas')} · ${t.min} min</small></section>
    <section id="mzCfg"><h3>Tus tiempos</h3>${num('w', 'Estudio', T.cfg.w, 'min')}${num('b', 'Descanso', T.cfg.b, 'min')}${num('l', 'Descanso largo', T.cfg.l, 'min')}${num('every', 'Descanso largo cada', T.cfg.every, 'sesiones')}<p class="hint">Escribe el número que quieras o usa − y +. Si el reloj ya está corriendo, el cambio vale desde el siguiente tiempo.</p>
      <div class="row"><div class="lab">Seguir solo al terminar cada tiempo</div><input type="checkbox" class="switch" data-tsw="auto" ${T.cfg.auto ? 'checked' : ''} aria-label="Seguir solo al terminar cada tiempo"></div>
      <div class="row"><div class="lab">Preguntarme antes de cada repaso</div><input type="checkbox" class="switch" data-tsw="ask" ${P.mzAsk !== false ? 'checked' : ''} aria-label="Preguntarme antes de cada repaso si uso el tiempo"></div></section></div>`;
}
numbers(root, setCfg);
root.addEventListener('change', e => { const k = e.target.dataset.tsw; if (k === 'auto') setCfg('auto', e.target.checked); else if (k === 'ask'){ P.mzAsk = e.target.checked; A.savePrefs(); } });
const tally = L => ({ all:L.length, dom:L.filter(isDom).length, due:L.filter(isDue).length, err:L.filter(isErr).length });
const barRow = (name, x, c, attr, lead = '') => `<${attr ? 'button type="button" ' + attr : 'div'} class="br"><strong>${lead}<span>${name}</span></strong><span class="tr"><i style="width:${x.all ? x.dom / x.all * 100 : 0}%;${c ? '--c:' + c : ''}"></i></span><small>${x.dom} de ${x.all} dominadas${x.due || x.err ? `<br>${[x.due ? x.due + ' para hoy' : '', x.err ? plural(x.err, 'error o duda', 'errores o dudas') : ''].filter(Boolean).join(' · ')}` : ''}</small></${attr ? 'button' : 'div'}>`;
const dayName = d => new Date(d + 'T12:00').toLocaleDateString('es-PE', { weekday:'long', day:'numeric', month:'long' });
function statsHtml(){
  const all = allCards(), t = today(), g = goal(), L = lastDays(14), S0 = L.map(daySum), top = Math.max(g, ...S0.map(x => x.n)) * 1.08, wk = lastDays(7).map(daySum), sum = k => wk.reduce((n, x) => n + x[k], 0), k = streak(), pend = !!P.mzPend;
  const info = (d, x) => `${dayName(d)}: ${plural(x.n, 'tarjeta', 'tarjetas')}${x.n ? ` · ${x.ok} la sé, ${x.du} con duda, ${x.no} no la sé` : ''}`;
  let specs = kids(null).flatMap(d => [[d, 0]].concat(kids(d.id).map(x => [x, 1]))).map(([d, l]) => [d, l, tally(cardsUnder(tree(d.id)))]).filter(x => x[2].all && (!pend || x[2].due || x[2].err));
  return `<div class="st"><div style="display:flex;justify-content:flex-end"><button type="button" class="btn" data-share>Crear resumen del día</button></div><div class="kp"><div><small>Racha</small><b>${plural(k, 'día', 'días')}</b><em>seguidos repasando</em></div><button type="button" data-a="goal"><small>Meta de hoy</small><b>${t.n}/${g}</b><em>${t.n >= g ? '¡Cumplida!' : 'Toca para cambiarla'}</em></button><div><small>Dominadas</small><b>${all.filter(isDom).length}</b><em>de ${plural(all.length, 'tarjeta', 'tarjetas')}</em></div><div><small>Pomodoro, 7 días</small><b>${sum('min')} min</b><em>${plural(sum('pom'), 'sesión', 'sesiones')}</em></div></div>
    <p class="hint">Dominada: ya vuelve cada 15 días o más. El repaso libre no suma a la meta.</p>
    <div data-tb0><h3>Tarjetas por día</h3><div class="dc" role="group" aria-label="Tarjetas repasadas en los últimos 14 días"><div class="gline" style="bottom:${g / top * 100}%"><span>Meta ${g}</span></div>${S0.map((x, i) => `<button type="button" data-tip="${esc(info(L[i], x))}" aria-label="${esc(info(L[i], x))}"><i style="height:${x.n / top * 100}%"></i></button>`).join('')}</div><div class="dx" aria-hidden="true">${L.map(d => `<span>${+d.slice(8)}</span>`).join('')}</div><div class="dtip" aria-live="polite">${info(L[13], S0[13])}</div></div>
    <h3>Calendario de estudio</h3>${calHtml()}
    <h3>Por rentabilidad</h3>${[1, 2, 3, 0].map(r => [r, tally(all.filter(c => rOf(c.deck) === r))]).filter(([r, x]) => r || x.all).map(([r, x]) => barRow(['Sin asignar', 'Alta', 'Media', 'Baja'][r], x, RC[r], '', seal(r))).join('')}
    <h3 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span style="flex:1">Por especialidad y tema</span><button type="button" class="cb" data-pend aria-pressed="${pend}">Solo pendientes o falladas</button></h3>${specs.map(([d, l, x]) => barRow(esc(d.name), x, '', `data-deck="${d.id}" style="${l ? 'padding-left:22px' : ''}"`, seal(rOf(d.id)))).join('') || `<p class="hint">${all.length ? 'No tienes tarjetas pendientes ni falladas.' : 'Cuando crees tarjetas verás aquí tu avance.'}</p>`}</div>`;
}
let calAt = 0; /* months back */
function calHtml(){
  const now = new Date(dayOf(Date.now()) + 36e5 * 6), m = new Date(now.getFullYear(), now.getMonth() - calAt, 1), y = m.getFullYear(), mo = m.getMonth(), g = goal(), len = new Date(y, mo + 1, 0).getDate(), td = dayStr(Date.now()); let h = '';
  for (let i = 1; i <= len; i++){ const d = `${y}-${pad(mo + 1)}-${pad(i)}`, n = daySum(d).n, t = `${dayName(d)}: ${plural(n, 'tarjeta', 'tarjetas')}`; h += d > td ? `<button type="button" disabled>${i}</button>` : `<button type="button" class="k${!n ? 0 : n >= g ? 3 : n >= g / 2 ? 2 : 1}${d === td ? ' now' : ''}" data-tip="${esc(t)}" aria-label="${esc(t)}">${i}</button>`; }
  return `<div data-tb0 id="mzCal"><div class="calh"><strong>${(x => x[0].toUpperCase() + x.slice(1))(m.toLocaleDateString('es-PE', { month:'long', year:'numeric' }))}</strong><button type="button" data-cal="1" aria-label="Mes anterior">${svg('left', 20)}</button><button type="button" data-cal="-1" aria-label="Mes siguiente" ${calAt ? '' : 'disabled'}>${svg('right', 20)}</button></div>
    <div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<small aria-hidden="true">${x}</small>`).join('')}${'<span></span>'.repeat((m.getDay() + 6) % 7)}${h}</div><div class="leg"><i class="k0"></i>Nada<i class="k1"></i>Un poco<i class="k2"></i>Media meta<i class="k3"></i>Meta cumplida</div><div class="dtip" aria-live="polite"></div></div>`;
}
/* ---------- the day in one picture, to share ---------- */
async function dayPicture(){
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  await Promise.all([document.fonts.load('700 120px DSHand, Caveat', 'Mi día'), document.fonts.load('700 200px Inter', '0')]).catch(() => {});
  const V = { bg:cssVar('--box'), line:cssVar('--boxl'), fg:cssVar('--boxt'), pap:'#fffdf9', ink:'#33251c' }, t = today(), k = streak(), dom = allCards().filter(isDom).length;
  const txt = (s, px, py, f, col) => { x.font = f; x.fillStyle = col; x.textAlign = 'center'; x.fillText(s, px, py); }, rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
  x.fillStyle = V.bg; x.fillRect(0, 0, W, H); txt('Mi día de estudio', W / 2, 330, '700 128px DSHand, Caveat', V.fg);
  rr(110, 470, 860, 860, 48); x.fillStyle = V.pap; x.fill(); x.save(); x.clip(); x.strokeStyle = 'rgba(120,95,70,.1)'; x.lineWidth = 2; for (let i = 0; i < 18; i++){ x.beginPath(); x.moveTo(110 + i * 54, 470); x.lineTo(110 + i * 54, 1330); x.moveTo(110, 470 + i * 54); x.lineTo(970, 470 + i * 54); x.stroke(); } x.restore(); rr(110, 470, 860, 860, 48); x.strokeStyle = V.line; x.lineWidth = 3; x.stroke();
  x.save(); x.translate(W / 2, 470); x.rotate(-.05); x.beginPath(); x.rect(-140, -32, 280, 64); x.clip(); x.fillStyle = '#fff8e6'; x.fillRect(-140, -32, 280, 64); x.strokeStyle = '#f6d9a8'; x.lineWidth = 18; for (let i = -240; i < 240; i += 46){ x.beginPath(); x.moveTo(i, 50); x.lineTo(i + 100, -50); x.stroke(); } x.restore();
  txt(String(t.n), W / 2, 800, '700 240px Inter, sans-serif', V.ink); txt(t.n === 1 ? 'tarjeta repasada' : 'tarjetas repasadas', W / 2, 890, '500 50px Inter, sans-serif', V.ink);
  const time = t.min >= 60 ? `${Math.floor(t.min / 60)} h ${t.min % 60 ? pad(t.min % 60) : ''}`.trim() : t.min + ' min';
  [[k, k === 1 ? 'día de racha' : 'días de racha'], t.min ? [time, 'de estudio'] : [dom, dom === 1 ? 'dominada' : 'dominadas']].forEach(([a, b], i) => { txt(String(a), 325 + i * 430, 1110, '700 100px Inter, sans-serif', V.ink); txt(b, 325 + i * 430, 1180, '500 42px Inter, sans-serif', V.ink); });
  if (t.n >= goal()) txt('¡Meta cumplida!', W / 2, 1285, '700 76px DSHand, Caveat', V.ink);
  x.fillStyle = '#edbe62'; [[915, 400, 2.6], [1000, 480, 1.4], [85, 1290, 2]].forEach(([a, b, z]) => { x.save(); x.translate(a, b); x.scale(z, z); x.translate(-17, -17); x.fill(new Path2D(SPARK)); x.restore(); });
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="728" height="596" viewBox="56 76 364 298">${ELE(V.fg)}</svg>`); await im.decode(); x.drawImage(im, W / 2 - 200, 1395, 400, 327);
  txt(`${new Date(dayStr(Date.now()) + 'T12:00').toLocaleDateString('es-PE', { day:'numeric', month:'long' })} · DrawSky`, W / 2, 1815, '500 42px Inter, sans-serif', V.fg); return c;
}
let shr = null;
async function shareSheet(){
  const c = await dayPicture(), blob = await new Promise(r => c.toBlob(r, 'image/png')), f = new File([blob], `mi-dia-de-estudio-${dayStr(Date.now())}.png`, { type:'image/png' });
  if (shr) URL.revokeObjectURL(shr.u); shr = { f, u:URL.createObjectURL(blob) }; openSheet({ k:'share', can:!!(navigator.canShare && navigator.canShare({ files:[f] })) });
}
const tipOn = e => { const b = e.target.closest && e.target.closest('[data-tip]'); if (b) b.closest('[data-tb0]').querySelector('.dtip').textContent = b.dataset.tip; };
root.addEventListener('pointerover', tipOn); root.addEventListener('focusin', tipOn); root.addEventListener('click', tipOn);
function boxClick(b){
  const D = b.dataset;
  if (D.br !== undefined) P.mzR = +D.br;
  else if (D.bk) P[D.bk] = D.bv;
  else if (D.bside) P[D.bside] = !P[D.bside];
  else if (D.ball !== undefined) P.mzOff = +D.ball ? [] : [...decks.values()].filter(live).map(d => d.id);
  A.savePrefs(); render();
}
root.addEventListener('change', e => {
  const id = e.target.dataset.bpick; if (!id) return; const off = offSet();
  tree(id).forEach(i => { if (e.target.checked) off.delete(i); else off.add(i); }); P.mzOff = [...off]; A.savePrefs(); render();
});
function sealMenu(btn, id){
  openMenu(btn, [1, 2, 3, 0].map(r => ['seal' + r, null, `${seal(r)}${['Quitar sello', 'Alta rentabilidad', 'Media rentabilidad', 'Baja rentabilidad'][r]}`]), id);
}

/* ---------- bin: what you delete can be brought back for 30 days ---------- */
function trashRoots(){ return [...decks.values()].map(x => ['deck', x]).concat([...cards.values()].map(x => ['card', x])).filter(([, x]) => x.del && !x.gone && x.dg === x.id).sort((a, b) => b[1].del - a[1].del); }
function trashHtml(){
  const L = trashRoots();
  if (!L.length) return `<div class="mz-empty">${elephant(120)}<strong>La papelera está vacía</strong><span>Lo que elimines se queda aquí 30 días por si te arrepientes.</span></div>`;
  return `<div class="mz-tree" style="max-height:none;margin-top:8px">${L.map(([k, x]) => `<label style="cursor:default">${svg(k === 'deck' ? 'cards' : 'fdoc', 20)}<span>${esc(x.name)}<br><small>${k === 'deck' ? 'Mazo con ' + plural([...cards.values()].filter(c => c.dg === x.id && !c.gone).length, 'tarjeta', 'tarjetas') : 'Tarjeta'} · se borra en ${plural(Math.max(1, Math.ceil((x.del + KEEP_TRASH - Date.now()) / DAY)), 'día', 'días')}</small></span><button type="button" class="btn" data-restore="${x.id}">Recuperar</button></label>`).join('')}</div>`;
}
function remove(id){
  const t = Date.now(), d = decks.get(id);
  const set = x => { x.del = t; x.dg = id; };
  if (d){ const ids = tree(id); cardsUnder(ids).forEach(c => { set(c); putCard(c); A.closeCard(c.id); }); ids.forEach(i => { const x = decks.get(i); set(x); putDeck(x); }); if (cur && ids.includes(cur)) cur = d.parent || null; }
  else { const c = cards.get(id); set(c); putCard(c); A.closeCard(id); }
  toast('Está en la papelera por 30 días'); render();
}
function restore(id){
  const back = x => { delete x.del; delete x.dg; };
  const ds = [...decks.values()].filter(x => x.dg === id && !x.gone), cs = [...cards.values()].filter(x => x.dg === id && !x.gone);
  ds.forEach(x => { back(x); if (x.id === id && x.parent && !live(decks.get(x.parent))) x.parent = null; });
  if (cs.length && !ds.length && !live(decks.get(cs[0].deck))){
    let r = [...decks.values()].find(x => live(x) && x.name === 'Recuperadas' && !x.parent);
    if (!r) r = { id:newId(), parent:null, name:'Recuperadas', color:'#f2dcbe', shape:'h', faces:2 };
    putDeck(r); cs[0].deck = r.id;
  }
  ds.forEach(putDeck); cs.forEach(c => { back(c); putCard(c); });
  toast('Recuperado'); render();
}
function purge(){
  const lim = Date.now() - KEEP_TRASH;
  for (const c of cards.values()) if (c.del && !c.gone && c.del < lim){ c.gone = 1; bodies.delete(c.id); tx(['body', 'thumbs'], 'readwrite', t => { t.objectStore('body').delete(c.id); t.objectStore('thumbs').delete(c.id); }).catch(() => {}); putCard(c); }
  for (const d of decks.values()) if (d.del && !d.gone && d.del < lim){ d.gone = 1; putDeck(d); }
}

/* ---------- small windows ---------- */
let S = null;
const head = t => `<header class="sheet-h"><h2>${t}</h2><button class="icon-btn" type="button" data-s="close" aria-label="Cerrar">${svg('close')}</button></header>`;
const foot = l => `<div class="dlg-foot"><button type="button" class="btn" data-s="close">Cancelar</button><button type="button" class="btn primary" data-s="ok">${l}</button></div>`;
const chips = (k, v, L) => `<div class="chips">${L.map(([x, l]) => `<button type="button" class="cb" data-set="${k}" data-val="${x}" aria-pressed="${String(v) === String(x)}">${l}</button>`).join('')}</div>`;
function openSheet(s){ S = s; paintSheet(); wrap.hidden = false; }
function closeSheet(){ wrap.hidden = true; S = null; }
function treeRows(ids, fn, l = 0){ return ids.map(d => fn(d, l) + treeRows(kids(d.id), fn, l + 1)).join(''); }
function paintSheet(){
  const s = S; let h = '';
  if (s.k === 'deck'){
    h = head(s.id ? (s.parent0 ? 'Editar tema' : 'Editar especialidad') : s.parent ? 'Nuevo tema' : 'Nueva especialidad') +
      `<div class="group"><div class="fields" style="margin-top:0"><label class="field">Nombre<input type="text" id="mzName" maxlength="80" value="${esc(s.name)}" placeholder="${s.parent ? 'Ej.: Patología intestinal' : 'Ej.: Cirugía general'}"></label></div>${s.parent && !s.id ? `<p class="hint">Dentro de ${esc(pathTxt(s.parent))}</p>` : ''}</div>
      <div class="group"><div class="lab">Rentabilidad</div><div class="chips">${[1, 2, 3, 0].map(r => `<button type="button" class="cb" data-set="r" data-val="${r}" aria-pressed="${s.r === r}">${r ? seal(r) + ['', 'Alta', 'Media', 'Baja'][r] : 'Sin asignar'}</button>`).join('')}</div></div>
      <div class="group"><div class="lab">Portada</div><div class="icg">${Object.keys(MI).map(k => `<button type="button" data-set="ic" data-val="${k}" aria-pressed="${k === (s.ic || guess(s.name) || (s.parent || s.parent0 ? iconOf(s.parent || s.parent0) : 'libro'))}" aria-label="${MI[k][0]}" title="${MI[k][0]}">${mi(k, 25)}</button>`).join('')}</div></div>
      <div class="group"><div class="lab">Tamaño de las tarjetas</div>${chips('shape', s.shape, Object.entries(SHAPES).map(([k, x]) => [k, x.name]))}</div>
      <div class="group"><div class="lab">Caras</div>${chips('faces', s.faces, [[2, 'Anverso y reverso'], [1, 'Una sola cara']])}</div>
      <div class="group"><div class="lab">Fondo</div>${chips('tpl', s.tpl, [['', 'Liso'], ['lines', 'Rayado'], ['grid', 'Cuadriculado'], ['dots', 'Punteado']])}<p class="hint">Así nacen las tarjetas nuevas de este mazo. Puedes cambiar cada una después.</p></div>` + foot(s.id ? 'Guardar' : 'Crear');
  } else if (s.k === 'name') h = head('Nombre y pista') + `<div class="group"><div class="fields" style="margin-top:0;flex-direction:column"><label class="field">Nombre<input type="text" id="mzName" maxlength="80" value="${esc(s.name)}"></label><label class="field">Pista o perla (opcional)<textarea data-f="h" rows="3" maxlength="400" placeholder="Ej.: una nemotecnia">${esc(s.h)}</textarea></label></div></div>` + foot('Guardar');
  else if (s.k === 'goal') h = head('Meta diaria') + `<div class="group">${num('goal', 'Tarjetas al día', s.goal, '')}</div>` + foot('Guardar');
  else if (s.k === 'share') h = head('Resumen de tu día') + `<img class="shr" src="${shr.u}" alt="Resumen de tu día de estudio"><div class="dlg-foot"><button type="button" class="btn${s.can ? '' : ' primary'}" data-s="dl">Descargar</button>${s.can ? '<button type="button" class="btn primary" data-s="share">Compartir</button>' : ''}</div>`;
  else if (s.k === 'time') h = head('¿Estudiar con tiempo?') + `<div class="group">${num('w', 'Estudio', s.w, 'min')}${num('b', 'Descanso', s.b, 'min')}<p class="hint">Verás el reloj arriba mientras repasas. Puedes pausarlo cuando quieras.</p></div><div class="dlg-foot"><button type="button" class="btn" data-s="notime">Sin tiempo</button><button type="button" class="btn primary" data-s="withtime">Con tiempo</button></div>`;
  else if (s.k === 'io') h = head('Importar / exportar') + `<div class="group"><div class="lab">Exportar</div><p class="hint">Descarga un archivo con todos tus mazos, tarjetas, imágenes y fechas de repaso.</p><button type="button" class="btn" data-s="export">Descargar copia</button></div><div class="group"><div class="lab">Importar</div><p class="hint">Abre una copia de DrawSky o una lista de tarjetas en JSON. Solo agrega: nunca cambia ni borra lo que ya tienes.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn primary" data-s="import">Elegir archivo</button><button type="button" class="btn" data-s="fmt">Copiar formato de lista</button></div></div>`;
  else if (s.k === 'quick') h = head('Tarjeta rápida') + `<div class="group"><p class="hint" style="margin-top:0">En ${esc(pathTxt(s.deck))}${s.n ? ' · ' + plural(s.n, 'guardada', 'guardadas') : ''}</p><div class="fields" style="flex-direction:column"><label class="field">Pregunta<textarea data-f="q" rows="2" maxlength="600">${esc(s.q)}</textarea></label><label class="field">Respuesta<textarea data-f="a" rows="4" maxlength="1500">${esc(s.a)}</textarea></label><label class="field">Pista o perla (opcional)<textarea data-f="h" rows="2" maxlength="400">${esc(s.h)}</textarea></label></div></div><div class="dlg-foot"><button type="button" class="btn" data-s="ok">Guardar y salir</button><button type="button" class="btn primary" data-s="more">Guardar y crear otra</button></div>`;
  else if (s.k === 'move'){
    const ban = s.deck ? new Set(tree(s.id)) : new Set(), room = s.deck ? MAX_LEVEL - height(s.id) : MAX_LEVEL;
    h = head('Mover a…') + `<div class="group"><div class="mz-tree">${s.deck ? `<button type="button" data-set="to" data-val="" aria-pressed="${s.to === ''}"><span>Mis mazos (primer nivel)</span></button>` : ''}${treeRows(kids(null), (d, l) => `<button type="button" style="--l:${l};--c:${d.color}" data-set="to" data-val="${d.id}" aria-pressed="${s.to === d.id}" ${ban.has(d.id) || l + 1 > room ? 'disabled' : ''}><i></i><span>${esc(d.name)}</span></button>`)}</div></div>` + foot('Mover');
  }
  const y = sheet.scrollTop, ty = sheet.querySelector('.mz-tree') && sheet.querySelector('.mz-tree').scrollTop;
  sheet.innerHTML = h; sheet.scrollTop = y; if (ty) sheet.querySelector('.mz-tree').scrollTop = ty;
}
numbers(sheet, (k, v) => { if (S) S[k] = v; });
sheet.addEventListener('input', e => { if (e.target.dataset.f) S[e.target.dataset.f] = e.target.value; if (e.target.id === 'mzName') S.name = e.target.value; });
sheet.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'mzName'){ e.preventDefault(); sheetOk(); } });
wrap.addEventListener('click', e => {
  if (e.target === wrap){ closeSheet(); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.set){ S[b.dataset.set] = b.dataset.set === 'faces' || b.dataset.set === 'r' ? +b.dataset.val : b.dataset.val; paintSheet(); return; }
  const a = b.dataset.s;
  if (a === 'close') closeSheet(); else if (a === 'ok') sheetOk();
  else if (a === 'more') quickSave(true);
  else if (a === 'notime' || a === 'withtime'){ const s = S; closeSheet(); if (a === 'withtime'){ T.cfg.w = s.w; T.cfg.b = s.b; T.ph = 'w'; T.run = false; T.left = s.w * 6e4; tGo(); } startReview(s.L, s.mode); }
  else if (a === 'dl'){ const l = document.createElement('a'); l.href = shr.u; l.download = shr.f.name; document.body.appendChild(l); l.click(); l.remove(); toast('Imagen descargada'); }
  else if (a === 'share') navigator.share({ files:[shr.f] }).catch(x => { if (x.name !== 'AbortError') toast('No pude compartirla. Usa Descargar.'); });
  else if (a === 'export') exportAll(); else if (a === 'import') jsonIn.click();
  else if (a === 'fmt'){ navigator.clipboard.writeText(FORMAT).then(() => toast('Formato copiado. Pégalo donde vayas a preparar tus tarjetas.'), () => toast('No pude copiarlo.')); }
});
/* ---------- a copy in a file: export everything; importing only adds ---------- */
const jsonIn = document.createElement('input'); jsonIn.type = 'file'; jsonIn.accept = '.json,application/json,text/plain'; jsonIn.hidden = true; document.body.appendChild(jsonIn);
const FORMAT = JSON.stringify([{ especialidad:'Cirugía general', tema:'Apendicitis', rentabilidad:'R1', pregunta:'¿Qué evalúa la escala de Alvarado?', respuesta:'La probabilidad de apendicitis aguda.', pista:'MANTRELS' }], null, 2);
async function exportAll(){
  toast('Preparando tu copia…');
  const cs = allCards(), ds = [...decks.values()].filter(live), out = { app:'drawsky-mazos', v:1, date:new Date().toISOString(), decks:ds, cards:cs.map(clean), prog:cs.map(c => prog.get(c.id)).filter(Boolean), bodies:{}, imgs:{} }; let miss = 0;
  for (const c of cs){ const b = await getBody(c.id).catch(() => null); if (!b){ miss++; continue; } out.bodies[c.id] = b.pages; for (const k of usedImgs(b)){ await A.stkLoad(k); const u = A.stkData.get(k); if (u) out.imgs[k] = u; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type:'application/json' })); a.download = `drawsky-mazos-${dayStr(Date.now())}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(miss ? `Copia descargada, pero faltan ${plural(miss, 'tarjeta', 'tarjetas')} que están solo en Drive. Conéctate y repite.` : `Copia descargada: ${plural(cs.length, 'tarjeta', 'tarjetas')}`);
}
/* files come from outside: keep only values with the expected shape */
const okId = x => typeof x === 'string' && /^[\w-]{1,40}$/.test(x), cut = (x, n) => String(x == null ? '' : x).slice(0, n);
function safePage(p){
  if (!p || !(p.w > 50 && p.w < 5000) || !(p.h > 50 && p.h < 5000) || !Array.isArray(p.strokes)) return null;
  const nums = q => Array.isArray(q) && q.length >= 2 && q.every(v => typeof v === 'number' && isFinite(v)), word = /^[\w#:.,()% -]{0,60}$/;
  const S1 = p.strokes.filter(s => s && ['pen', 'hl', 'text', 'table', 'stk', 'tape'].includes(s.t) && Array.isArray(s.pts) && s.pts.length && s.pts.every(nums) && Object.keys(s).every(k => typeof s[k] !== 'string' || k === 'text' || word.test(s[k])) && (s.t !== 'table' || (Array.isArray(s.cells) && s.cells.every(Array.isArray))) && (s.t !== 'stk' || typeof s.k === 'string') && (s.t !== 'tape' || s.pts.length === 2));
  return { src:{ kind:'blank' }, w:p.w, h:p.h, tpl:p.tpl && word.test(p.tpl.type) ? { type:p.tpl.type, mm:+p.tpl.mm || 7 } : null, strokes:S1 };
}
const rNum = r => { const n = +String(r == null ? '' : r).replace(/\D/g, ''); return n >= 1 && n <= 3 ? n : 0; };
function importFull(x){
  const ids = new Map(); let n = 0, skip = 0;
  const L = (x.decks || []).filter(d => d && okId(d.id) && d.name), by = new Map(L.map(d => [d.id, d]));
  const add = (d, deep) => { if (ids.has(d.id)) return ids.get(d.id); if (live(decks.get(d.id))){ ids.set(d.id, d.id); return d.id; }
    let par = by.has(d.parent) && deep < 6 ? add(by.get(d.parent), deep + 1) : live(decks.get(d.parent)) ? d.parent : null; if (par && level(par) >= MAX_LEVEL) par = null;
    const id = decks.has(d.id) ? newId() : d.id; ids.set(d.id, id);
    putDeck({ id, parent:par, name:cut(d.name, 80), r:rNum(d.r), color:'#f2dcbe', shape:SHAPES[d.shape] ? d.shape : 'h', faces:d.faces === 1 ? 1 : 2, tpl:['lines', 'grid', 'dots'].includes(d.tpl) ? d.tpl : '', fav:!!d.fav, ic:MI[d.ic] ? d.ic : '', ord:+d.ord || 0, made:Date.now() }); return id; };
  L.forEach(d => add(d, 0));
  const imgs = {}; for (const k in x.imgs || {}) if (/^u:[\w-]{1,40}$/.test(k) && /^data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+$/.test(x.imgs[k])) imgs[k] = x.imgs[k]; A.stkAdopt(imgs);
  const pr = new Map((x.prog || []).filter(p => p && p.id).map(p => [p.id, p]));
  for (const c of x.cards || []){
    if (!c || !okId(c.id) || !ids.has(c.deck)) continue; if (live(cards.get(c.id))){ skip++; continue; }
    const pages = ((x.bodies || {})[c.id] || []).map(safePage).filter(Boolean); if (!pages.length) continue;
    const id = cards.has(c.id) ? newId() : c.id, m = { id, deck:ids.get(c.deck), name:cut(c.name, 80) || 'Tarjeta', faces:c.faces === 2 && pages.length > 1 ? 2 : 1, shape:SHAPES[c.shape] ? c.shape : 'h', ord:+c.ord || 0, made:Date.now(), fav:!!c.fav }; if (c.hint) m.hint = cut(c.hint, 400);
    writeBody(m, { pages, own:[] }); n++;
    const p = pr.get(c.id); if (p && p.due > 0 && p.last > 0 && !p.void){ const q = { id, st:clamp(Math.round(+p.st), -1, 3) || 0, g:[1, 2, 3].includes(p.g) ? p.g : 3, iv:clamp(+p.iv || 1, 1, 3650), s:1, d:5, last:+p.last, due:+p.due, reps:+p.reps || 1, lapses:+p.lapses || 0 }; if (p.st == null) delete q.st; prog.set(id, q); put('prog', q); }
  }
  return [n, skip];
}
function importList(L){
  let n = 0, skip = 0;
  const find = (name, parent, r) => { const k = name.toLowerCase(); let d = kids(parent).find(x => x.name.toLowerCase() === k); if (!d){ d = { id:newId(), parent:parent || null, name, r, color:'#f2dcbe', shape:'h', faces:2, tpl:'grid', made:Date.now() }; putDeck(d); } return d.id; };
  for (const x of L){
    if (!x || typeof x !== 'object') continue; const q = cut(x.pregunta, 600).trim(), a = cut(x.respuesta, 1500).trim(); if (!q || !a){ skip++; continue; }
    const r = rNum(x.rentabilidad), sp = cut(x.especialidad, 80).trim() || 'Importadas', te = cut(x.tema, 80).trim(); let dk = find(sp, null, te ? 0 : r); if (te) dk = find(te, dk, r);
    if (cardsIn(dk).some(c => c.name === q.replace(/\s+/g, ' ').slice(0, 60))){ skip++; continue; }
    typedCard(dk, q, a, cut(x.pista || x.perla, 400).trim()); n++;
  }
  return [n, skip];
}
jsonIn.addEventListener('change', async () => {
  const f = jsonIn.files && jsonIn.files[0]; jsonIn.value = ''; if (!f) return;
  try {
    const x = JSON.parse((await f.text()).replace(/^\uFEFF/, '')), L = Array.isArray(x) ? x : x && Array.isArray(x.tarjetas) ? x.tarjetas : null;
    if (!L && !(x && x.app === 'drawsky-mazos')){ toast('Ese archivo no tiene tarjetas de DrawSky. Usa «Copiar formato de lista» para ver cómo debe ser.'); return; }
    const [n, skip] = L ? importList(L) : importFull(x); closeSheet(); view = 'decks'; cur = null; render();
    toast(`${plural(n, 'tarjeta agregada', 'tarjetas agregadas')}${skip ? ` · ${skip} ya estaban o venían incompletas` : ''}`);
  } catch(e){ console.warn(e); toast('No pude leer ese archivo: no es un JSON válido.'); }
});
function quickSave(more){
  const s = S, q = s.q.trim(), a = s.a.trim();
  if (!q && !a && !more){ closeSheet(); render(); return; }
  if (!q || !a){ toast(q ? 'Escribe la respuesta' : 'Escribe la pregunta'); sheet.querySelector(`[data-f="${q ? 'a' : 'q'}"]`).focus(); return; }
  typedCard(s.deck, q, a, s.h.trim());
  if (!more){ closeSheet(); render(); return; }
  openSheet({ k:'quick', deck:s.deck, q:'', a:'', h:'', n:s.n + 1 }); sheet.scrollTop = 0; sheet.querySelector('[data-f="q"]').focus(); render();
}
function sheetOk(){
  const s = S; if (s.k === 'goal'){ setGoal(s.goal); closeSheet(); render(); return; }
  if (s.k === 'deck'){
    const name = s.name.trim(); if (!name){ toast('Escribe un nombre'); sheet.querySelector('#mzName').focus(); return; }
    const d = s.id ? decks.get(s.id) : { id:newId(), parent:s.parent || null, made:Date.now() };
    Object.assign(d, { name, color:d.color || '#f2dcbe', r:s.r, shape:s.shape, faces:s.faces, tpl:s.tpl || '', ic:s.ic || '' }); putDeck(d); if (!s.id && view === 'box') view = 'decks';
  } else if (s.k === 'name'){ const n = s.name.trim(); if (!n) return; const c = cards.get(s.id); c.hint = s.h.trim() || undefined; renameCard(s.id, n); }
  else if (s.k === 'move'){
    if (s.to == null){ toast('Elige a dónde moverlo'); return; }
    if (s.deck){ const d = decks.get(s.id); d.parent = s.to || null; putDeck(d); } else { const c = cards.get(s.id), l = cardsIn(s.to); c.deck = s.to; c.ord = (l.length ? l[l.length - 1].ord || 0 : 0) + 1; putCard(c); }
    toast('Listo, ya está movido');
  } else if (s.k === 'quick'){ quickSave(false); return; }
  closeSheet(); render();
}
function deckSheet(id, parent){ const d = id && decks.get(id), p = parent && decks.get(parent); openSheet({ k:'deck', id, parent, parent0:d && d.parent, ic:d ? d.ic || '' : '', name:d ? d.name : '', r:d ? d.r || 0 : 0, shape:(d || p || {}).shape || 'h', faces:(d || p || {}).faces || 2, tpl:d || p ? (d || p).tpl || '' : 'grid' }); if (!d) setTimeout(() => { const i = $('#mzName'); if (i) i.focus(); }, 60); }
function renameCard(id, n){ const c = cards.get(id); c.name = n; putCard(c); const d = A.docs.find(x => x.cardId === id); if (d){ d.name = n; A.renderTabs(); if (A.doc() === d) A.updateDocMeta(); } }
let menuFor = null;
function openMenu(btn, items, id){
  menuFor = id; menu.innerHTML = items.map(([a, ic, l]) => `<button type="button" data-m="${a}">${ic ? svg(ic, 20) : ''}${l}</button>`).join('');
  menu.hidden = false; const r = btn.getBoundingClientRect();
  menu.style.left = clamp(r.right - menu.offsetWidth, 8, innerWidth - menu.offsetWidth - 8) + 'px'; menu.style.top = clamp(r.bottom + 4, 8, innerHeight - menu.offsetHeight - 8) + 'px';
}
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; }, true);
menu.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; menu.hidden = true;
  const id = menuFor, a = b.dataset.m;
  if (a.startsWith('seal')){ const d = decks.get(id); d.r = +a.slice(4); putDeck(d); render(); return; }
  if (a === 'edit') deckSheet(id);
  else if (a === 'sub') deckSheet(null, id);
  else if (a === 'mvd') openSheet({ k:'move', deck:true, id, to:null });
  else if (a === 'mvc') openSheet({ k:'move', id, to:null });
  else if (a === 'ren') openSheet({ k:'name', id, name:cards.get(id).name, h:cards.get(id).hint || '' });
  else if (a === 'favc') favCard(id);
  else if (a === 'dup') duplicate(id);
  else if (a === 'del') remove(id);
});
async function duplicate(id){
  const c = cards.get(id), b = await getBody(id).catch(() => null); if (!b){ noBody(); return; }
  if (b.own && b.own.length){ b.own = []; put('body', b); }
  const n = Object.assign({}, c, { id:newId(), name:c.name + ' (copia)', ord:(c.ord || 0) + .001, made:Date.now() });
  ['fid', 'up', 'need'].forEach(k => delete n[k]);
  writeBody(n, { pages:JSON.parse(JSON.stringify(b.pages)), own:[] }); render();
}
const noBody = () => toast(navigator.onLine ? 'Esta tarjeta está en tu Drive. Toca «subir a Drive» arriba para entrar a tu cuenta y vuelve a abrirla.' : 'Esta tarjeta está en tu Drive: necesitas internet para abrirla.');
function favCard(id){ const c = cards.get(id); c.fav = !c.fav; putCard(c); toast(c.fav ? 'Agregada a favoritos' : 'Quitada de favoritos'); if (R){ paintTop(); } else render(); }
const star = id => { const d = decks.get(id); d.fav = !d.fav; putDeck(d); toast(d.fav ? 'Agregado a Mis favoritos' : 'Quitado de Mis favoritos'); render(); };
root.addEventListener('click', e => {
  const q = s => e.target.closest(s); let b;
  if ((b = q('[data-seal]'))){ e.preventDefault(); sealMenu(b, b.dataset.seal); return; }
  if ((b = q('[data-br],[data-bk],[data-bside],[data-ball]'))){ boxClick(b); return; }
  if ((b = q('[data-star]'))){ star(b.dataset.star); return; }
  if ((b = q('[data-dmenu]'))){ const id = b.dataset.dmenu; openMenu(b, [['edit', 'edit', 'Editar']].concat(level(id) < MAX_LEVEL ? [['sub', 'plus', 'Crear tema adentro']] : [], [['mvd', 'folder', 'Mover'], ['del', 'trash', 'Eliminar']]), id); return; }
  if ((b = q('[data-cmenu]'))){ openMenu(b, [['favc', 'star', cards.get(b.dataset.cmenu).fav ? 'Quitar de favoritos' : 'Agregar a favoritos'], ['ren', 'edit', 'Nombre y pista'], ['dup', 'dup', 'Duplicar'], ['mvc', 'folder', 'Mover'], ['del', 'trash', 'Eliminar']], b.dataset.cmenu); return; }
  if ((b = q('[data-restore]'))){ restore(b.dataset.restore); return; }
  if (q('.mz-sync')){ syncTap(); return; }
  if (q('[data-share]')){ shareSheet(); return; }
  if ((b = q('[data-cal]'))){ calAt = Math.max(0, calAt + +b.dataset.cal); root.querySelector('#mzCal').outerHTML = calHtml(); return; }
  if (q('[data-pend]')){ P.mzPend = !P.mzPend; A.savePrefs(); render(); return; }
  if ((b = q('[data-v]'))){ view = b.dataset.v; cur = null; render(); return; }
  if ((b = q('[data-go]'))){ cur = b.dataset.go || null; render(); return; }
  if ((b = q('[data-a]'))){
    const a = b.dataset.a;
    if (a === 'newdeck') deckSheet(null, cur); else if (a === 'newcard') openCard(newCard(cur).id, true); else if (a === 'typed') openSheet({ k:'quick', deck:cur, q:'', a:'', h:'', n:0 });
    else if (a === 'go'){ const L = boxList(); if (L.length) launch(order(L, boxOrd()), boxMode()); }
    else if (a === 'goal') openSheet({ k:'goal', goal:goal() }); else if (a === 'io') openSheet({ k:'io' }); else if (a === 'timer'){ view = 'timer'; render(); }
    else if (a === 'up'){ const p = decks.get(cur).parent; cur = view === 'fav' && decks.get(cur).fav ? null : p || null; render(); }
    else if (a === 'retry') show(); else if (a === 'review') askReview();
    return;
  }
  if ((b = q('[data-card]'))){ openCard(b.dataset.card); return; }
  if ((b = q('[data-deck]'))){ cur = b.dataset.deck; if (view === 'stats') view = 'decks'; render(); }
});
root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[role="button"]')) e.target.click(); });

/* ---------- writing a card: the normal DrawSky page with a small bar on top ---------- */
async function openCard(id, fresh){
  const c = cards.get(id); if (!c) return;
  const was = A.docs.find(x => x.cardId === id); if (was){ A.switchTo(was); return; }
  let b = null; try { b = await getBody(id); } catch(e){ console.warn(e); }
  if (!b || !Array.isArray(b.pages) || !b.pages.length){ noBody(); return; } /* never open as empty something that could not be read */
  A.docs.filter(x => x.kind === 'card').forEach(x => A.closeCard(x.cardId, true));
  const pages = JSON.parse(JSON.stringify(b.pages));
  const d = A.newDoc({ name:c.name, key:'mz:' + id, kind:'card', cardId:id, own:(b.own || []).slice(), back:c.faces === 1 ? pages[1] || null : null });
  d.pages = pages.slice(0, c.faces).map(sp => A.makePage(d, sp));
  c.op = Date.now(); put('cards', c);
  A.addDoc(d);
  if (fresh && !/^(pen1|pen2|hl|text)$/.test(A.tool())) A.setTool('pen1');
}
function saveDoc(d){
  const c = cards.get(d.cardId); if (!c) return;
  const pages = d.pages.map(specOf); if (d.pages.length === 1 && d.back) pages.push(d.back);
  c.faces = d.pages.length;
  writeBody(c, { pages, own:d.own || [] }); markSync(60000);
}
function onDoc(d){ /* called when a file is shown */
  const is = !!d && d.kind === 'card'; bar.hidden = !is; document.querySelector('.app').classList.toggle('card-on', is);
  if (is) paintBar(d);
}
function paintBar(d){
  const c = cards.get(d.cardId), k = decks.get(c.deck), L = cardsIn(c.deck), i = L.indexOf(c), two = d.pages.length === 2;
  bar.innerHTML = `<button type="button" class="btn back" data-b="back" aria-label="Volver al mazo">${svg('left', 18)}<span>${esc(k ? k.name : 'Mazos')}</span></button>
    <div class="seg"><button type="button" data-b="prev" aria-label="Tarjeta anterior" ${i > 0 ? '' : 'disabled'}>${svg('left', 16)}</button><button type="button" disabled style="opacity:1;font-variant-numeric:tabular-nums">${i + 1} de ${L.length}</button><button type="button" data-b="next" aria-label="Tarjeta siguiente" ${i < L.length - 1 ? '' : 'disabled'}>${svg('right', 16)}</button></div>
    ${two ? '<div class="seg"><button type="button" data-b="f0">Anverso</button><button type="button" data-b="f1">Reverso</button></div>' : ''}
    <button type="button" class="btn" data-b="img">${svg('image', 18)}Imagen</button>
    <button type="button" class="btn" data-b="faces">${two ? 'Dejar una cara' : 'Agregar reverso'}</button>
    <button type="button" class="btn" data-b="shape">${c.shape === 'h' ? 'Hacer cuadrada' : 'Hacer horizontal'}</button>
    <span class="mz-sp"></span><span class="st" role="status"></span>
    <button type="button" class="btn primary" data-b="new">${svg('plus', 18)}Nueva tarjeta</button>`;
  paintBarState();
}
function paintBarState(){ const s = bar.querySelector('.st'); if (!s) return; s.textContent = saveSt === 'error' ? 'No se está guardando: no cierres' : saveSt === 'busy' ? 'Guardando…' : 'Guardada'; s.classList.toggle('bad', saveSt === 'error'); }
bar.addEventListener('click', e => {
  const b = e.target.closest('button'), d = A.doc(); if (!b || !d || d.kind !== 'card') return;
  A.commit();
  const c = cards.get(d.cardId), L = cardsIn(c.deck), i = L.indexOf(c), a = b.dataset.b;
  if (a === 'back'){ A.closeCard(d.cardId); show(c.deck); markSync(3000); }
  else if (a === 'prev' || a === 'next'){ const n = L[i + (a === 'next' ? 1 : -1)]; if (n) openCard(n.id); }
  else if (a === 'f0' || a === 'f1') A.scrollToPage(a === 'f0' ? 0 : 1);
  else if (a === 'new') openCard(newCard(c.deck).id, true);
  else if (a === 'img') imgIn.click();
  else if (a === 'faces'){
    if (d.pages.length === 2){ const p = d.pages.pop(); d.back = specOf(p); A.releasePage(p); d.undo = d.undo.filter(h => h.page !== p); d.redo = d.redo.filter(h => h.page !== p); if (d.back.strokes.length) toast('Tu reverso queda guardado: vuelve al tocar «Agregar reverso»'); }
    else { const f = d.pages[0]; d.pages.push(A.makePage(d, d.back || { src:{ kind:'blank' }, w:f.wPt, h:f.hPt, tpl:f.tpl ? Object.assign({}, f.tpl) : null, strokes:[] })); d.back = null; }
    saveDoc(d); A.remount(); paintBar(d); if (d.pages.length === 2) A.scrollToPage(1);
  } else if (a === 'shape'){
    c.shape = c.shape === 'h' ? 's' : 'h'; const z = SHAPES[c.shape];
    const fit = (w, h, S0) => { const k = Math.min(z.w / w, z.h / h), ox = (z.w - w * k) / 2, oy = (z.h - h * k) / 2; return S0.map(s => A.xfStroke(s, (x, y) => [x * k + ox, y * k + oy], k)); };
    d.pages.forEach(p => { p.strokes = fit(p.wPt, p.hPt, p.strokes); p.wPt = z.w; p.hPt = z.h; A.releasePage(p); });
    if (d.back) d.back = Object.assign({}, d.back, { strokes:fit(d.back.w, d.back.h, d.back.strokes), w:z.w, h:z.h });
    d.undo = []; d.redo = []; saveDoc(d); A.remount(); paintBar(d);
  }
});
imgIn.addEventListener('change', () => {
  const f = imgIn.files && imgIn.files[0]; imgIn.value = ''; const v = f && A.viewCenter();
  if (v) A.pasteImage(v.p, v.x, v.y, f);
});

/* ---------- review ---------- */
let R = null;
function askReview(){
  const L = cur ? cardsUnder(tree(cur)) : [...new Map([...decks.values()].filter(d => live(d) && d.fav).flatMap(d => cardsUnder(tree(d.id))).concat(allCards().filter(c => c.fav)).map(c => [c.id, c])).values()];
  const due = L.filter(isDue); if (!L.length) return;
  if (!due.length) toast('Nada pendiente para hoy. Esto es repaso libre: no cambia las fechas.');
  launch(order(due.length ? due : L, boxOrd()), due.length ? 'due' : 'free');
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* before studying: with or without the clock */
function launch(L, mode){ if (A.prefs.mzAsk === false || T.run) startReview(L, mode); else openSheet({ k:'time', L, mode, w:T.cfg.w, b:T.cfg.b }); }
function startReview(L, mode){ /* L: cards already in order */
  R = { mode, all:L.map(c => c.id), q:L.map(c => c.id), past:[], filter:null, els:new Map(), seen:false, total:L.length, again:0, twice:new Set(), mesa:false };
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  rev.hidden = false; rev.innerHTML = `<div class="mzr-top"><button type="button" class="icon-btn" data-r="close" aria-label="Terminar repaso">${svg('close')}</button><button type="button" class="btn" data-r="undo">${svg('undo', 18)}<span>Volver</span></button><div class="t"><strong></strong><small></small></div><button type="button" class="btn pmx" data-r="pomo" aria-label="Pausar o seguir el tiempo"></button><button type="button" class="btn" data-r="hint">Pista</button><button type="button" class="icon-btn" data-r="fav">${svg('star')}</button><button type="button" class="btn" data-r="mesa">${svg('pages', 18)}<span>Ver la mesa</span></button></div><div class="mzr-stage"></div><div class="mzr-foot"></div>`;
  const pc = on && !cur && view === 'box' && [...root.querySelectorAll('.tray .pc')].pop(), z = pc && pc.getBoundingClientRect();
  deal(); paintT(); if (z && z.width) flyFrom(z);
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const toRect = (o, z) => { const s = stage().getBoundingClientRect(); return `translate(${z.left + z.width / 2 - s.left - s.width / 2}px,${z.top + z.height * .42 - s.top - s.height / 2}px) scale(${z.width / o.w}) rotate(-1.2deg)`; };
/* the card comes out of the box and grows */
async function flyFrom(z){
  const o = curEl(); if (!o || calm()) return; o.el.classList.add('drag'); o.el.style.transform = toRect(o, z); o.el.getBoundingClientRect();
  await Promise.race([o.ok, new Promise(r => setTimeout(r, 450))]); if (!R || curEl() !== o) return;
  o.el.classList.remove('drag'); o.el.classList.add('fly'); o.el.style.transform = REST[0]; setTimeout(() => o.el.classList.remove('fly'), 520);
}
/* the clock inside the review; during a break the cards wait */
function paintRest(){
  if (!R) return; const b = rev.querySelector('[data-r="pomo"]'), show = T.run || !tFresh();
  if (b){ b.hidden = !show; if (!b.querySelector('[data-clock]') || b.dataset.on !== String(T.run)){ b.dataset.on = T.run; b.innerHTML = `<b data-clock>${mmss(tLeft())}</b>${T.run ? '' : ' · en pausa'}`; } }
  let r = rev.querySelector('.mzr-rest'); if (T.ph === 'w' || !(T.run || R.rest)){ R.rest = false; if (r) r.remove(); return; }
  if (!r){ r = document.createElement('div'); r.className = 'mzr-rest'; r.innerHTML = elephant(150) + '<strong data-tph></strong><div class="clock" data-clock></div><div class="tb" data-tb="b"></div>'; stage().after(r); r.style.top = stage().offsetTop + 'px'; paintT(); }
}
const stage = () => rev.querySelector('.mzr-stage'), footEl = () => rev.querySelector('.mzr-foot');
const queue = () => R.filter ? R.q.filter(id => cards.get(id).deck === R.filter) : R.q;
const REST = ['none', 'translate(7px,9px) rotate(1.6deg) scale(.985)', 'translate(-8px,14px) rotate(-1.9deg) scale(.97)'];
function boxFor(c){ const s = stage().getBoundingClientRect(), z = SHAPES[c.shape] || SHAPES.h, k = Math.min((s.width - 40) / z.w, (s.height - 112) / z.h, 2.1); return [Math.round(z.w * k), Math.round(z.h * k)]; }
function tapeLayer(side, pg){
  const T = pg.strokes.filter(s => s.t === 'tape'); if (!T.length) return;
  let v = side.querySelector('svg'); if (!v){ v = document.createElementNS(A.SVGNS, 'svg'); v.setAttribute('viewBox', `0 0 ${pg.w} ${pg.h}`); v.setAttribute('preserveAspectRatio', 'none'); side.appendChild(v); }
  v.replaceChildren(...T.map(A.tapeEl));
}
function makeEl(id){
  const c = cards.get(id), [w, h] = boxFor(c), el = document.createElement('div');
  el.className = 'mzr-c'; el.style.setProperty('--w', w + 'px'); el.style.setProperty('--h', h + 'px');
  el.innerHTML = `<div class="mzr-f"><div class="mzr-s"></div>${c.faces === 2 ? '<div class="mzr-s b"></div>' : ''}</div>`;
  const o = { id, el, w, h, two:c.faces === 2, pages:null, ok:null };
  o.ok = (async () => {
    let b = null; try { b = await getBody(id); } catch(e){ console.warn(e); }
    const sides = el.querySelectorAll('.mzr-s');
    if (!b){ sides[0].innerHTML = '<div class="mzr-end" style="color:#555">Esta tarjeta está en tu Drive.<br>Conéctate para verla.</div>'; return; }
    o.pages = JSON.parse(JSON.stringify(b.pages)).slice(0, c.faces); /* own copy: every tape starts covered */
    for (let i = 0; i < o.pages.length; i++){ const cv = await paintFace(o.pages[i], w, false); if (sides[i]){ sides[i].prepend(cv); tapeLayer(sides[i], o.pages[i]); } }
    if (R && queue()[0] === id && !R.mesa) paintFoot();
  })();
  return o;
}
function drop(o){ o.el.querySelectorAll('canvas').forEach(c => { c.width = 0; }); o.el.remove(); R && R.els.get(o.id) === o && R.els.delete(o.id); }
/* puts the first three cards of the pile on the table */
function deal(from){
  if (R.mesa) return;
  const st = stage(), q = queue(); let pile = st.querySelector('.mzr-pile');
  if (!pile){ st.innerHTML = '<div class="mzr-pile"></div>'; pile = st.firstChild; R.els.forEach(drop); }
  const top = q.slice(0, 3);
  [...R.els.values()].forEach(o => { if (!top.includes(o.id)) drop(o); });
  st.querySelectorAll('.mzr-end').forEach(x => x.parentNode === st && x.remove());
  for (let i = top.length - 1; i >= 0; i--){
    let o = R.els.get(top[i]);
    const fresh = !o; if (fresh){ o = makeEl(top[i]); R.els.set(top[i], o); }
    if (i === 0 && from && fresh){ o.el.style.transform = from; pile.appendChild(o.el); o.el.getBoundingClientRect(); }
    else if (fresh){ o.el.style.transform = REST[Math.min(2, i + 1)]; pile.appendChild(o.el); o.el.getBoundingClientRect(); }
    o.el.style.zIndex = 10 - i; o.el.style.transform = REST[i];
    if (i) o.el.classList.remove('flip');
  }
  R.seen = false; toggleHint(false); paintBox(); if (!q.length) finish();
  paintTop(); paintFoot();
}
function toggleHint(v){
  const st = stage(), was = st.querySelector('.mzr-hint'); if (was) was.remove(); if (v === false || was) return;
  const c = cards.get(queue()[0]); if (c && c.hint){ const h = document.createElement('div'); h.className = 'mzr-hint'; h.setAttribute('role', 'status'); h.textContent = c.hint; st.appendChild(h); }
}
/* the box behind the pile: the raised tab is the yield of the card in front */
function paintBox(){
  const st = stage(), q = queue(), c = q[0] && cards.get(q[0]); let b = st.querySelector('.mzr-box');
  if (!c){ if (b) b.remove(); return; }
  if (!b){ b = document.createElement('div'); b.className = 'mzr-box'; st.prepend(b); }
  const [w, h] = boxFor(c); b.style.setProperty('--w', w + 'px'); b.style.setProperty('--h', h + 'px');
  const n = k => q.filter(id => (rOf(cards.get(id).deck) || 9) === k).length; b.innerHTML = `<div class="tabs2">${rTabs(n, rOf(c.deck) || 9, 'div')}</div>`;
}
function paintTop(){
  const q = queue(), c = q[0] && cards.get(q[0]), fb = rev.querySelector('[data-r="fav"]'), hb = rev.querySelector('[data-r="hint"]');
  fb.hidden = !c || R.mesa; hb.hidden = !c || R.mesa || !c.hint; if (c){ fb.setAttribute('aria-pressed', !!c.fav); fb.setAttribute('aria-label', c.fav ? 'Quitar de favoritos' : 'Agregar a favoritos'); }
  rev.querySelector('.t strong').innerHTML = R.mesa ? (R.filter ? esc(decks.get(R.filter).name) : 'Tu mesa') : c ? seal(rOf(c.deck)) + `<span>${esc(pathTxt(c.deck))}</span>` : 'Repaso';
  rev.querySelector('.t small').textContent = !q.length ? '' : R.filter ? `${q.length === 1 ? 'Queda' : 'Quedan'} ${q.length} de este mazo` : `${R.total - R.q.length + 1} / ${R.total}`;
  rev.querySelector('[data-r="undo"]').disabled = !R.past.length;
  rev.querySelector('[data-r="mesa"]').hidden = R.mesa;
}
const curEl = () => R.els.get(queue()[0]);
const covered = o => !!(o && o.pages && o.pages[0].strokes.some(s => s.t === 'tape' && !A.tapeShown.has(s)));
function answered(){ const o = curEl(); return !!o && !!o.pages && (R.seen || (!o.two && !covered(o))); }
function paintFoot(){
  const f = footEl(); if (!f) return;
  if (R.mesa){ f.innerHTML = `<button type="button" class="btn" data-r="todo">${R.filter ? 'Ver todos los mazos' : 'Repasar todo junto'}</button>${R.filter ? '<button type="button" class="btn primary" data-r="go">Repasar este mazo</button>' : ''}`; return; }
  const o = curEl(); if (!o){ f.innerHTML = ''; return; }
  const turn = o.two ? 'Voltear' : covered(o) ? 'Destapar todo' : '';
  if (R.mode === 'free'){ f.innerHTML = `<button type="button" class="btn" data-r="undo" ${R.past.length ? '' : 'disabled'}>${svg('left', 18)}Anterior</button>${turn ? `<button type="button" class="btn" data-r="turn">${turn}</button>` : ''}<button type="button" class="btn primary" data-r="next">Siguiente${svg('right', 18)}</button>`; return; }
  if (!answered()){ f.innerHTML = `<button type="button" class="btn primary" data-r="turn" ${o.pages ? '' : 'disabled'}>${turn || 'Cargando…'}</button>`; return; }
  const op = options(prog.get(o.id));
  f.innerHTML = [[1, 'No la sé'], [2, 'Con duda'], [3, 'La sé']].map(([g, l]) => `<button type="button" class="gr g${g}" data-g="${g}">${l}<small>${ivTxt(daysTo(op[g]))}</small></button>`).join('');
}
function turn(){
  const o = curEl(); if (!o || !o.pages) return;
  if (o.two){ o.el.classList.toggle('flip'); R.seen = true; }
  else { o.pages[0].strokes.forEach(s => { if (s.t === 'tape') A.tapeShown.add(s); }); tapeLayer(o.el.querySelector('.mzr-s'), o.pages[0]); R.seen = true; }
  paintFoot();
}
/* the card leaves the way it was thrown */
const OUT = { 1:'translate(-130vw,6vh) rotate(-24deg)', 3:'translate(130vw,6vh) rotate(24deg)', 2:'translate(8vw,-130vh) rotate(9deg)', 0:'translate(-130vw,4vh) rotate(-18deg)' };
function pass(g){
  const o = curEl(); if (!o || !o.pages && R.mode !== 'free') return;
  const id = o.id, i = R.q.indexOf(id), old = prog.get(id) || null;
  R.els.delete(id); o.el.classList.remove('drag'); o.el.style.zIndex = 20; o.el.style.transition = 'transform .38s cubic-bezier(.4,.1,.7,.6)'; o.el.style.transform = OUT[g];
  setTimeout(() => drop(o), 400);
  R.q.splice(i, 1); let re = false;
  let day = null;
  if (g){
    const was = today().n; day = { n:!old || dayOf(old.last) < dayOf(Date.now()) ? 1 : 0, [{ 1:'no', 2:'du', 3:'ok' }[g]]:1 }; addDay(day); if (was < goal() && was + day.n >= goal()) toast('¡Cumpliste tu meta de hoy!');
    const p = options(old)[g]; p.id = id; prog.set(id, p); put('prog', p); markSync(20000);
    if (g === 1) R.again++;
    /* missed: again after 3 cards, as many times as needed; in doubt: once more, after 7 */
    if (g === 1 || (g === 2 && !R.twice.has(id))){ re = true; if (g === 2) R.twice.add(id); const q = queue(), at = q[g === 1 ? 3 : 7]; R.q.splice(at ? R.q.indexOf(at) : R.q.length, 0, id); }
  }
  R.past.push({ id, g, old, i, re, day }); deal();
}
function goBack(){
  const h = R.past.pop(); if (!h) return;
  if (h.re){ R.q.splice(R.q.indexOf(h.id), 1); if (h.g === 2) R.twice.delete(h.id); }
  if (h.day) addDay(h.day, -1);
  if (h.g){ if (h.g === 1) R.again--; const p = h.old ? Object.assign({}, h.old, { back:Date.now() }) : { id:h.id, void:1, last:0, due:0, s:1, d:5, reps:0, lapses:0, back:Date.now() }; if (h.old) prog.set(h.id, p); else prog.delete(h.id); put('prog', p); markSync(20000); }
  R.q.splice(h.i, 0, h.id);
  if (R.filter && cards.get(h.id).deck !== R.filter) R.filter = null;
  if (R.filter){ const q = queue(); if (q[0] !== h.id){ R.q.splice(R.q.indexOf(h.id), 1); R.q.splice(R.q.indexOf(q[0]), 0, h.id); } }
  const o = R.els.get(h.id); if (o) drop(o);
  R.mesa = false; deal(OUT[h.g]);
}
function finish(){
  const st = stage(), left = R.filter && R.q.length, n = new Set(R.past.map(p => p.id)).size;
  st.insertAdjacentHTML('beforeend', `<div class="mzr-end">${left ? '' : elephant(150)}<strong>${!left && R.mode !== 'free' && today().n >= goal() ? '¡Meta cumplida!' : left ? 'Terminaste este mazo' : R.mode !== 'free' ? 'Listo por hoy' : 'Terminaste el repaso'}</strong><p>${plural(n, 'tarjeta repasada', 'tarjetas repasadas')}${R.again ? `. Marcaste «No la sé» ${plural(R.again, 'vez', 'veces')}` : ''}.</p><div>${left ? `<button type="button" class="btn primary" data-r="todo">Seguir con lo demás (${R.q.length})</button>` : ''}<button type="button" class="btn" data-r="again">Repasar de nuevo, libre</button>${left ? '' : '<button type="button" class="btn" data-r="share">Crear resumen</button>'}<button type="button" class="btn${left ? '' : ' primary'}" data-r="close">Terminar</button></div></div>`);
}
/* and goes back into it when you leave */
function closeReview(){
  if (!R || R.closing) return; const r0 = R, o = !R.mesa && curEl(), end = () => { if (R !== r0) return; R.els.forEach(drop); R = null; rev.hidden = true; rev.innerHTML = ''; rev.classList.remove('out'); if (on) render(); markSync(1500, true); };
  if (!o || !on || cur || view !== 'box' || calm()){ end(); return; }
  R.closing = true; render(); const pc = [...root.querySelectorAll('.tray .pc')].pop(), z = pc && pc.getBoundingClientRect(); if (!z || !z.width){ end(); return; }
  rev.classList.add('out'); o.el.classList.remove('flip', 'drag'); o.el.classList.add('fly'); o.el.style.transform = toRect(o, z); setTimeout(end, 430);
}

/* ---------- the table: pinch in to see every deck of this review as a pile; spread the fingers over one to enter it ---------- */
const sid = id => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
function openMesa(){
  R.mesa = true; R.els.forEach(drop); R.els.clear();
  const ds = [...new Set(R.q.concat(R.past.map(p => p.id)).map(id => cards.get(id).deck))], one = R.filter || ds.length === 1 ? R.filter || ds[0] : null;
  const pic = (id, c, i) => { const s = sid(id); return `<span style="--c:${c};transform:rotate(${(s % 90) / 13}deg) translate(${s % 7}px,${(s >> 3) % 6}px);z-index:${9 - i}"><img alt="" data-th="${id}"></span>`; };
  let h = '';
  if (one) h = R.q.filter(id => cards.get(id).deck === one).slice(0, 150).map(id => `<button type="button" class="mzr-st" data-top="${id}"><div class="p">${pic(id, RC[rOf(one)], 0)}</div><b>${esc(cards.get(id).name)}</b></button>`).join('');
  else h = ds.map(k => { const d = decks.get(k), L = R.q.filter(id => cards.get(id).deck === k), sh = L.length ? L : R.past.map(p => p.id).filter(id => cards.get(id).deck === k); return `<button type="button" class="mzr-st${L.length ? '' : ' done'}" data-stack="${k}" ${L.length ? '' : 'disabled'}><div class="p">${[...new Set(sh)].slice(0, 4).map((id, i) => pic(id, RC[rOf(d.id)], i)).join('')}</div><b>${esc(d.name)}</b><small>${L.length ? plural(L.length, 'tarjeta', 'tarjetas') : 'Terminado'}</small></button>`; }).join('');
  stage().innerHTML = `<div class="mzr-mesa"><div class="g">${h || '<div style="color:var(--muted);padding-top:10vh">No quedan tarjetas en la mesa.</div>'}</div></div>`;
  watchThumbs(stage()); paintTop(); paintFoot();
}
function leaveMesa(filter, top){
  R.mesa = false; if (filter !== undefined) R.filter = filter;
  if (top){ R.q.splice(R.q.indexOf(top), 1); R.q.unshift(top); }
  stage().innerHTML = ''; deal('scale(.35)');
}
rev.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !R || R.closing || b.disabled) return;
  if (b.dataset.g){ pass(+b.dataset.g); return; }
  if (b.dataset.stack){ leaveMesa(b.dataset.stack); return; }
  if (b.dataset.top){ leaveMesa(undefined, b.dataset.top); return; }
  const a = b.dataset.r;
  if (a === 'close') closeReview(); else if (a === 'undo') goBack(); else if (a === 'mesa') openMesa(); else if (a === 'turn') turn(); else if (a === 'next') pass(0);
  else if (a === 'go') leaveMesa(); else if (a === 'again') startReview(R.all.map(i => cards.get(i)).filter(live), 'free');
  else if (a === 'share') shareSheet();
  else if (a === 'pomo'){ if (T.run) tPause(); else tGo(); }
  else if (a === 'fav') favCard(queue()[0]); else if (a === 'hint') toggleHint();
  else if (a === 'todo'){ if (R.mesa && R.filter){ R.filter = null; openMesa(); } else leaveMesa(null); }
});
/* fingers and pen on the pile */
const pts = new Map(); let G = null;
const tagTxt = { 1:'No la sé', 2:'Con duda', 3:'La sé' };
function dirOf(dx, dy, vx, vy, o){
  if (Math.abs(dy) > Math.abs(dx) * 1.2) return dy < -o.h * .24 || (vy < -.7 && dy < -40) ? 2 : 0;
  return Math.abs(dx) > o.w * .24 || (Math.abs(vx) > .55 && Math.abs(dx) > 34 && vx * dx > 0) ? dx > 0 ? 3 : 1 : 0;
}
rev.addEventListener('pointerdown', e => {
  if (!R || !e.target.closest('.mzr-stage') || (e.target.closest('.mzr-end') && e.target.closest('button'))) return;
  pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if (pts.size === 2){
    const [a, b] = [...pts.values()]; if (G && G.o){ G.o.el.classList.remove('drag'); G.o.el.style.transform = REST[0]; tag(); }
    G = { pinch:true, d0:Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), r:1, x:(a.x + b.x) / 2, y:(a.y + b.y) / 2, el:stage().querySelector('.mzr-pile,.mzr-mesa') };
    if (R.mesa) for (const id of pts.keys()) try { stage().setPointerCapture(id); } catch(_){}
    return;
  }
  if (pts.size > 2 || R.mesa) return;
  const o = curEl(); if (!o || !e.target.closest('.mzr-c')) return;
  try { stage().setPointerCapture(e.pointerId); } catch(_){}
  G = { o, id:e.pointerId, x:e.clientX, y:e.clientY, lx:e.clientX, ly:e.clientY, lt:performance.now(), vx:0, vy:0, moved:false, low:e.clientY > o.el.getBoundingClientRect().top + o.h / 2 ? -1 : 1 };
});
function tag(g){ let t = stage().querySelector('.mzr-tag'); if (!g || !tagTxt[g] || R.mode === 'free'){ if (t) t.style.opacity = 0; return; } if (!t){ t = document.createElement('div'); stage().appendChild(t); } t.className = 'mzr-tag g' + g; t.textContent = tagTxt[g]; t.style.opacity = 1; }
rev.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p || !G || !R) return; p.x = e.clientX; p.y = e.clientY;
  if (G.pinch){ if (pts.size < 2) return; const [a, b] = [...pts.values()]; G.r = clamp(Math.hypot(a.x - b.x, a.y - b.y) / G.d0, .3, 2); if (G.el){ G.el.style.transition = 'none'; G.el.style.transform = `scale(${R.mesa ? clamp(G.r, .9, 1.6) : clamp(G.r, .3, 1.15)})`; } return; }
  if (e.pointerId !== G.id) return;
  const dx = e.clientX - G.x, dy = e.clientY - G.y; if (!G.moved && Math.hypot(dx, dy) < 9) return;
  G.moved = true; const n = performance.now(), dt = Math.max(1, n - G.lt); G.vx = .7 * (e.clientX - G.lx) / dt + .3 * G.vx; G.vy = .7 * (e.clientY - G.ly) / dt + .3 * G.vy; G.lx = e.clientX; G.ly = e.clientY; G.lt = n;
  G.o.el.classList.add('drag'); G.o.el.style.transform = `translate(${dx}px,${dy}px) rotate(${clamp(dx * .035 * G.low, -16, 16)}deg)`;
  tag(R.mode !== 'free' && answered() ? dirOf(dx, dy, 0, 0, G.o) : 0);
});
function up(e){
  if (!pts.delete(e.pointerId) || !G || !R) return;
  const g = G;
  if (g.pinch){
    G = null; pts.clear(); if (g.el){ g.el.style.transition = 'transform .25s'; g.el.style.transform = ''; }
    if (!R.mesa && g.r < .78) openMesa();
    else if (R.mesa && g.r > 1.22){
      const c = [...stage().querySelectorAll('.mzr-st:not([disabled])')].map(b => { const r = b.getBoundingClientRect(); return [Math.hypot(r.left + r.width / 2 - g.x, r.top + r.height / 2 - g.y), b]; }).sort((a, b) => a[0] - b[0])[0]; if (c) c[1].click();
    } else if (R.mesa && g.r < .8 && R.filter){ R.filter = null; openMesa(); }
    return;
  }
  if (e.pointerId !== g.id) return; G = null; tag();
  const dx = e.clientX - g.x, dy = e.clientY - g.y, o = g.o;
  if (e.type === 'pointercancel'){ o.el.classList.remove('drag'); o.el.style.transform = REST[0]; return; }
  if (!g.moved){ tap(o, e.clientX, e.clientY); return; }
  if (performance.now() - g.lt > 90) g.vx = g.vy = 0;
  const d = dirOf(dx, dy, g.vx, g.vy, o); o.el.classList.remove('drag'); o.el.getBoundingClientRect();
  if (R.mode === 'free'){ if (d === 1 || d === 2){ pass(0); return; } o.el.style.transform = REST[0]; if (d === 3 && R.past.length) goBack(); return; }
  if (d && answered()){ pass(d); return; }
  o.el.style.transform = REST[0]; if (d) turn(); /* not answered yet: first see the other side */
}
rev.addEventListener('pointerup', up); rev.addEventListener('pointercancel', up);
function tap(o, x, y){
  if (!o.pages) return;
  const back = o.el.classList.contains('flip'), pg = o.pages[back ? 1 : 0], r = o.el.getBoundingClientRect(), px = (x - r.left) / r.width * pg.w, py = (y - r.top) / r.height * pg.h;
  const T = pg.strokes.filter(s => s.t === 'tape' && A.tapeHit(s, px, py, 3)).pop();
  if (T){ if (A.tapeShown.has(T)) A.tapeShown.delete(T); else A.tapeShown.add(T); tapeLayer(o.el.querySelectorAll('.mzr-s')[back ? 1 : 0], pg); if (!o.two && !covered(o)) R.seen = true; paintFoot(); return; }
  if (o.two) turn();
}
document.addEventListener('keydown', e => {
  if (!R || R.closing || rev.hidden || rev.querySelector('.mzr-rest')) return; const k = e.key; e.stopPropagation();
  if (k === 'Escape') closeReview(); else if (R.mesa) return;
  else if (k === ' ' || k === 'Enter'){ if (rev.contains(e.target) && e.target.closest('button')) return; e.preventDefault(); turn(); }
  else if (R.mode === 'free'){ if (k === 'ArrowRight') pass(0); if (k === 'ArrowLeft') goBack(); }
  else if (answered() && '123'.includes(k)) pass(+k);
}, true);
let rsT = 0; window.addEventListener('resize', () => { if (R && !R.mesa){ clearTimeout(rsT); rsT = setTimeout(() => { if (R && !R.mesa){ const seen = R.seen; R.els.forEach(drop); R.els.clear(); deal(); if (seen) curEl().ok.then(() => R && turn()); } }, 250); } });

/* ---------- copy in Drive: one small file per card + one index, in DrawSky/Mazos ----------
   records are joined one by one and the newest wins, so two devices never erase each other's work */
let syncT = 0, syncAt = 0, syncing = null, again = false;
const LOCAL = ['up', 'need', 'op', 'sz']; /* kept only on this device */
const clean = c => { const o = Object.assign({}, c); LOCAL.forEach(k => delete o[k]); return o; };
const acct = () => kv.email || (A.account(A.prefs.mainAccount) ? A.prefs.mainAccount : (A.prefs.accounts[0] || {}).email);
function setDrive(s){ driveSt = s; paintSync(); }
const dirty = () => !!kv.dirty;
async function settled(){ while (pumping || pend.size){ if (saveSt === 'error') throw new Error('sin guardar en la tableta'); await new Promise(r => setTimeout(r, 40)); } }
const canon = L => L.slice().sort((a, b) => a.id < b.id ? -1 : 1).map(o => JSON.stringify(o, Object.keys(o).sort()));
const pack = x => `{"v":1,"decks":[${canon(x.decks || [])}],"cards":[${canon(x.cards || [])}],"prog":[${canon(x.prog || [])}],"days":[${canon(x.days || [])}]}`;
function markSync(ms, look){ /* look: only check, nothing changed here */
  if (!loaded) return;
  if (!look && !kv.dirty){ kv.dirty = 1; put('kv', kv); }
  const e = acct(); if (!syncing) setDrive(!e ? 'none' : !navigator.onLine ? 'offline' : !A.tokenOk(e) ? 'auth' : dirty() ? 'pend' : 'saved');
  const at = Date.now() + ms; if (syncT && syncAt <= at) return; clearTimeout(syncT); syncAt = at; syncT = setTimeout(() => { syncT = 0; sync(); }, ms);
}
function syncTap(){
  if (saveSt === 'error'){ pump(); return; }
  const e = acct(); if (!navigator.onLine){ toast('Sin internet: tus mazos están guardados en la tableta y suben solos después.'); return; }
  if (!e) A.requestToken(null, m => { if (m) sync(); }); else A.withToken(e, () => sync());
}
const jf = async (e, u, o) => (await A.gfetch(e, u, o)).json();
async function folder(e){
  if (kv.folder) return kv.folder;
  const base = await A.driveFolder(e), q = encodeURIComponent(`name='Mazos' and '${base}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const r = await jf(e, `${A.DRIVE}/files?q=${q}&fields=files(id)&pageSize=1`);
  kv.folder = r.files && r.files[0] ? r.files[0].id : (await jf(e, `${A.DRIVE}/files?fields=id`, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ name:'Mazos', parents:[base], mimeType:'application/vnd.google-apps.folder' }) })).id;
  return kv.folder;
}
async function mergeCard(r){
  const l = cards.get(r.id);
  if (!l){ const c = Object.assign({}, r, { need:r.ct || 0 }); cards.set(c.id, c); put('cards', c); return; }
  const rc = r.ct || 0, lc = l.ct || 0; let n = Object.assign({}, (r.t || 0) > (l.t || 0) ? r : clean(l)); LOCAL.forEach(k => { if (l[k] !== undefined) n[k] = l[k]; });
  n.fid = l.fid || r.fid; n.ct = lc;
  if (rc > lc){
    if (lc !== (l.up || 0) && !l.del){ /* written on both devices: keep this version too, as another card */
      const b = await getBody(l.id); if (b){ const k = Object.assign(clean(l), { id:newId(), name:l.name + ' (otra versión)', ord:(l.ord || 0) + .001 }); delete k.fid; b.own = []; writeBody(k, { pages:JSON.parse(JSON.stringify(b.pages)), own:[] }); }
    }
    n.ct = rc; n.need = rc; n.up = rc; n.fid = r.fid || n.fid; bodies.delete(r.id); thumbs.delete(r.id);
    const seen = A.doc() && A.doc().cardId === r.id; A.closeCard(r.id, true, true); if (seen) setTimeout(() => openCard(r.id), 300);
  }
  cards.set(n.id, n); put('cards', n);
}
const stamp = p => Math.max(p.last || 0, p.back || 0);
async function mergeIndex(x){
  for (const d of x.days || []){ const l = days.get(d.id); if (/^(day|set):/.test(d.id) && (!l || (d.t || 0) > (l.t || 0))){ days.set(d.id, d); put('kv', d); } }
  for (const d of x.decks || []){ const l = decks.get(d.id); if (!l || (d.t || 0) > (l.t || 0)){ decks.set(d.id, d); put('decks', d); } }
  for (const c of x.cards || []){ const l = cards.get(c.id); if (!l || (c.t || 0) > (l.t || 0) || (c.ct || 0) > (l.ct || 0) || (c.fid && !l.fid)) await mergeCard(c); }
  for (const p of x.prog || []){ const l = await getOne('prog', p.id); if (!l || stamp(p) > stamp(l)){ if (p.void) prog.delete(p.id); else prog.set(p.id, p); put('prog', p); } }
}
async function sync(){
  if (syncing){ again = true; return syncing; }
  const e = acct();
  if (!loaded || !e){ setDrive('none'); return; } if (!navigator.onLine){ setDrive('offline'); return; } if (!A.tokenOk(e)){ setDrive('auth'); return; }
  syncing = (async () => {
    setDrive('saving'); kv.email = e; delete kv.dirty; let done = false;
    try {
      await settled(); purge();
      for (let tries = 0; tries < 4 && !done; tries++){
        const q = encodeURIComponent("appProperties has { key='dsmz' and value='index' } and trashed=false");
        const files = (await jf(e, `${A.DRIVE}/files?q=${q}&fields=files(id,headRevisionId)&orderBy=createdTime&pageSize=5`)).files || [];
        const main = files[0], same = files.length === 1 && main.id === kv.fileId && main.headRevisionId === kv.rev;
        let far = same ? kv.str : null;
        if (!same) for (const f of files){ const x = await jf(e, `${A.DRIVE}/files/${f.id}?alt=media`); if (files.length === 1) far = pack(x); await mergeIndex(x); }
        const dir = await folder(e);
        for (const c of [...cards.values()]){
          if (c.gone){ if (c.fid && !c.off){ await A.gfetch(e, `${A.DRIVE}/files/${c.fid}`, { method:'PATCH', headers:{ 'Content-Type':'application/json' }, body:'{"trashed":true}' }).catch(x => { if (x.auth) throw x; }); c.off = 1; putCard(c); } continue; }
          if (!c.ct || c.ct === c.up || c.need) continue;
          await upCard(e, c.id, dir);
        }
        await settled();
        const str = pack({ decks:[...decks.values()], cards:[...cards.values()].map(clean), prog:await getAll('prog'), days:[...days.values()] });
        if (main && str === far){ kv.fileId = main.id; kv.rev = main.headRevisionId; kv.str = str; done = true; break; }
        if (main && !same){ /* someone else could have written meanwhile */ const m = await jf(e, `${A.DRIVE}/files/${main.id}?fields=headRevisionId`); if (m.headRevisionId !== main.headRevisionId) continue; }
        const res = await A.driveUpload(e, main ? main.id : null, new TextEncoder().encode(str), main ? {} : { name:'mazos-indice.json', parents:[dir], mimeType:'application/json', appProperties:{ dsmz:'index' }, description:'DrawSky usa este archivo para tus mazos. No lo borres.' }, 'application/json');
        kv.fileId = res.id; kv.rev = res.headRevisionId; kv.str = str; done = true;
      }
      if (!done) throw new Error('muchos cambios a la vez');
      put('kv', kv); setDrive(kv.dirty ? 'pend' : 'saved'); prune(LOCAL_MAX);
    } catch(x){
      console.warn('mazos: Drive', x); kv.dirty = 1; if (x && x.status === 404) delete kv.folder; put('kv', kv);
      setDrive(x && x.auth ? 'auth' : navigator.onLine ? 'error' : 'offline'); if (!(x && x.auth) && navigator.onLine) setTimeout(() => markSync(60000), 0);
    }
  })();
  await syncing; syncing = null; if (on && !menuOpen() && !(document.activeElement && document.activeElement.dataset.num)) render();
  if (again){ again = false; markSync(15000); }
}
const menuOpen = () => !menu.hidden || !wrap.hidden || !!R;
async function upCard(e, id, dir){
  const c0 = cards.get(id), b = pend.has('body|' + id) ? pend.get('body|' + id).rec : bodies.get(id) || await getOne('body', id); if (!b) return;
  const ct = b.ct, imgs = {}; let miss = false;
  for (const k of usedImgs(b)){ await A.stkLoad(k); const u = A.stkData.get(k); if (u) imgs[k] = u; else miss = true; }
  const bytes = new TextEncoder().encode(JSON.stringify({ v:1, id, ct, pages:b.pages, imgs }));
  const make = () => A.driveUpload(e, null, bytes, { name:`tarjeta-${id}.json`, parents:[dir], mimeType:'application/json', appProperties:{ dsmz:'card' } }, 'application/json');
  let r; if (c0.fid){ try { r = await A.driveUpload(e, c0.fid, bytes, { trashed:false }, 'application/json'); } catch(x){ if (x.status !== 404) throw x; r = await make(); } } else r = await make();
  const c = cards.get(id); c.fid = r.id; c.up = ct; c.sz = miss ? 0 : bytes.length; put('cards', c); /* sz 0: a picture was missing, never free this one */
}
async function fetchBody(c){
  const e = acct(); if (!c.fid || !e || !A.tokenOk(e) || !navigator.onLine) return null;
  const x = await jf(e, `${A.DRIVE}/files/${c.fid}?alt=media`); if (!x || x.id !== c.id || !Array.isArray(x.pages)) return null;
  const own = []; for (const k in x.imgs || {}) if (!await A.stkHas(k)) own.push(k);
  A.stkAdopt(x.imgs || {}); const b = { id:c.id, ct:x.ct, pages:x.pages, own };
  c = cards.get(c.id); c.sz = JSON.stringify(x).length; delete c.need; c.up = x.ct; if ((c.ct || 0) < x.ct) c.ct = x.ct; put('body', b); put('cards', c); return b;
}
/* frees the tablet: only cards already in Drive, the ones you have not opened for longest */
async function prune(max){
  const have = new Set(await tx(['body'], 'readonly', t => t.objectStore('body').getAllKeys())), open = new Set(A.docs.map(d => d.cardId));
  const L = [...cards.values()].filter(c => have.has(c.id) && c.sz && c.up === c.ct && c.fid && !open.has(c.id) && !(R && R.q.includes(c.id))).sort((a, b) => (a.op || 0) - (b.op || 0));
  let sum = L.reduce((n, c) => n + c.sz, 0), n = 0;
  for (const c of L){
    if (sum <= max) break;
    const b = await getOne('body', c.id); if (!b || b.ct !== c.up || pend.has('body|' + c.id)) continue;
    await tx(['body', 'thumbs'], 'readwrite', t => { t.objectStore('body').delete(c.id); if (!max) t.objectStore('thumbs').delete(c.id); }); bodies.delete(c.id);
    for (const k of b.own || []) await A.stkDrop(k);
    sum -= c.sz; n++;
  }
  return n;
}
window.addEventListener('online', () => markSync(1500, true)); window.addEventListener('offline', () => setDrive('offline'));
document.addEventListener('visibilitychange', () => { if (!loaded) return; if (document.visibilityState === 'hidden'){ if (dirty()) sync(); } else markSync(1500, true); });
setTimeout(() => load().then(() => markSync(1500, true)).catch(e => console.warn(e)), 3500);

tTick();
return { show, hide, onDoc, restyle(){ thumbs.clear(); if (on) render(); }, saveDoc, isOn:() => on, openCard, rename:renameCard,
  deckPath:d => { const c = cards.get(d.cardId); return c ? pathTxt(c.deck) : ''; },
  needsToken:() => loaded && dirty() ? acct() : null, sync:() => markSync(300), free:() => load().then(() => prune(0)),
  _t:{ nextProg, options, decks, cards, prog, pend, sync, getBody, prune, kv:() => kv, R:() => R, days, T, streak } };
};
