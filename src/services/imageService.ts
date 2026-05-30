export interface ImageOptions {
  width?: number;
  height?: number;
  rotateDegrees?: number;
  quality?: number; // 0.1 to 1.0 (for JPEG/WebP compression)
  format?: 'image/jpeg' | 'image/png' | 'image/webp';
  watermarkText?: string;
  watermarkOpacity?: number;
  watermarkColor?: string;
}

export const imageService = {
  /**
   * Loads a File into an HTMLImageElement
   */
  loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = (err) => reject(new Error("Failed to load image element: " + String(err)));
        img.src = e.target?.result as string;
      };
      reader.onerror = (err) => reject(new Error("Failed to read image file: " + String(err)));
      reader.readAsDataURL(file);
    });
  },

  /**
   * High performance image processing via Canvas
   */
  async processImage(file: File, options: ImageOptions): Promise<{ blob: Blob; dataUrl: string }> {
    const img = await this.loadImage(file);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D Canvas context.");
    }

    const {
      rotateDegrees = 0,
      width = img.naturalWidth,
      height = img.naturalHeight,
      quality = 0.85,
      format = "image/jpeg",
      watermarkText,
      watermarkOpacity = 0.5,
      watermarkColor = "#ffffff"
    } = options;

    // Handle rotational canvas dimensions
    const isOddRotation = (rotateDegrees / 90) % 2 !== 0;
    const finalWidth = isOddRotation ? height : width;
    const finalHeight = isOddRotation ? width : height;

    canvas.width = finalWidth;
    canvas.height = finalHeight;

    // Translate and rotate canvas if rotating
    if (rotateDegrees !== 0) {
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotateDegrees * Math.PI) / 180);
      ctx.drawImage(img, -width / 2, -height / 2, width, height);
    } else {
      ctx.drawImage(img, 0, 0, width, height);
    }

    // Add text watermark if requested
    if (watermarkText) {
      ctx.restore(); // Ensure transformations are resolved
      ctx.save();
      
      // Calculate font size proportional to image width
      const fontSize = Math.max(16, Math.floor(finalWidth / 20));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.globalAlpha = watermarkOpacity;
      ctx.fillStyle = watermarkColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Draw diagonals
      ctx.translate(finalWidth / 2, finalHeight / 2);
      ctx.rotate(-Math.PI / 6); // 30 degrees angle
      ctx.fillText(watermarkText, 0, 0);
      
      ctx.restore();
    }

    // Convert Canvas to Blob/DataURL
    return new Promise((resolve, reject) => {
      const mimeType = format;
      const dataUrl = canvas.toDataURL(mimeType, quality);
      
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({ blob, dataUrl });
          } else {
            reject(new Error("Failed to generate image blob from Canvas."));
          }
        },
        mimeType,
        quality
      );
    });
  },

  /**
   * Helper to perform batch conversion
   */
  async batchConvert(files: File[], format: 'image/jpeg' | 'image/png' | 'image/webp', quality: number = 0.85): Promise<{ file: File; dataUrl: string; blob: Blob }[]> {
    const results = [];
    for (const file of files) {
      const outputMime = format;
      const { blob, dataUrl } = await this.processImage(file, { format, quality });
      // Create new File object
      const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
      const extension = format === 'image/jpeg' ? 'jpg' : format === 'image/png' ? 'png' : 'webp';
      const newFile = new File([blob], `${nameWithoutExt}.${extension}`, { type: outputMime });
      
      results.push({
        file: newFile,
        dataUrl,
        blob
      });
    }
    return results;
  }
};
