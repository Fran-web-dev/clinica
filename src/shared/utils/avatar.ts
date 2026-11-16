const AVATARS_STORAGE_KEY = 'apliocon_user_avatars';

export function getUserAvatar(username?: string | null): string | null {
  if (!username) return null;
  try {
    const raw = localStorage.getItem(AVATARS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[username.trim().toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

export function setUserAvatar(username: string, dataUrl: string | null): void {
  if (!username) return;
  try {
    const raw = localStorage.getItem(AVATARS_STORAGE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    const key = username.trim().toLowerCase();
    if (dataUrl) {
      map[key] = dataUrl;
    } else {
      delete map[key];
    }
    localStorage.setItem(AVATARS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent('apliocon-avatar-updated', { detail: { username: key, dataUrl } }));
  } catch (err) {
    console.error('Error guardando foto de perfil:', err);
  }
}

/**
 * Recorta al centro y redimensiona cualquier imagen a un cuadrado de 256x256 px en DataURL.
 */
export function processAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Seleccione un archivo de imagen válido (PNG, JPG, WEBP).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('No se pudo cargar la imagen seleccionada.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Error leyendo el archivo de imagen.'));
    reader.readAsDataURL(file);
  });
}
