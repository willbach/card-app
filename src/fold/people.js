;(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FoldPeople = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';
  const key = name => name.trim().replace(/\s+/g, ' ').toLowerCase();
  const surname = name => name.trim().split(/\s+/).pop();
  const alphabet = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

  // Independent of card metadata. A person can occur in either role on many
  // cards and moving or pinning them must never rewrite any of those cards.
  function directory(demo) {
  const entries = new Map(), dirty = new Set();
  const state = {
    first(name) { return state.get(name).first || name.trim().split(/\s+/)[0]; },
    display(name) { return state.get(name).first ? state.first(name) + name.trim().replace(/^\S+/, '') : name; },
    snapshot() {
      return {groups:[...state.groups], rows:Array.from(entries, ([id, entry]) => [id, {...entry, groups: [...entry.groups]}])};
    },
    restore({groups, rows}) {
      for (const group of groups) state.createGroup(group);
      for (const [id, entry] of rows) {
        if (entries.has(id) && dirty.has(id)) continue;
        entries.set(id, {...entry, groups: new Set(entry.groups)});
        for (const group of entry.groups) if (!state.groups.includes(group)) state.groups.push(group);
      }
    },
    changed(...names) { names.forEach(name => dirty.add(key(name))); },
    sorts: ['First name', 'Last name', 'Manual'],
    groups: ['Family', 'Friends'],
    filter: '',
    sort: 0,
    get(name) {
      const id = key(name);
      if (!entries.has(id)) {
        const groups = new Set();
        // Starting preferences for the six sample correspondents.
        if (demo && ['mum','dad'].includes(id)) groups.add('Family');
        if (demo && ['anna','ella','james','sophie'].includes(id)) groups.add('Friends');
        entries.set(id, { order: entries.size, pinned: false, first: '', last: '', groups });
      }
      return entries.get(id);
    },
    createGroup(raw) {
      const value = raw.trim().replace(/\s+/g, ' ');
      if (!value) return;
      const group = state.groups.find(g => key(g) === key(value)) || value;
      if (!state.groups.includes(group)) state.groups.push(group);
      return group;
    },
    addGroup(name, raw) {
      const group=state.createGroup(raw);
      if(group) state.get(name).groups.add(group);
    },
    toggle(name, group) {
      const groups = state.get(name).groups;
      if (groups.has(group)) groups.delete(group);
      else groups.add(group);
    },
    list(names, filter = state.filter) {
      const rows = new Map();
      for (const name of names) {
        const id = key(name);
        if (!id || id === 'unknown' || rows.has(id)) continue;
        const entry = state.get(name);
        if (!filter || entry.groups.has(filter)) rows.set(id, name);
      }
      return Array.from(rows.values()).sort((a, b) => {
        const x = state.get(a), y = state.get(b);
        if (x.pinned !== y.pinned) return x.pinned ? -1 : 1;
        if (state.sort === 2) return x.order - y.order;
        const byLast = state.sort === 1 && alphabet.compare(x.last.trim() || surname(state.display(a)), y.last.trim() || surname(state.display(b)));
        return byLast || alphabet.compare(state.display(a), state.display(b)) || x.order - y.order;
      });
    },
    canMove(a, b) {
      return state.sort === 2 && !!a && !!b && state.get(a).pinned === state.get(b).pinned;
    },
    move(a, b) {
      if (!state.canMove(a, b)) return;
      const x = state.get(a), y = state.get(b);
      [x.order, y.order] = [y.order, x.order];
    },
    key,
    surname,
  };
  return state;
  }
  const user = directory(false);
  user.create = directory;
  user.demo = directory(true);
  return user;
});
