import { SceneManager } from './SceneManager';
import { ParticleSystem } from '../particles/ParticleSystem';
import { HandTracker } from '../interaction/HandTracker';
import { UIManager } from '../ui/UIManager';
import { AnimationManager } from './AnimationManager';
import { Logger } from '../utils/Logger';

export class App {
  private sceneManager!: SceneManager;
  private particleSystem!: ParticleSystem;
  private handTracker!: HandTracker;
  private uiManager!: UIManager;
  private animationManager!: AnimationManager;
  private logger = new Logger('App');
  private isRunning = false;
  private lastTime = 0;

  async init(): Promise<void> {
    this.logger.info('初始化应用...');

    try {
      // 初始化场景管理器
      this.sceneManager = new SceneManager();
      await this.sceneManager.init();

      // 初始化动画管理器
      this.animationManager = new AnimationManager();

      // 初始化粒子系统
      this.particleSystem = new ParticleSystem(
        this.sceneManager.scene,
        this.sceneManager.camera,
        this.animationManager
      );
      await this.particleSystem.init();

      // 初始化手势追踪
      this.handTracker = new HandTracker();
      await this.handTracker.init();
      this.setupHandGestures();

      // 初始化UI
      this.uiManager = new UIManager(
        this.particleSystem,
        this.handTracker,
        this.sceneManager
      );
      this.uiManager.init();

      // 开始渲染循环
      this.start();

      this.logger.info('应用初始化完成');
    } catch (error) {
      this.logger.error('应用初始化失败', error);
      this.showErrorMessage();
    }
  }

  private setupHandGestures(): void {
    let lastPinchTime = 0;
    
    this.handTracker.onGesture((gesture, params) => {
      // 实时响应：直接传递张开度
      this.particleSystem.setOpenness(params.openness);
      
      switch (gesture) {
        case 'fist':
          this.particleSystem.formTree(params.openness);
          break;
        case 'open':
          this.particleSystem.scatter(params.openness);
          break;
        case 'pinch':
          // 捏合防抖：500ms内只触发一次
          const now = performance.now();
          if (params.isPinching && now - lastPinchTime > 500) {
            lastPinchTime = now;
            this.particleSystem.captureImage();
          }
          break;
      }
    });
  }

  private start(): void {
    this.isRunning = true;
    this.lastTime = performance.now();
    this.animate();
  }

  private animate = (): void => {
    if (!this.isRunning) return;

    requestAnimationFrame(this.animate);

    const currentTime = performance.now();
    const delta = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;

    // 更新动画
    this.animationManager.update(delta);

    // 更新粒子系统
    this.particleSystem.update(delta);

    // 渲染场景
    this.sceneManager.render();
  };

  private showErrorMessage(): void {
    const container = document.getElementById('app');
    if (container) {
      container.innerHTML = `
        <div style="
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #fff;
          text-align: center;
          padding: 24px;
        ">
          <div style="font-size: 48px; margin-bottom: 16px;">⚠️</div>
          <h2 style="margin-bottom: 8px;">初始化失败</h2>
          <p style="color: #a0a0a0;">请确保浏览器支持WebGL 2.0并允许摄像头访问</p>
        </div>
      `;
    }
  }
}
