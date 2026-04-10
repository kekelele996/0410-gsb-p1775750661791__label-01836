import * as THREE from 'three';
import { AnimationManager } from '../core/AnimationManager';
import { ColorExtractor } from '../utils/ColorExtractor';

type EffectType = 'fadeIn' | 'scale' | 'rotate' | 'colorShift';

export class ImageParticle {
  private scene: THREE.Scene;
  private animationManager: AnimationManager;
  private mesh!: THREE.Mesh;
  private glowSprite!: THREE.Sprite;
  private dominantColor = new THREE.Color(0xffffff);
  private currentEffect: EffectType = 'fadeIn';
  private selfRotationSpeed = new THREE.Vector3(0, 0, 0);

  // 位置状态 - 和普通粒子一样
  private scatteredPosition = new THREE.Vector3(); // 散开时的位置
  private treePosition = new THREE.Vector3(); // 树形态的位置
  private currentPosition = new THREE.Vector3(); // 当前实际位置

  // 手势状态 - 从ParticleSystem接收
  private formationProgress = 0; // 0=散开, 1=树形态
  private globalRotationX = 0;
  private globalRotationY = 0;
  private isScattered = true;

  // 抓取动画状态 - 动画期间暂停常规位置更新
  private isGrabbing = false;

  // 每张图片独特的动效组合（创建时确定，不再改变）
  private uniqueEffects: EffectType[] = [];

  // 相机引用
  private camera: THREE.Camera | null = null;

  // 粒子尺寸
  private readonly SIZE = 0.8;
  private readonly GLOW_SCALE = 1.5;
  private currentScale = 1.0;

  // 自身旋转
  private rotation = new THREE.Euler(
    Math.random() * Math.PI * 2,
    Math.random() * Math.PI * 2,
    Math.random() * Math.PI * 2
  );

  constructor(scene: THREE.Scene, animationManager: AnimationManager, camera?: THREE.Camera) {
    this.scene = scene;
    this.animationManager = animationManager;
    this.camera = camera || null;

    this.selfRotationSpeed.set(
      (Math.random() - 0.5) * 1.5,
      (Math.random() - 0.5) * 1.5,
      (Math.random() - 0.5) * 1.5
    );

    // 创建时就确定这张图片的独特动效组合
    this.uniqueEffects = this.generateUniqueEffects();
  }

  setCamera(camera: THREE.Camera): void {
    this.camera = camera;
  }

  /**
   * 设置散开位置和树形态位置
   */
  setPositions(scattered: THREE.Vector3, tree: THREE.Vector3): void {
    this.scatteredPosition.copy(scattered);
    this.treePosition.copy(tree);
    this.currentPosition.copy(scattered);

    if (this.mesh) {
      this.mesh.position.copy(scattered);
    }
    if (this.glowSprite) {
      this.glowSprite.position.copy(scattered);
    }
  }

  /**
   * 设置初始位置（兼容旧接口）
   */
  setPosition(position: THREE.Vector3): void {
    this.scatteredPosition.copy(position);
    this.currentPosition.copy(position);

    if (this.mesh) {
      this.mesh.position.copy(position);
    }
    if (this.glowSprite) {
      this.glowSprite.position.copy(position);
    }
  }

  /**
   * 设置树形态位置
   */
  setTreePosition(position: THREE.Vector3): void {
    this.treePosition.copy(position);
  }

  async loadImage(imageData: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const textureLoader = new THREE.TextureLoader();

      textureLoader.load(
        imageData,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.extractDominantColor(imageData);
          this.createMesh(texture);
          this.createGlow();
          this.playEntranceAnimation();
          resolve();
        },
        undefined,
        reject
      );
    });
  }

  /**
   * 加载图片并播放组合动效（捏合抓取时使用）
   */
  async loadImageWithCombinedEffects(imageData: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const textureLoader = new THREE.TextureLoader();

      textureLoader.load(
        imageData,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.extractDominantColor(imageData);
          this.createMesh(texture);
          this.createGlow();
          this.playCombinedEntranceEffects();
          resolve();
        },
        undefined,
        reject
      );
    });
  }

  /**
   * 播放组合入场动效
   */
  private playCombinedEntranceEffects(): void {
    // 使用这张图片独特的动效组合
    const effectTypes = this.uniqueEffects;

    // 基础入场动画
    this.animationManager.animate(
      `image-entrance-${Math.random()}`,
      0,
      1,
      0.5,
      (value) => {
        this.currentScale = value;
        if (this.mesh) {
          this.mesh.scale.setScalar(this.SIZE * value);
          (this.mesh.material as THREE.MeshStandardMaterial).opacity = value;
        }
        if (this.glowSprite) {
          this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
          (this.glowSprite.material as THREE.SpriteMaterial).opacity = Math.min(0.8, value * 0.8);
        }
      },
      AnimationManager.easeOutBack
    );

    // 叠加这张图片独特的效果
    effectTypes.forEach((effect, index) => {
      setTimeout(() => {
        this.playSingleEffect(effect);
      }, index * 150);
    });
  }

  /**
   * 播放单个效果
   */
  private playSingleEffect(effect: EffectType): void {
    switch (effect) {
      case 'fadeIn':
        this.playFadeEffect();
        break;
      case 'scale':
        this.playScaleEffect();
        break;
      case 'rotate':
        this.playRotateEffect();
        break;
      case 'colorShift':
        this.playColorShiftEffect();
        break;
    }
  }

  private extractDominantColor(imageData: string): void {
    const img = new Image();
    img.onload = () => {
      const color = ColorExtractor.getDominantColor(img);
      this.dominantColor.setRGB(color.r / 255, color.g / 255, color.b / 255);
      this.updateGlowColor();
    };
    img.src = imageData;
  }

  private createMesh(texture: THREE.Texture): void {
    const geometry = new THREE.PlaneGeometry(this.SIZE, this.SIZE);
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      metalness: 0.3,
      roughness: 0.6,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(this.currentPosition);
    this.mesh.scale.setScalar(0);
    this.scene.add(this.mesh);
  }

  private createGlow(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      color: this.dominantColor,
    });

    this.glowSprite = new THREE.Sprite(material);
    this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE);
    this.glowSprite.position.copy(this.currentPosition);
    this.scene.add(this.glowSprite);
  }

  private updateGlowColor(): void {
    if (this.glowSprite) {
      (this.glowSprite.material as THREE.SpriteMaterial).color = this.dominantColor;
    }
  }

  private playEntranceAnimation(): void {
    this.animationManager.animate(
      `image-entrance-${Math.random()}`,
      0,
      1,
      0.4,
      (value) => {
        this.currentScale = value;
        if (this.mesh) {
          this.mesh.scale.setScalar(this.SIZE * value);
          (this.mesh.material as THREE.MeshStandardMaterial).opacity = value;
        }
        if (this.glowSprite) {
          this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
          const glowOpacity = Math.min(0.8, 0.4 + value * 0.4);
          (this.glowSprite.material as THREE.SpriteMaterial).opacity = glowOpacity;
        }
      },
      AnimationManager.easeOutBack
    );
  }

  triggerEffect(): void {
    const effects: EffectType[] = ['fadeIn', 'scale', 'rotate', 'colorShift'];
    this.currentEffect = effects[Math.floor(Math.random() * effects.length)];

    switch (this.currentEffect) {
      case 'fadeIn':
        this.playFadeEffect();
        break;
      case 'scale':
        this.playScaleEffect();
        break;
      case 'rotate':
        this.playRotateEffect();
        break;
      case 'colorShift':
        this.playColorShiftEffect();
        break;
    }
  }

  /**
   * 触发组合动效（捏合手势时调用）
   * 使用这张图片独特的动效组合
   */
  triggerCombinedEffects(): void {
    // 如果正在抓取动画中，忽略
    if (this.isGrabbing) return;

    this.isGrabbing = true;

    // 使用这张图片专属的动效组合
    const effectTypes = this.uniqueEffects;

    // 保存原始位置
    const originalPos = this.mesh.position.clone();
    const targetPos = new THREE.Vector3(0, 0, 6); // 飞向相机前方更近的位置

    // 第一阶段：图片飞向中心（被抓取）
    this.playGrabAnimation(originalPos, targetPos, () => {
      // 第二阶段：在中心展示这张图片独特的动效
      this.playShowcaseEffects(effectTypes, () => {
        // 第三阶段：飞回原位
        this.playReleaseAnimation(targetPos, originalPos);
      });
    });
  }

  /**
   * 生成这张图片独特的动效组合（创建时调用一次）
   */
  private generateUniqueEffects(): EffectType[] {
    const allEffects: EffectType[] = ['fadeIn', 'scale', 'rotate', 'colorShift'];
    const combinationSize = Math.floor(Math.random() * 2) + 2; // 2-3种效果

    // Fisher-Yates 洗牌
    const shuffled = [...allEffects];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, combinationSize);
  }

  /**
   * 获取这张图片的独特动效组合（用于调试/显示）
   */
  getUniqueEffects(): EffectType[] {
    return [...this.uniqueEffects];
  }

  /**
   * 抓取动画 - 图片飞向屏幕中心
   */
  private playGrabAnimation(from: THREE.Vector3, to: THREE.Vector3, onComplete: () => void): void {
    if (!this.mesh || !this.glowSprite) return;

    const startPos = from.clone();

    // 飞向中心 + 放大 + 光晕增强
    this.animationManager.animate(
      `grab-move-${Math.random()}`,
      0,
      1,
      0.4,
      (t) => {
        // 位置插值（带弧线）
        const pos = new THREE.Vector3().lerpVectors(startPos, to, t);
        pos.y += Math.sin(t * Math.PI) * 1.5; // 弧线轨迹

        this.mesh.position.copy(pos);
        this.glowSprite.position.copy(pos);

        // 逐渐放大
        const scale = 1 + t * 1.5;
        this.mesh.scale.setScalar(this.SIZE * scale * this.currentScale);
        this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * scale * 1.5);

        // 光晕增强
        (this.glowSprite.material as THREE.SpriteMaterial).opacity = 0.8 + t * 0.5;
      },
      AnimationManager.easeOut,
      onComplete
    );
  }

  /**
   * 展示动效 - 在屏幕中心播放各种效果
   */
  private playShowcaseEffects(effects: EffectType[], onComplete: () => void): void {
    let completedCount = 0;
    const totalEffects = effects.length;

    const checkComplete = () => {
      completedCount++;
      if (completedCount >= totalEffects) {
        // 所有效果完成后等待一小段时间
        setTimeout(onComplete, 300);
      }
    };

    // 同时播放所有选中的效果
    effects.forEach((effect, index) => {
      setTimeout(() => {
        this.playShowcaseEffect(effect, checkComplete);
      }, index * 200);
    });

    // 如果没有效果，直接完成
    if (totalEffects === 0) {
      setTimeout(onComplete, 500);
    }
  }

  /**
   * 单个展示效果
   */
  private playShowcaseEffect(effect: EffectType, onComplete: () => void): void {
    switch (effect) {
      case 'fadeIn':
        this.playShowcaseFade(onComplete);
        break;
      case 'scale':
        this.playShowcaseScale(onComplete);
        break;
      case 'rotate':
        this.playShowcaseRotate(onComplete);
        break;
      case 'colorShift':
        this.playShowcaseColorShift(onComplete);
        break;
      default:
        onComplete();
    }
  }

  /**
   * 展示淡入淡出
   */
  private playShowcaseFade(onComplete: () => void): void {
    if (!this.mesh) {
      onComplete();
      return;
    }
    const material = this.mesh.material as THREE.MeshStandardMaterial;

    this.animationManager.animate(
      `showcase-fade-${Math.random()}`,
      1,
      0.2,
      0.2,
      (value) => {
        material.opacity = value;
      },
      AnimationManager.easeOut,
      () => {
        this.animationManager.animate(
          `showcase-fade-in-${Math.random()}`,
          0.2,
          1,
          0.3,
          (value) => {
            material.opacity = value;
          },
          AnimationManager.easeOutBack,
          onComplete
        );
      }
    );
  }

  /**
   * 展示缩放弹跳
   */
  private playShowcaseScale(onComplete: () => void): void {
    if (!this.mesh || !this.glowSprite) {
      onComplete();
      return;
    }

    const baseScale = 2.5; // 在中心时的基础大小

    this.animationManager.animate(
      `showcase-scale-${Math.random()}`,
      baseScale,
      baseScale * 1.8,
      0.2,
      (value) => {
        this.mesh.scale.setScalar(this.SIZE * value * this.currentScale);
        this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
      },
      AnimationManager.easeOut,
      () => {
        this.animationManager.animate(
          `showcase-scale-back-${Math.random()}`,
          baseScale * 1.8,
          baseScale,
          0.4,
          (value) => {
            this.mesh.scale.setScalar(this.SIZE * value * this.currentScale);
            this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
          },
          AnimationManager.easeOutElastic,
          onComplete
        );
      }
    );
  }

  /**
   * 展示3D旋转
   */
  private playShowcaseRotate(onComplete: () => void): void {
    if (!this.mesh) {
      onComplete();
      return;
    }

    // 水平翻转
    this.animationManager.animate(
      `showcase-rotate-${Math.random()}`,
      0,
      Math.PI * 2,
      0.6,
      (value) => {
        this.mesh.rotation.y = value;
      },
      AnimationManager.easeInOut,
      onComplete
    );
  }

  /**
   * 展示颜色渐变
   */
  private playShowcaseColorShift(onComplete: () => void): void {
    if (!this.glowSprite) {
      onComplete();
      return;
    }
    const glowMaterial = this.glowSprite.material as THREE.SpriteMaterial;
    const originalColor = this.dominantColor.clone();

    // 彩虹色快速循环
    this.animationManager.animate(
      `showcase-color-${Math.random()}`,
      0,
      1,
      0.8,
      (value) => {
        glowMaterial.color.setHSL(value, 1, 0.6);
        glowMaterial.opacity = 1 + Math.sin(value * Math.PI * 4) * 0.3;
      },
      AnimationManager.linear,
      () => {
        glowMaterial.color.copy(originalColor);
        glowMaterial.opacity = 0.8;
        onComplete();
      }
    );
  }

  /**
   * 释放动画 - 图片飞回原位
   */
  private playReleaseAnimation(from: THREE.Vector3, to: THREE.Vector3): void {
    if (!this.mesh || !this.glowSprite) {
      this.isGrabbing = false;
      return;
    }

    const startPos = from.clone();

    this.animationManager.animate(
      `release-move-${Math.random()}`,
      0,
      1,
      0.5,
      (t) => {
        // 位置插值（带弧线）
        const pos = new THREE.Vector3().lerpVectors(startPos, to, t);
        pos.y += Math.sin(t * Math.PI) * 1.0; // 弧线轨迹

        this.mesh.position.copy(pos);
        this.glowSprite.position.copy(pos);

        // 逐渐缩小回正常
        const scale = 2.5 - t * 1.5;
        this.mesh.scale.setScalar(this.SIZE * scale * this.currentScale);
        this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * scale);

        // 光晕恢复
        (this.glowSprite.material as THREE.SpriteMaterial).opacity = 1.3 - t * 0.5;
      },
      AnimationManager.easeInOut,
      () => {
        // 确保回到正确位置和大小
        this.mesh.scale.setScalar(this.SIZE * this.currentScale);
        this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE);
        (this.glowSprite.material as THREE.SpriteMaterial).opacity = 0.8;

        // 动画完成，恢复常规更新
        this.isGrabbing = false;
      }
    );
  }

  /**
   * 闪烁效果 - 捏合时的视觉反馈
   */
  private playFlashEffect(): void {
    if (!this.glowSprite) return;
    const glowMaterial = this.glowSprite.material as THREE.SpriteMaterial;
    const originalOpacity = glowMaterial.opacity;

    // 快速闪烁两次
    this.animationManager.animate(
      `flash-${Math.random()}`,
      originalOpacity,
      1.5,
      0.1,
      (value) => {
        glowMaterial.opacity = value;
        this.glowSprite.scale.setScalar(
          this.SIZE * this.GLOW_SCALE * (1 + (value - originalOpacity) * 0.5)
        );
      },
      AnimationManager.easeOut,
      () => {
        this.animationManager.animate(
          `flash-back-${Math.random()}`,
          1.5,
          originalOpacity,
          0.15,
          (value) => {
            glowMaterial.opacity = value;
            this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE);
          },
          AnimationManager.easeOut
        );
      }
    );
  }

  /**
   * 增强版动效
   */
  private playEnhancedEffect(effect: EffectType): void {
    switch (effect) {
      case 'fadeIn':
        this.playEnhancedFadeEffect();
        break;
      case 'scale':
        this.playEnhancedScaleEffect();
        break;
      case 'rotate':
        this.playEnhancedRotateEffect();
        break;
      case 'colorShift':
        this.playEnhancedColorShiftEffect();
        break;
    }
  }

  /**
   * 增强淡入淡出 - 更大幅度的透明度变化
   */
  private playEnhancedFadeEffect(): void {
    if (!this.mesh || !this.glowSprite) return;
    const meshMaterial = this.mesh.material as THREE.MeshStandardMaterial;
    const glowMaterial = this.glowSprite.material as THREE.SpriteMaterial;

    // 淡出到几乎透明
    this.animationManager.animate(
      `fade-out-${Math.random()}`,
      1,
      0.1,
      0.25,
      (value) => {
        meshMaterial.opacity = value;
        glowMaterial.opacity = value * 0.8;
      },
      AnimationManager.easeOut,
      () => {
        // 强力淡入
        this.animationManager.animate(
          `fade-in-${Math.random()}`,
          0.1,
          1,
          0.4,
          (value) => {
            meshMaterial.opacity = value;
            glowMaterial.opacity = Math.min(0.8, value * 0.8);
          },
          AnimationManager.easeOutBack
        );
      }
    );
  }

  /**
   * 增强缩放 - 更大的缩放幅度和弹性效果
   */
  private playEnhancedScaleEffect(): void {
    if (!this.mesh || !this.glowSprite) return;

    // 先缩小再放大
    this.animationManager.animate(
      `scale-shrink-${Math.random()}`,
      1,
      0.3,
      0.15,
      (value) => {
        this.mesh.scale.setScalar(this.SIZE * value * this.currentScale);
        this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
      },
      AnimationManager.easeOut,
      () => {
        // 弹性放大到2倍
        this.animationManager.animate(
          `scale-expand-${Math.random()}`,
          0.3,
          2.5,
          0.3,
          (value) => {
            this.mesh.scale.setScalar(this.SIZE * value * this.currentScale);
            this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
          },
          AnimationManager.easeOutElastic,
          () => {
            // 回到正常大小
            this.animationManager.animate(
              `scale-normal-${Math.random()}`,
              2.5,
              1,
              0.4,
              (value) => {
                this.mesh.scale.setScalar(this.SIZE * value * this.currentScale);
                this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
              },
              AnimationManager.easeOut
            );
          }
        );
      }
    );
  }

  /**
   * 增强旋转 - 3D翻转效果
   */
  private playEnhancedRotateEffect(): void {
    if (!this.mesh) return;

    const startRotX = this.mesh.rotation.x;
    const startRotY = this.mesh.rotation.y;

    // X轴翻转
    this.animationManager.animate(
      `rotate-x-${Math.random()}`,
      0,
      Math.PI * 2,
      0.6,
      (value) => {
        this.mesh.rotation.x = startRotX + value;
      },
      AnimationManager.easeInOut
    );

    // Y轴同时旋转
    this.animationManager.animate(
      `rotate-y-${Math.random()}`,
      0,
      Math.PI * 4,
      0.8,
      (value) => {
        this.mesh.rotation.y = startRotY + value;
      },
      AnimationManager.easeOut
    );
  }

  /**
   * 增强颜色渐变 - 彩虹色循环
   */
  private playEnhancedColorShiftEffect(): void {
    if (!this.glowSprite || !this.mesh) return;
    const glowMaterial = this.glowSprite.material as THREE.SpriteMaterial;
    const originalColor = this.dominantColor.clone();

    // 彩虹色循环
    this.animationManager.animate(
      `color-rainbow-${Math.random()}`,
      0,
      1,
      1.2,
      (value) => {
        const hue = value; // 0-1 完整色相循环
        glowMaterial.color.setHSL(hue, 1, 0.6);

        // 同时增加发光强度
        glowMaterial.opacity = 0.6 + Math.sin(value * Math.PI * 4) * 0.3;
        this.glowSprite.scale.setScalar(
          this.SIZE * this.GLOW_SCALE * (1 + Math.sin(value * Math.PI * 2) * 0.3)
        );
      },
      AnimationManager.linear,
      () => {
        // 恢复原色
        this.animationManager.animate(
          `color-restore-${Math.random()}`,
          0,
          1,
          0.3,
          (value) => {
            const currentHSL = { h: 0, s: 0, l: 0 };
            const targetHSL = { h: 0, s: 0, l: 0 };
            glowMaterial.color.getHSL(currentHSL);
            originalColor.getHSL(targetHSL);

            glowMaterial.color.setHSL(
              currentHSL.h + (targetHSL.h - currentHSL.h) * value,
              currentHSL.s + (targetHSL.s - currentHSL.s) * value,
              currentHSL.l + (targetHSL.l - currentHSL.l) * value
            );
            glowMaterial.opacity = 0.6 + (0.8 - 0.6) * value;
          },
          AnimationManager.easeOut
        );
      }
    );
  }

  private playFadeEffect(): void {
    if (!this.mesh) return;
    const material = this.mesh.material as THREE.MeshStandardMaterial;

    this.animationManager.animate(
      `fade-out-${Math.random()}`,
      1,
      0.3,
      0.2,
      (value) => {
        material.opacity = value;
      },
      AnimationManager.easeOut,
      () => {
        this.animationManager.animate(
          `fade-in-${Math.random()}`,
          0.3,
          1,
          0.3,
          (value) => {
            material.opacity = value;
          },
          AnimationManager.easeOut
        );
      }
    );
  }

  private playScaleEffect(): void {
    if (!this.mesh || !this.glowSprite) return;

    this.animationManager.animate(
      `scale-${Math.random()}`,
      1,
      1.5,
      0.2,
      (value) => {
        this.mesh.scale.setScalar(this.SIZE * value);
        this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
      },
      AnimationManager.easeOut,
      () => {
        this.animationManager.animate(
          `scale-back-${Math.random()}`,
          1.5,
          1,
          0.3,
          (value) => {
            this.mesh.scale.setScalar(this.SIZE * value);
            this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * value);
          },
          AnimationManager.easeOutElastic
        );
      }
    );
  }

  private playRotateEffect(): void {
    if (!this.mesh) return;

    this.animationManager.animate(
      `rotate-${Math.random()}`,
      0,
      Math.PI * 2,
      0.5,
      (value) => {
        this.mesh.rotation.y = value;
      },
      AnimationManager.easeOut
    );
  }

  private playColorShiftEffect(): void {
    if (!this.glowSprite) return;
    const glowMaterial = this.glowSprite.material as THREE.SpriteMaterial;
    const originalColor = this.dominantColor.clone();

    this.animationManager.animate(
      `color-${Math.random()}`,
      0,
      1,
      0.5,
      (value) => {
        const hsl = { h: 0, s: 0, l: 0 };
        originalColor.getHSL(hsl);
        hsl.h = (hsl.h + value * 0.3) % 1;
        glowMaterial.color.setHSL(hsl.h, hsl.s, hsl.l);
      },
      AnimationManager.easeInOut,
      () => {
        glowMaterial.color.copy(originalColor);
      }
    );
  }

  /**
   * 设置手势状态 - 和普通粒子完全一致的参数
   */
  setGestureState(
    formationProgress: number,
    isScattered: boolean,
    rotationX: number,
    rotationY: number
  ): void {
    this.formationProgress = formationProgress;
    this.isScattered = isScattered;
    this.globalRotationX = rotationX;
    this.globalRotationY = rotationY;
  }

  /**
   * 兼容旧接口
   */
  setScatterState(isScattered: boolean, rotationX: number, rotationY: number): void {
    this.isScattered = isScattered;
    this.globalRotationX = rotationX;
    this.globalRotationY = rotationY;
  }

  /**
   * 更新 - 和普通粒子完全一致的运动逻辑
   */
  update(delta: number): void {
    if (!this.mesh || !this.glowSprite) return;

    // 抓取动画期间，跳过常规位置更新
    if (this.isGrabbing) return;

    // 1. 在散开位置和树形态位置之间插值（和普通粒子一样）
    this.currentPosition.lerpVectors(
      this.scatteredPosition,
      this.treePosition,
      this.formationProgress
    );

    // 2. 散开状态下应用全局旋转（和普通粒子一样）
    if (this.formationProgress < 1) {
      const rotFactor = (1 - this.formationProgress) * 0.5;
      this.currentPosition.applyAxisAngle(
        new THREE.Vector3(1, 0, 0),
        this.globalRotationX * rotFactor
      );
      this.currentPosition.applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        this.globalRotationY * rotFactor
      );
    }

    // 3. 添加轻微浮动效果
    const time = performance.now() * 0.001;
    const floatY = Math.sin(time + this.scatteredPosition.x) * 0.05;
    this.currentPosition.y += floatY;

    // 4. 更新mesh和glow位置
    this.mesh.position.copy(this.currentPosition);
    this.glowSprite.position.copy(this.currentPosition);

    // 5. 自身旋转（和普通粒子一样，聚合时减慢）
    const rotationFactor = 1 - this.formationProgress * 0.3;
    this.rotation.x += this.selfRotationSpeed.x * delta * rotationFactor;
    this.rotation.y += this.selfRotationSpeed.y * delta * rotationFactor;
    this.rotation.z += this.selfRotationSpeed.z * delta * rotationFactor;

    // 6. 面向相机（billboard效果）
    if (this.camera) {
      this.mesh.quaternion.copy(this.camera.quaternion);
    } else {
      this.mesh.rotation.copy(this.rotation);
    }

    // 7. 缩放（聚合时略微变大，和普通粒子一样）
    const targetScale = this.currentScale * (0.95 + this.formationProgress * 0.1);
    this.mesh.scale.setScalar(this.SIZE * targetScale);
    this.glowSprite.scale.setScalar(this.SIZE * this.GLOW_SCALE * targetScale);
  }

  dispose(): void {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      (this.mesh.material as THREE.Material).dispose();
    }
    if (this.glowSprite) {
      this.scene.remove(this.glowSprite);
      (this.glowSprite.material as THREE.Material).dispose();
    }
  }
}
