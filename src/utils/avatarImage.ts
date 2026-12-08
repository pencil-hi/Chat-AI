import { MAX_PHOTO_URL_LENGTH } from '../shared/formatters';

export interface AvatarPreset {
  id: string;
  label: string;
  bgStart: string;
  bgEnd: string;
  fg: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'navy', label: 'Slate Navy', bgStart: '#1E3A5F', bgEnd: '#2B5182', fg: '#FFFFFF' },
  { id: 'forest', label: 'Deep Pine', bgStart: '#1E4D3B', bgEnd: '#2C6E54', fg: '#FFFFFF' },
  { id: 'plum', label: 'Royal Plum', bgStart: '#4A2559', bgEnd: '#6B3880', fg: '#FFFFFF' },
  { id: 'amber', label: 'Warm Ochre', bgStart: '#8C4A19', bgEnd: '#B56324', fg: '#FFFFFF' },
  { id: 'charcoal', label: 'Graphite', bgStart: '#1F2937', bgEnd: '#374151', fg: '#FFFFFF' },
];

export function renderPresetAvatarDataUrl(preset: AvatarPreset, initials: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not generate avatar preview.');
  }

  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, preset.bgStart);
  grad.addColorStop(1, preset.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(104, 24, 34, 0, Math.PI * 2);
  ctx.fill();

  const text = (initials || 'U').slice(0, 2).toUpperCase();
  ctx.fillStyle = preset.fg;
  ctx.font = '700 48px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 66);

  return canvas.toDataURL('image/png');
}

export async function resizeAvatarImageFile(file: File): Promise<string> {
  const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  if (!allowedTypes.has(file.type)) {
    throw new Error('Please choose a PNG, JPEG, WebP, or GIF image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image file must be 10 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read that image file.'));
      el.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth || 128, img.naturalHeight || 128);
    const sx = Math.max(0, Math.floor(((img.naturalWidth || side) - side) / 2));
    const sy = Math.max(0, Math.floor(((img.naturalHeight || side) - side) / 2));

    const sizes = [128, 96];
    const qualities = [0.84, 0.7, 0.55, 0.4];

    for (const targetDim of sizes) {
      const canvas = document.createElement('canvas');
      canvas.width = targetDim;
      canvas.height = targetDim;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Image processing is unavailable in this browser.');
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetDim, targetDim);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, targetDim, targetDim);

      for (const quality of qualities) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= Math.min(24000, MAX_PHOTO_URL_LENGTH)) {
          return dataUrl;
        }
      }
    }

    throw new Error('Image could not be compressed small enough. Try a simpler image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
