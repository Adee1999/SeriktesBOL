export const MAX_IMAGE_URL_LEN = 900_000;
export const SAFE_IMAGE_TARGET_LEN = 850_000;

export function readAndOptimizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Файлды оқу мүмкін болмады'));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      if (file.type === 'image/svg+xml') {
        if (dataUrl.length > SAFE_IMAGE_TARGET_LEN) {
          reject(new Error('SVG сурет өлшемі тым үлкен'));
          return;
        }
        resolve(dataUrl);
        return;
      }

      if (dataUrl.length < 300_000) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const attempts: Array<{ maxSide: number; quality: number }> = [
          { maxSide: 1000, quality: 0.8 },
          { maxSide: 800, quality: 0.72 },
          { maxSide: 640, quality: 0.65 },
        ];

        for (const attempt of attempts) {
          let { width, height } = img;
          if (width > attempt.maxSide || height > attempt.maxSide) {
            const ratio = Math.min(
              attempt.maxSide / width,
              attempt.maxSide / height
            );
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const encoded = canvas.toDataURL('image/jpeg', attempt.quality);
          if (encoded.length <= SAFE_IMAGE_TARGET_LEN) {
            resolve(encoded);
            return;
          }
        }

        reject(
          new Error('Сурет өлшемі тым үлкен. Кішірек файл таңдаңыз.')
        );
      };
      img.onerror = () => {
        if (dataUrl.length <= SAFE_IMAGE_TARGET_LEN) {
          resolve(dataUrl);
        } else {
          reject(new Error('Суретті өңдеу мүмкін болмады'));
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
