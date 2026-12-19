export type CoverMotif = { id: string; name: string; path: string };
export type CoverColor = { id: string; name: string; hex: string };
export const motifs: CoverMotif[];
export const colors: CoverColor[];
export const gold: string;
export type CoverTheme = {name:string; category:'Life events'|'Holidays'; motif:string; color:string};
export const themes: CoverTheme[];
export const spots: Record<'cards'|'people', [string,string,string,string?,number?][]>;
