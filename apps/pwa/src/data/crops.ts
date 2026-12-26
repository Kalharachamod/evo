import type { CropId } from '@/types';

export interface CropMeta {
  id: CropId;
  name: string;
  emoji: string;
  /** two colours used for the thumbnail gradient */
  colors: [string, string];
}

export const CROPS: Record<CropId, CropMeta> = {
  paddy: { id: 'paddy', name: 'Paddy (Rice)', emoji: '🌾', colors: ['#d9c45a', '#7a9a2e'] },
  tomato: { id: 'tomato', name: 'Tomato', emoji: '🍅', colors: ['#f26b4f', '#3f8a33'] },
  chili: { id: 'chili', name: 'Chili', emoji: '🌶️', colors: ['#e2342e', '#2f7a2a'] },
  banana: { id: 'banana', name: 'Banana', emoji: '🍌', colors: ['#f2d34b', '#4f8f2c'] },
  potato: { id: 'potato', name: 'Potato', emoji: '🥔', colors: ['#c49a5d', '#5c8a34'] },
  brinjal: { id: 'brinjal', name: 'Brinjal', emoji: '🍆', colors: ['#7a3d9a', '#3f7d2f'] },
  beans: { id: 'beans', name: 'Beans', emoji: '🫘', colors: ['#8fbf4a', '#2f6e2a'] },
  maize: { id: 'maize', name: 'Maize', emoji: '🌽', colors: ['#f0c93a', '#4c8a2a'] },
};

export const SCAN_CROPS: CropId[] = ['tomato', 'paddy', 'chili', 'banana', 'potato'];
