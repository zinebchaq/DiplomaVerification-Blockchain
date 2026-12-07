import jsQR from "jsqr";

export async function decodeQrImage(file: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1_600 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.floor(bitmap.width * scale));
    const height = Math.max(1, Math.floor(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) {
      throw new Error("Le navigateur ne peut pas lire cette image.");
    }
    context.drawImage(bitmap, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);
    return jsQR(imageData.data, imageData.width, imageData.height)?.data ?? null;
  } finally {
    bitmap.close();
  }
}

export function decodeQrImageData(imageData: ImageData): string | null {
  return jsQR(imageData.data, imageData.width, imageData.height)?.data ?? null;
}
