import { ParticleSystem } from '../particles/ParticleSystem';
import { HandTracker } from '../interaction/HandTracker';
import { SceneManager } from '../core/SceneManager';
import { Toast } from './Toast';
import { Logger } from '../utils/Logger';
import { ImageImporter } from './ImageImporter';

export class UIManager {
  private particleSystem: ParticleSystem;
  private handTracker: HandTracker;
  private sceneManager: SceneManager;
  private toast: Toast;
  private logger = new Logger('UIManager');
  private imageImporter: ImageImporter;

  constructor(
    particleSystem: ParticleSystem,
    handTracker: HandTracker,
    sceneManager: SceneManager
  ) {
    this.particleSystem = particleSystem;
    this.handTracker = handTracker;
    this.sceneManager = sceneManager;
    this.toast = new Toast();
    this.imageImporter = new ImageImporter(this.toast);
  }

  init(): void {
    this.injectGlobalStyles();
    this.createControlPanel();
    this.createFullscreenButton();
    this.createTitle();

    // 初始化图片导入模块
    this.imageImporter.init();
    this.imageImporter.setOnImport((images) => {
      // 导入的图片直接创建粒子显示
      images.forEach((img) => this.particleSystem.addImage(img));
      this.toast.show(`已导入 ${images.length} 张图片，张开手后捏合可触发动效`, 'success');
    });

    this.logger.info('UI初始化完成');
  }

  private injectGlobalStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      :root {
        --color-primary: #1a472a;
        --color-primary-light: #2d5a3d;
        --color-accent: #c41e3a;
        --color-gold: #ffd700;
        --color-snow: #e8f4fc;
        --color-ice: #a8d8ea;
        --color-winter-blue: #1e3a5f;
        --color-bg-dark: rgba(10, 20, 35, 0.95);
        --color-bg-card: rgba(15, 30, 50, 0.95);
        --color-border: rgba(168, 216, 234, 0.15);
        --color-text: #ffffff;
        --color-text-secondary: rgba(232, 244, 252, 0.6);
        --radius-sm: 6px;
        --radius-md: 10px;
        --radius-lg: 14px;
        --radius-xl: 20px;
        --shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.2);
        --shadow-md: 0 4px 20px rgba(0, 0, 0, 0.3);
        --shadow-lg: 0 8px 40px rgba(0, 0, 0, 0.4);
        --shadow-glow: 0 0 20px rgba(255, 215, 0, 0.3);
        --transition-fast: 0.15s ease;
        --transition-normal: 0.25s ease;
      }

      .ui-button {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 18px;
        background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-light) 100%);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: var(--radius-md);
        color: var(--color-text);
        font-size: 14px;
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
        transition: all var(--transition-normal);
        box-shadow: var(--shadow-sm), inset 0 1px 0 rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(10px);
        position: relative;
        overflow: hidden;
      }

      .ui-button::before {
        content: '';
        position: absolute;
        top: 0;
        left: -100%;
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
        transition: left 0.5s ease;
      }

      .ui-button:hover::before {
        left: 100%;
      }

      .ui-button:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-md), var(--shadow-glow);
        background: linear-gradient(135deg, var(--color-primary-light) 0%, #3d6b4d 100%);
        border-color: var(--color-gold);
      }

      .ui-button:active { transform: translateY(0); }
      .ui-button.loading { pointer-events: none; opacity: 0.7; }

      .ui-icon-button {
        width: 48px;
        height: 48px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, var(--color-bg-card) 0%, rgba(20, 40, 60, 0.95) 100%);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        color: var(--color-snow);
        cursor: pointer;
        transition: all var(--transition-normal);
        box-shadow: var(--shadow-sm);
        position: relative;
      }

      .ui-icon-button:hover {
        transform: scale(1.05);
        box-shadow: var(--shadow-md), 0 0 15px rgba(168, 216, 234, 0.2);
        border-color: var(--color-ice);
      }

      .ui-icon-button .tooltip {
        position: absolute;
        right: calc(100% + 12px);
        top: 50%;
        transform: translateY(-50%);
        padding: 8px 14px;
        background: var(--color-bg-dark);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        font-size: 12px;
        white-space: nowrap;
        opacity: 0;
        visibility: hidden;
        transition: all var(--transition-fast);
      }

      .ui-icon-button:hover .tooltip { opacity: 1; visibility: visible; }

      .ui-panel {
        background: linear-gradient(135deg, var(--color-bg-dark) 0%, rgba(15, 25, 40, 0.98) 100%);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-xl);
        box-shadow: var(--shadow-lg), 0 0 80px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.05);
        backdrop-filter: blur(30px);
      }

      /* 雪花装饰动画 */
      @keyframes snowfall {
        0% { transform: translateY(-10px) rotate(0deg); opacity: 0; }
        10% { opacity: 1; }
        90% { opacity: 1; }
        100% { transform: translateY(100vh) rotate(360deg); opacity: 0; }
      }

      @keyframes twinkle {
        0%, 100% { opacity: 0.5; }
        50% { opacity: 1; }
      }

      @keyframes slideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes glow {
        0%, 100% { box-shadow: 0 0 5px var(--color-gold), 0 0 10px var(--color-gold); }
        50% { box-shadow: 0 0 10px var(--color-gold), 0 0 20px var(--color-gold), 0 0 30px var(--color-gold); }
      }
    `;
    document.head.appendChild(style);
  }

  private createTitle(): void {
    const title = document.createElement('div');
    title.style.cssText = `
      position: fixed;
      top: 24px;
      left: 50%;
      transform: translateX(-50%);
      text-align: center;
      z-index: 100;
      animation: slideUp 0.6s ease;
    `;
    title.innerHTML = `
      <h1 style="
        margin: 0;
        font-size: 32px;
        font-weight: 600;
        color: #fff;
        text-shadow: 0 2px 20px rgba(0, 0, 0, 0.5), 0 0 40px rgba(255, 215, 0, 0.3);
        letter-spacing: 3px;
        display: flex;
        align-items: center;
        gap: 12px;
      ">
        <span style="font-size: 36px; filter: drop-shadow(0 0 10px rgba(34, 197, 94, 0.5));">🎄</span>
        <span style="background: linear-gradient(180deg, #fff 0%, #a8d8ea 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">圣诞粒子树</span>
        <span style="font-size: 28px; animation: twinkle 2s ease-in-out infinite;">✨</span>
      </h1>
      <p style="
        margin: 10px 0 0;
        font-size: 13px;
        color: rgba(168, 216, 234, 0.7);
        letter-spacing: 2px;
      ">
        ❄️ 手势控制 · 实时交互 · 冬日魔法 ❄️
      </p>
    `;
    document.body.appendChild(title);
  }

  private createControlPanel(): void {
    const panel = document.createElement('div');
    panel.id = 'control-panel';
    panel.style.cssText = `
      position: fixed;
      top: 80px;
      right: 24px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      z-index: 100;
      animation: slideUp 0.5s ease 0.1s both;
    `;

    // 重置按钮 - 圣诞红色
    const resetBtn = this.createButton('重置粒子', this.getResetIcon(), 'christmas-red');
    resetBtn.addEventListener('click', () => {
      resetBtn.classList.add('loading');
      this.particleSystem.reset();
      setTimeout(() => {
        resetBtn.classList.remove('loading');
        this.toast.show('🎄 粒子已重置', 'success');
      }, 300);
    });
    panel.appendChild(resetBtn);

    // 图片管理按钮 - 冬日蓝色
    const importBtn = this.createButton('图片管理', this.getImageIcon(), 'winter-blue');
    importBtn.addEventListener('click', () => {
      this.imageImporter.open();
    });
    panel.appendChild(importBtn);

    document.body.appendChild(panel);
  }

  private createButton(
    text: string,
    iconSvg: string,
    theme: 'default' | 'christmas-red' | 'winter-blue' = 'default'
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'ui-button';

    const themes = {
      default: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-light) 100%)',
      'christmas-red': 'linear-gradient(135deg, #8b1538 0%, #c41e3a 100%)',
      'winter-blue': 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)',
    };

    btn.style.background = themes[theme];
    btn.innerHTML = `
      <span style="display: flex; align-items: center; justify-content: center; width: 20px; height: 20px;">${iconSvg}</span>
      <span>${text}</span>
    `;
    return btn;
  }

  private getResetIcon(): string {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>
    </svg>`;
  }

  private getImageIcon(): string {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
    </svg>`;
  }

  private createFullscreenButton(): void {
    const btn = document.createElement('button');
    btn.id = 'fullscreen-btn';
    btn.className = 'ui-icon-button';
    btn.style.cssText = `position: fixed; top: 24px; right: 24px; z-index: 100; animation: slideUp 0.5s ease 0.2s both;`;
    btn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
      </svg>
      <span class="tooltip">全屏模式</span>
    `;
    btn.addEventListener('click', () => {
      this.sceneManager.toggleFullscreen();
      this.toast.show(document.fullscreenElement ? '已退出全屏' : '已进入全屏', 'info');
    });
    document.body.appendChild(btn);
  }
}
