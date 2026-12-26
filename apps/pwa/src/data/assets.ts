import type { CropId } from '@/types';

/** Artwork cropped from the EVO UI design mockups (public/assets). */
const a = (name: string) => `/assets/${name}.jpg`;

export const IMG = {
  evoPortrait: a('evo-portrait'),
  evoAsk: a('evo-askcard'),
  user: a('user-photo'),
  sidebarBg: a('sidebar-bg'),
  assistantLeft: a('assistant-left'),
  weather: a('weather-icon'),
  detectedTomato: a('detected-tomato'),
  fieldPaddy: a('field-paddy'),
  pestSample: a('pest-sample'),
  aphid: a('aphid-photo'),
  thumbAphid: a('thumb-aphid'),
  thumbWhitefly: a('thumb-whitefly'),
  treatTomato: a('treat-tomato'),
  treatHowTo: a('treat-howto'),
  treatBio: a('treat-bio'),
  treatBottle: a('treat-bottle'),
  labelPhoto: a('label-photo'),
  sampleLeaf: '/samples/tomato-blight.jpg',
};

export const BANNERS: Record<string, string> = {
  '/': a('banner-dash'),
  '/farm': a('banner-farm'),
  '/scan': a('banner-scan'),
  '/pests': a('banner-scan'),
  '/treatment': a('banner-dash'),
};

export const CROP_PHOTO: Partial<Record<CropId, string>> = {
  paddy: a('photo-paddy'),
  tomato: a('photo-tomato'),
  chili: a('photo-chili'),
  banana: a('photo-banana'),
};

export const DISEASE_PHOTO: Record<string, string> = {
  'tomato-early-blight': a('thumb-tomato-blight'),
  'tomato-late-blight': a('hist-tomato-blight'),
  'tomato-healthy': a('hist-tomato-healthy'),
  'paddy-leaf-blast': a('thumb-paddy-blast'),
  'paddy-brown-spot': a('hist-paddy-blast'),
  'chili-leaf-spot': a('thumb-chili-spot'),
  'chili-leaf-curl': a('hist-chili-curl'),
  'banana-sigatoka': a('hist-banana-sigatoka'),
};

export const ENEMY_PHOTO: Record<string, string> = {
  'Ladybird beetle': a('enemy-ladybird'),
  Lacewing: a('enemy-lacewing'),
  Hoverfly: a('enemy-hoverfly'),
  'Parasitoid wasp': a('enemy-wasp'),
};
