export type PersonEntry = { order: number; pinned: boolean; last: string; groups: Set<string> };
type Directory = {
  sorts: string[];
  groups: string[];
  filter: string;
  sort: number;
  get(name: string): PersonEntry;
  addGroup(name: string, raw: string): void;
  toggle(name: string, group: string): void;
  list(names: string[]): string[];
  canMove(a: string, b?: string): boolean;
  move(a: string, b?: string): void;
  key(name: string): string;
  surname(name: string): string;
};
declare const people: Directory & { demo: Directory };
export = people;
