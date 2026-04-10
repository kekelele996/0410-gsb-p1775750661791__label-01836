/**
 * 性能监控器
 * 用于测量帧率和帧时间，确保达到60fps目标
 * 包含自动性能调节机制
 */

export interface PerformanceCallback {
  onLowPerformance: () => void;
  onNormalPerformance: () => void;
}

export class PerformanceMonitor {
  private frameCount = 0;
  private lastTime = performance.now();
  private fps = 60;
  private frameTime = 16.67;
  private frameTimes: number[] = [];
  private readonly SAMPLE_SIZE = 60;
  
  private frameStart = 0;
  private cpuTime = 0;
  private cpuTimes: number[] = [];
  private cpuPercent = 0;

  private uiElement: HTMLDivElement | null = null;
  private showUI = true;
  
  // 性能阈值
  private readonly TARGET_FPS = 60;
  private readonly MIN_FPS = 30; // 降低阈值，FPS低于30才降级
  private readonly MAX_CPU_PERCENT = 60; // 提高CPU阈值到60%
  
  // 性能状态
  private isLowPerformance = false;
  private lowPerformanceFrames = 0;
  private readonly LOW_PERF_THRESHOLD = 60; // 连续60帧低性能才触发（约1秒）
  
  // 回调
  private callbacks: PerformanceCallback | null = null;

  constructor(showUI = true) {
    this.showUI = showUI;
    if (showUI) {
      this.createUI();
    }
  }

  setCallbacks(callbacks: PerformanceCallback): void {
    this.callbacks = callbacks;
  }

  private createUI(): void {
    this.uiElement = document.createElement('div');
    this.uiElement.id = 'performance-monitor';
    this.uiElement.style.cssText = `
      position: fixed;
      top: 24px;
      left: 24px;
      background: linear-gradient(135deg, rgba(15, 15, 20, 0.9) 0%, rgba(25, 25, 35, 0.9) 100%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 10px 16px;
      font-family: 'SF Mono', Monaco, monospace;
      font-size: 11px;
      color: #fff;
      z-index: 1000;
      display: flex;
      gap: 16px;
      backdrop-filter: blur(10px);
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
    `;
    this.uiElement.innerHTML = `
      <div>
        <span style="color: rgba(255,255,255,0.5);">FPS</span>
        <span id="perf-fps" style="margin-left: 6px; color: #22c55e; font-weight: 600;">60</span>
      </div>
      <div>
        <span style="color: rgba(255,255,255,0.5);">Frame</span>
        <span id="perf-frame" style="margin-left: 6px; color: #ffd700;">16.7ms</span>
      </div>
      <div>
        <span style="color: rgba(255,255,255,0.5);">CPU</span>
        <span id="perf-cpu" style="margin-left: 6px; color: #60a5fa;">0%</span>
      </div>
      <div id="perf-status" style="display: none;">
        <span style="color: #ef4444;">⚠️ 降级</span>
      </div>
    `;
    document.body.appendChild(this.uiElement);
  }

  begin(): void {
    this.frameStart = performance.now();
  }

  end(): void {
    const now = performance.now();
    const frameTime = now - this.frameStart;
    
    this.frameTimes.push(frameTime);
    if (this.frameTimes.length > this.SAMPLE_SIZE) {
      this.frameTimes.shift();
    }

    this.cpuTimes.push(frameTime);
    if (this.cpuTimes.length > this.SAMPLE_SIZE) {
      this.cpuTimes.shift();
    }

    this.frameCount++;
    
    // 每秒更新一次统计
    if (now - this.lastTime >= 1000) {
      this.fps = Math.round(this.frameCount * 1000 / (now - this.lastTime));
      this.frameTime = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.cpuTime = this.cpuTimes.reduce((a, b) => a + b, 0) / this.cpuTimes.length;
      this.cpuPercent = Math.min(100, Math.round((this.cpuTime / 16.67) * 100));
      
      this.frameCount = 0;
      this.lastTime = now;
      
      this.checkPerformance();
      this.updateUI();
    }
  }

  /**
   * 检查性能并触发自动调节
   * 只有当FPS持续低于30且CPU高于60%时才降级
   */
  private checkPerformance(): void {
    // 只有同时满足：FPS低 AND CPU高 才认为是真正的性能问题
    const isCurrentlyLow = this.fps < this.MIN_FPS && this.cpuPercent > this.MAX_CPU_PERCENT;
    
    if (isCurrentlyLow) {
      this.lowPerformanceFrames++;
      
      if (this.lowPerformanceFrames >= this.LOW_PERF_THRESHOLD && !this.isLowPerformance) {
        this.isLowPerformance = true;
        this.callbacks?.onLowPerformance();
        console.warn(`[PerformanceMonitor] 性能降级: FPS=${this.fps}, CPU=${this.cpuPercent}%`);
      }
    } else {
      // 快速恢复
      this.lowPerformanceFrames = Math.max(0, this.lowPerformanceFrames - 2);
      
      if (this.lowPerformanceFrames === 0 && this.isLowPerformance) {
        this.isLowPerformance = false;
        this.callbacks?.onNormalPerformance();
        console.info('[PerformanceMonitor] 性能恢复正常');
      }
    }
  }

  private updateUI(): void {
    if (!this.uiElement) return;

    const fpsEl = document.getElementById('perf-fps');
    const frameEl = document.getElementById('perf-frame');
    const cpuEl = document.getElementById('perf-cpu');
    const statusEl = document.getElementById('perf-status');

    if (fpsEl) {
      fpsEl.textContent = String(this.fps);
      if (this.fps >= 55) {
        fpsEl.style.color = '#22c55e';
      } else if (this.fps >= 30) {
        fpsEl.style.color = '#ffd700';
      } else {
        fpsEl.style.color = '#ef4444';
      }
    }

    if (frameEl) {
      frameEl.textContent = `${this.frameTime.toFixed(1)}ms`;
    }

    if (cpuEl) {
      cpuEl.textContent = `${this.cpuPercent}%`;
      
      if (this.cpuPercent <= this.MAX_CPU_PERCENT) {
        cpuEl.style.color = '#22c55e';
      } else if (this.cpuPercent <= 70) {
        cpuEl.style.color = '#ffd700';
      } else {
        cpuEl.style.color = '#ef4444';
      }
    }

    if (statusEl) {
      statusEl.style.display = this.isLowPerformance ? 'block' : 'none';
    }
  }

  getStats(): { fps: number; frameTime: number } {
    return {
      fps: this.fps,
      frameTime: this.frameTime
    };
  }

  getFPS(): number {
    return this.fps;
  }

  getCPUPercent(): number {
    return this.cpuPercent;
  }

  isInLowPerformanceMode(): boolean {
    return this.isLowPerformance;
  }
}
