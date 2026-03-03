export const OCCASIONS = [
  'Birthday',
  'Holiday',
  'Christmas',
  'Thank You',
  'Wedding',
  'Anniversary',
  'Baby Shower',
  'Graduation',
  'Valentine\'s Day',
  'Mother\'s Day',
  'Father\'s Day',
  'Easter',
  'Hanukkah',
  'Get Well',
  'Sympathy',
  'Congratulations',
  'Other',
] as const;

export type Occasion = (typeof OCCASIONS)[number];
