export const MODEL_INPUT_SIZE = 224;

// ImageNet normalization constants matching torchvision MobileNetV3Small training transforms
export const IMAGENET_MEAN: [number, number, number] = [0.485, 0.456, 0.406];
export const IMAGENET_STD: [number, number, number] = [0.229, 0.224, 0.225];

export interface ImageQualityCheck {
  isValid: boolean;
  width: number;
  height: number;
  warnings: string[];
}

export function checkImageQuality(img: HTMLImageElement): ImageQualityCheck {
  const warnings: string[] = [];
  const width = img.naturalWidth;
  const height = img.naturalHeight;

  if (width < 120 || height < 120) {
    warnings.push(
      `Resolusi gambar terlalu rendah (${width}×${height} px). Disarankan minimal 224×224 px agar gejala daun terlihat jelas.`
    );
  }

  return {
    isValid: width >= 64 && height >= 64,
    width,
    height,
    warnings,
  };
}

/**
 * Resize + CenterCrop ke 224x224 RGBA ImageData (identik dengan input pipeline PyTorch).
 */
export function extractCenterCropImageData(image: HTMLImageElement): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = MODEL_INPUT_SIZE;
  canvas.height = MODEL_INPUT_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal membuat konteks canvas 2D untuk preprocessing gambar.');
  }

  // Center-crop square region before resizing to 224x224 (preserves aspect ratio)
  const srcWidth = image.naturalWidth;
  const srcHeight = image.naturalHeight;
  const minSide = Math.min(srcWidth, srcHeight);
  const sx = Math.floor((srcWidth - minSide) / 2);
  const sy = Math.floor((srcHeight - minSide) / 2);

  ctx.drawImage(
    image,
    sx,
    sy,
    minSide,
    minSide,
    0,
    0,
    MODEL_INPUT_SIZE,
    MODEL_INPUT_SIZE
  );

  return ctx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
}

/**
 * Konversi 224x224 RGBA ImageData ke Float32Array [1, 3, 224, 224] (NCHW)
 * dengan normalisasi ImageNet yang identik dengan pipeline PyTorch.
 */
export function imageDataToNCHW(
  imageData: ImageData,
  mean: [number, number, number] = IMAGENET_MEAN,
  std: [number, number, number] = IMAGENET_STD
): Float32Array {
  const { data } = imageData;
  const pixelCount = MODEL_INPUT_SIZE * MODEL_INPUT_SIZE;
  const tensorData = new Float32Array(3 * pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const rgbaIdx = i * 4;
    const r = (data[rgbaIdx] ?? 0) / 255.0;
    const g = (data[rgbaIdx + 1] ?? 0) / 255.0;
    const b = (data[rgbaIdx + 2] ?? 0) / 255.0;

    tensorData[i] = (r - mean[0]) / std[0];
    tensorData[pixelCount + i] = (g - mean[1]) / std[1];
    tensorData[2 * pixelCount + i] = (b - mean[2]) / std[2];
  }

  return tensorData;
}

/**
 * Resize + CenterCrop ke 224x224 RGB dan konversi ke Float32Array [1, 3, 224, 224] (NCHW)
 * dengan normalisasi ImageNet yang identik dengan pipeline PyTorch.
 */
export function preprocessImageToNCHW(
  image: HTMLImageElement,
  mean: [number, number, number] = IMAGENET_MEAN,
  std: [number, number, number] = IMAGENET_STD
): Float32Array {
  const imageData = extractCenterCropImageData(image);
  return imageDataToNCHW(imageData, mean, std);
}
