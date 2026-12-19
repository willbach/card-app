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
  const entries = new Map();
  const state = {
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
        entries.set(id, { order: entries.size, pinned: false, last: '', groups });
      }
      return entries.get(id);
    },
    addGroup(name, raw) {
      const value = raw.trim().replace(/\s+/g, ' ');
      if (!value) return;
      const group = state.groups.find(g => key(g) === key(value)) || value;
      if (!state.groups.includes(group)) state.groups.push(group);
      state.get(name).groups.add(group);
    },
    toggle(name, group) {
      const groups = state.get(name).groups;
      if (groups.has(group)) groups.delete(group);
      else groups.add(group);
    },
    list(names, allGroups = false) {
      const rows = new Map();
      for (const name of names) {
        const id = key(name);
        if (!id || rows.has(id)) continue;
        const entry = state.get(name);
        if (allGroups || !state.filter || entry.groups.has(state.filter)) rows.set(id, name);
      }
      return Array.from(rows.values()).sort((a, b) => {
        const x = state.get(a), y = state.get(b);
        if (x.pinned !== y.pinned) return x.pinned ? -1 : 1;
        if (state.sort === 2) return x.order - y.order;
        const byLast = state.sort === 1 && alphabet.compare(x.last.trim() || surname(a), y.last.trim() || surname(b));
        return byLast || alphabet.compare(a, b) || x.order - y.order;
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
  user.demo = directory(true);
  return user;
});
