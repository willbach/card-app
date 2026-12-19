import type { ImageSourcePropType } from 'react-native';

export type IndividualNote = {name:string;sent:boolean;draft?:string};
export type Card = {
  id: string;
  sampleGroup?: string;
  sender: string;
  additionalSenders?: string[];
  title: string;
  date: string;
  format: 'folded' | 'top' | 'postcard' | 'photo' | 'invitation';
  faceLabels?: string[];
  images: ImageSourcePropType[];
  sent: boolean;
  favorite: boolean;
  album: string;
  albums?: string[];
  occasion?: string;
  event?: string;
  recipient?: string;
  // Stable family identity, with recipient kept as the last known display name.
  recipientChildId?: string;
  relationship?: string;
  tags?: string[];
  memory?: string;
  thank: boolean;
  thanked: boolean;
  thankMode?: 'shared'|'individual';
  sharedThanked?: boolean;
  individualNotes?: IndividualNote[];
  gift: string;
  reminder?: string;
  draft?: string;
};

export const colors = {
  ink: '#3B261E',
  pink: '#B66E70',
  sage: '#607051',
  paper: '#FFF9F3',
};

export const fonts = { serif: 'FoldSerif', italic: 'FoldItalic', sans: 'FoldSans' };
export const fontFiles = {
  FoldSerif: require('../../assets/fold/CormorantGaramond_600SemiBold.ttf'),
  FoldItalic: require('../../assets/fold/CormorantGaramond_500Medium_Italic.ttf'),
  FoldSans: require('../../assets/fold/DMSans_500Medium.ttf'),
};

export const images = {
  mark: require('../../assets/fold/mark.jpg'),
  icon: require('../../assets/fold/icon.jpg'),
  front: require('../../assets/fold/front.jpg'),
  left: require('../../assets/fold/left.jpg'),
  right: require('../../assets/fold/right.jpg'),
  back: require('../../assets/fold/back.jpg'),
  wood: require('../../assets/fold/wood.jpg'),
  linen: require('../../assets/fold/linen.jpg'),
  mum: require('../../assets/fold/mum.jpg'),
  album1: require('../../assets/fold/album1.jpg'),
  album2: require('../../assets/fold/album2.jpg'),
  album3: require('../../assets/fold/album3.jpg'),
  album4: require('../../assets/fold/album4.jpg'),
};

const examples: [string, string, string, ImageSourcePropType[], string?][] = [
  ['Mum', 'Christmas 2025', '2025-12-25', [images.front, images.left, images.right, images.back], 'Wool scarf'],
  ['James', 'A little sunshine', '2025-08-14', [require('../../assets/fold/james.jpg'), require('../../assets/fold/note-james.jpg')], 'Lemon tree'],
  ['Sophie', 'Happy Birthday', '2025-03-03', [require('../../assets/fold/sophie.jpg'), require('../../assets/fold/note-sophie.jpg')], 'Photo frame'],
  ['Ella', 'Our wedding', '2025-06-21', [require('../../assets/fold/ella.jpg'), require('../../assets/fold/note-ella.jpg')]],
  ['Dad', 'By the sea', '2025-09-07', [require('../../assets/fold/dad.jpg'), require('../../assets/fold/note-dad.jpg')]],
  ['Anna', 'Welcome baby', '2025-04-18', [require('../../assets/fold/anna.jpg'), require('../../assets/fold/note-anna.jpg')]],
];

export function sampleCards(): Card[] {
  const groups = ['Christmas','Family','Birthdays','Our wedding','Family','Family'];
  return examples.map(([sender, title, date, images, gift], i) => ({
    id: String(i + 1), sender: i >= 4 ? 'Justine' : sender, recipient: i >= 4 ? sender : 'Justine',
    title, date, sampleGroup: groups[i], album: groups[i], images, gift: gift ?? '',
    occasion: ['Christmas', 'Holiday', 'Birthday', 'Wedding', 'Holiday', 'New baby'][i],
    relationship: [0,4].includes(i) ? 'Family' : 'Friend',
    sent: i >= 4, format: i === 0 ? 'folded' : 'postcard', favorite: i === 0,
    thank: i < 3, thanked: false,
  }));
}
