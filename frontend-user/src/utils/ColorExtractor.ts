interface RGB {
  r: number;
  g: number;
  b: number;
}

export class ColorExtractor {
  /**
   * 从图片中提取主色调
   */
  static getDominantColor(image: HTMLImageElement): RGB {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      return { r: 255, g: 255, b: 255 };
    }

    // 缩小图片以提高性能
    const sampleSize = 50;
    canvas.width = sampleSize;
    canvas.height = sampleSize;

    ctx.drawImage(image, 0, 0, sampleSize, sampleSize);

    const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
    const data = imageData.data;

    // 使用颜色量化算法
    const colorCounts: Map<string, { count: number; color: RGB }> = new Map();

    for (let i = 0; i < data.length; i += 4) {
      const r = Math.round(data[i] / 32) * 32;
      const g = Math.round(data[i + 1] / 32) * 32;
      const b = Math.round(data[i + 2] / 32) * 32;
      const a = data[i + 3];

      // 忽略透明像素
      if (a < 128) continue;

      const key = `${r},${g},${b}`;
      const existing = colorCounts.get(key);

      if (existing) {
        existing.count++;
      } else {
        colorCounts.set(key, { count: 1, color: { r, g, b } });
      }
    }

    // 找出出现次数最多的颜色
    let maxCount = 0;
    let dominantColor: RGB = { r: 255, g: 255, b: 255 };

    colorCounts.forEach(({ count, color }) => {
      // 排除过于接近黑色或白色的颜色
      const brightness = (color.r + color.g + color.b) / 3;
      if (brightness < 30 || brightness > 225) return;

      if (count > maxCount) {
        maxCount = count;
        dominantColor = color;
      }
    });

    return dominantColor;
  }

  /**
   * 获取颜色的亮度
   */
  static getLuminance(color: RGB): number {
    const r = color.r / 255;
    const g = color.g / 255;
    const b = color.b / 255;

    const rs = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
    const gs = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
    const bs = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4);

    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  /**
   * RGB转HSL
   */
  static rgbToHsl(color: RGB): { h: number; s: number; l: number } {
    const r = color.r / 255;
    const g = color.g / 255;
    const b = color.b / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;

    let h = 0;
    let s = 0;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }

    return { h, s, l };
  }

  /**
   * HSL转RGB
   */
  static hslToRgb(h: number, s: number, l: number): RGB {
    let r: number, g: number, b: number;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number): number => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  /**
   * 生成互补色
   */
  static getComplementaryColor(color: RGB): RGB {
    const hsl = this.rgbToHsl(color);
    hsl.h = (hsl.h + 0.5) % 1;
    return this.hslToRgb(hsl.h, hsl.s, hsl.l);
  }
}
