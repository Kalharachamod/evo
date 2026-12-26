import { clsx } from 'clsx';
import { CROPS } from '@/data/crops';
import { CROP_PHOTO } from '@/data/assets';
import type { CropId } from '@/types';

/** Crop photo, or the crop's emoji on its colours when there is no photo (potato, brinjal, beans, maize). */
export function CropThumb({ crop, className }: { crop: CropId; className?: string }) {
  const photo = CROP_PHOTO[crop];
  if (photo) return <img src={photo} alt="" className={clsx('object-cover', className)} />;
  const [a, b] = CROPS[crop].colors;
  return (
    <span aria-hidden className={clsx('grid place-items-center text-[26px]', className)} style={{ background: `linear-gradient(135deg, ${a}55, ${b}66)` }}>
      {CROPS[crop].emoji}
    </span>
  );
}
