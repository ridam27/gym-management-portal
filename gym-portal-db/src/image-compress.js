/**
 * Compress and resize an image File in the browser to stay within targetBytes (default 500 KB).
 * Always re-encodes through canvas so embedded EXIF/GPS metadata is stripped before upload.
 */
export async function compressImageToMaxBytes(file, targetBytes = 500 * 1024) {
  const originalSize = file.size;
  const bitmap = await loadImageElement(file);
  const maxDimensions = [1200, 960, 760, 560];
  const qualities = [0.88, 0.78, 0.66, 0.54, 0.42, 0.34];

  for (const maxDim of maxDimensions) {
    const { width, height } = fitDimensions(bitmap.width, bitmap.height, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    for (const quality of qualities) {
      const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      if (blob.size <= targetBytes) {
        const compressedFile = new File([blob], toJpegFilename(file.name), {
          type: 'image/jpeg',
        });
        return {
          file: compressedFile,
          originalSize,
          compressedSize: compressedFile.size,
          wasCompressed: compressedFile.size < originalSize,
        };
      }
    }
  }

  throw new Error('Could not compress photograph under 500 KB. Please choose a smaller or clearer image.');
}

function fitDimensions(srcWidth, srcHeight, maxSide) {
  if (srcWidth <= maxSide && srcHeight <= maxSide) {
    return { width: srcWidth, height: srcHeight };
  }
  const ratio = Math.min(maxSide / srcWidth, maxSide / srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * ratio)),
    height: Math.max(1, Math.round(srcHeight * ratio)),
  };
}

function toJpegFilename(name = 'member-photo') {
  const base = name.replace(/\.[^.]+$/, '') || 'member-photo';
  return `${base}.jpg`;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to encode compressed image.'));
        else resolve(blob);
      },
      type,
      quality
    );
  });
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Selected file could not be read as an image.'));
    };
    img.src = url;
  });
}
