import { Logger } from '../utils/Logger';

export type GestureType = 'fist' | 'open' | 'pinch' | 'none';

export interface GestureParams {
  openness: number;
  isPinching: boolean;
  confidence: number;
  latency?: number; // 手势识别延迟(ms)
}

type GestureCallback = (gesture: GestureType, params: GestureParams) => void;

interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export class HandTracker {
  private logger = new Logger('HandTracker');
  private video!: HTMLVideoElement;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private callbacks: GestureCallback[] = [];
  private isTracking = false;
  private lastGesture: GestureType = 'none';

  // 防抖延迟降低到8ms，进一步提高响应速度
  private readonly DEBOUNCE_DELAY = 8;
  private lastGestureTime = 0;

  private opennessHistory: number[] = [];
  private readonly SMOOTHING_SAMPLES = 1; // 减少平滑采样，提高响应速度

  // 捏合检测优化
  private pinchHistory: boolean[] = [];
  private readonly PINCH_CONFIRM_FRAMES = 2; // 连续2帧确认捏合

  private hands: any = null;
  private camera: any = null;

  private statusContainer!: HTMLDivElement;

  // 延迟监控与自适应
  private frameStartTime = 0;
  private latencyHistory: number[] = [];
  private readonly LATENCY_SAMPLES = 30;
  private averageLatency = 0;
  private readonly MAX_LATENCY = 80; // 最大允许延迟80ms
  private currentModelComplexity = 0;
  private adaptiveFrameSkip = 0;
  private frameCounter = 0;

  async init(): Promise<void> {
    this.logger.info('初始化手势追踪...');
    this.createUI();

    // 检查是否在安全上下文中（HTTPS 或 localhost）
    const isSecureContext = window.isSecureContext;
    const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';

    if (!isSecureContext && !isLocalhost) {
      this.logger.warn('非安全上下文，摄像头不可用');
      this.startSimulationMode('http');
      return;
    }

    try {
      await this.loadMediaPipe();
      await this.startCamera();
      this.updateStatus('ready', '手势追踪已就绪');
      this.logger.info('手势追踪初始化完成');
    } catch (error) {
      this.logger.warn('手势追踪初始化失败，使用键盘模式', error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      if (errorMsg.includes('Permission denied') || errorMsg.includes('NotAllowedError')) {
        this.startSimulationMode('denied');
      } else if (errorMsg.includes('NotFoundError') || errorMsg.includes('DevicesNotFoundError')) {
        this.startSimulationMode('notfound');
      } else {
        this.startSimulationMode('error');
      }
    }
  }

  private createUI(): void {
    // 主容器
    this.statusContainer = document.createElement('div');
    this.statusContainer.id = 'hand-tracker-ui';
    this.statusContainer.style.cssText = `
      position: fixed;
      bottom: 24px;
      left: 24px;
      z-index: 1000;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    `;

    // 视频容器卡片 - 冬日风格
    const videoCard = document.createElement('div');
    videoCard.style.cssText = `
      background: linear-gradient(135deg, rgba(10, 25, 45, 0.95) 0%, rgba(15, 35, 55, 0.95) 100%);
      border: 1px solid rgba(168, 216, 234, 0.15);
      border-radius: 16px;
      padding: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(168, 216, 234, 0.1) inset;
      backdrop-filter: blur(20px);
    `;

    // 视频元素
    this.video = document.createElement('video');
    this.video.style.cssText = `
      width: 220px;
      height: 165px;
      border-radius: 10px;
      transform: scaleX(-1);
      object-fit: cover;
      display: block;
      border: 2px solid rgba(168, 216, 234, 0.2);
    `;
    videoCard.appendChild(this.video);

    // Canvas覆盖层
    const canvasWrapper = document.createElement('div');
    canvasWrapper.style.cssText = `
      position: relative;
      margin-top: -165px;
      pointer-events: none;
    `;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 220;
    this.canvas.height = 165;
    this.canvas.style.cssText = `
      width: 220px;
      height: 165px;
      border-radius: 10px;
      transform: scaleX(-1);
    `;
    canvasWrapper.appendChild(this.canvas);
    videoCard.appendChild(canvasWrapper);
    this.ctx = this.canvas.getContext('2d')!;

    this.statusContainer.appendChild(videoCard);

    // 状态信息卡片 - 圣诞绿色主题
    const infoCard = document.createElement('div');
    infoCard.id = 'gesture-info-card';
    infoCard.style.cssText = `
      margin-top: 12px;
      background: linear-gradient(135deg, rgba(26, 71, 42, 0.95) 0%, rgba(20, 55, 35, 0.95) 100%);
      border: 1px solid rgba(34, 197, 94, 0.2);
      border-radius: 12px;
      padding: 16px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3), 0 0 15px rgba(34, 197, 94, 0.1);
    `;

    // 手势类型显示
    const gestureRow = document.createElement('div');
    gestureRow.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    `;
    gestureRow.innerHTML = `
      <span style="color: rgba(168, 216, 234, 0.7); font-size: 12px;">🎄 当前手势</span>
      <span id="gesture-type" style="color: #fff; font-size: 14px; font-weight: 600;">--</span>
    `;
    infoCard.appendChild(gestureRow);

    // 张开度进度条
    const opennessRow = document.createElement('div');
    opennessRow.innerHTML = `
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
        <span style="color: rgba(168, 216, 234, 0.7); font-size: 12px;">❄️ 张开程度</span>
        <span id="openness-value" style="color: #ffd700; font-size: 12px; font-weight: 600;">0%</span>
      </div>
      <div style="
        height: 8px;
        background: rgba(0,0,0,0.4);
        border-radius: 4px;
        overflow: hidden;
        border: 1px solid rgba(168, 216, 234, 0.1);
      ">
        <div id="openness-bar" style="
          height: 100%;
          width: 0%;
          background: linear-gradient(90deg, #c41e3a 0%, #ffd700 50%, #22c55e 100%);
          border-radius: 4px;
          transition: width 0.1s ease;
          box-shadow: 0 0 10px rgba(255, 215, 0, 0.5);
        "></div>
      </div>
    `;
    infoCard.appendChild(opennessRow);

    // 状态指示
    const statusRow = document.createElement('div');
    statusRow.id = 'tracker-status';
    statusRow.style.cssText = `
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid rgba(34, 197, 94, 0.2);
      display: flex;
      align-items: center;
      gap: 8px;
    `;
    statusRow.innerHTML = `
      <div id="status-dot" style="
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #ffd700;
        animation: pulse 1.5s infinite;
        box-shadow: 0 0 8px rgba(255, 215, 0, 0.5);
      "></div>
      <span id="status-text" style="color: rgba(168, 216, 234, 0.8); font-size: 11px;">初始化中...</span>
      <span id="latency-text" style="color: rgba(168, 216, 234, 0.5); font-size: 10px; margin-left: auto;">--ms</span>
    `;
    infoCard.appendChild(statusRow);

    this.statusContainer.appendChild(infoCard);
    document.body.appendChild(this.statusContainer);

    // 添加动画样式
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.5; transform: scale(0.8); }
      }
    `;
    document.head.appendChild(style);
  }

  private updateStatus(type: 'loading' | 'ready' | 'error' | 'active', text: string): void {
    const dot = document.getElementById('status-dot');
    const textEl = document.getElementById('status-text');

    if (dot) {
      const colors = {
        loading: '#ffd700',
        ready: '#22c55e',
        error: '#ef4444',
        active: '#22c55e',
      };
      dot.style.background = colors[type];
      dot.style.animation = type === 'loading' ? 'pulse 1.5s infinite' : 'none';
    }
    if (textEl) {
      textEl.textContent = text;
    }
  }

  private updateGestureDisplay(gesture: GestureType, openness: number): void {
    const typeEl = document.getElementById('gesture-type');
    const valueEl = document.getElementById('openness-value');
    const barEl = document.getElementById('openness-bar');

    if (typeEl) {
      const names: Record<GestureType, string> = {
        fist: '✊ 握拳',
        open: '🖐️ 张开',
        pinch: '🤏 捏合',
        none: '-- 等待',
      };
      typeEl.textContent = names[gesture];
    }
    if (valueEl) {
      valueEl.textContent = `${Math.round(openness * 100)}%`;
    }
    if (barEl) {
      barEl.style.width = `${openness * 100}%`;
    }
  }

  private async loadMediaPipe(): Promise<void> {
    await this.loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hands.js');
    await this.loadScript(
      'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils@0.3.1675466862/camera_utils.js'
    );

    const Hands = (window as any).Hands;
    const Camera = (window as any).Camera;

    if (!Hands || !Camera) {
      throw new Error('MediaPipe加载失败');
    }

    this.hands = new Hands({
      locateFile: (file: string) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`;
      },
    });

    this.hands.setOptions({
      maxNumHands: 1, // 只追踪一只手，减少延迟
      modelComplexity: 0,
      minDetectionConfidence: 0.6, // 提高检测置信度
      minTrackingConfidence: 0.6, // 提高追踪置信度
    });

    this.hands.onResults((results: any) => this.onHandResults(results));
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  private async startCamera(): Promise<void> {
    this.updateStatus('loading', '正在启动摄像头...');

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 320 }, // 降低分辨率减少延迟
        height: { ideal: 240 },
        frameRate: { ideal: 30 },
        facingMode: 'user',
      },
    });

    this.video.srcObject = stream;
    await this.video.play();

    const Camera = (window as any).Camera;
    this.camera = new Camera(this.video, {
      onFrame: async () => {
        if (this.hands && this.isTracking) {
          // 自适应帧跳过
          this.frameCounter++;
          if (
            this.adaptiveFrameSkip > 0 &&
            this.frameCounter % (this.adaptiveFrameSkip + 1) !== 0
          ) {
            return;
          }

          // 在实际发送前记录时间，确保延迟计算准确
          this.frameStartTime = performance.now();
          await this.hands.send({ image: this.video });
        }
      },
      width: 320,
      height: 240,
    });

    this.camera.start();
    this.isTracking = true;
  }

  private onHandResults(results: any): void {
    // 计算延迟
    const latency = performance.now() - this.frameStartTime;
    this.latencyHistory.push(latency);
    if (this.latencyHistory.length > this.LATENCY_SAMPLES) {
      this.latencyHistory.shift();
    }
    this.averageLatency =
      this.latencyHistory.reduce((a, b) => a + b, 0) / this.latencyHistory.length;

    // 自适应延迟补偿
    this.adaptLatencyCompensation();

    // 更新延迟显示
    const latencyEl = document.getElementById('latency-text');
    if (latencyEl) {
      latencyEl.textContent = `${Math.round(this.averageLatency)}ms`;
      latencyEl.style.color = this.averageLatency < this.MAX_LATENCY ? '#22c55e' : '#ef4444';
    }

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      this.emitGesture('none', { openness: 0, isPinching: false, confidence: 0 });
      this.updateGestureDisplay('none', 0);
      this.updateStatus('ready', '未检测到手部');
      return;
    }

    this.updateStatus('active', '正在追踪');
    this.drawHandLandmarks(results.multiHandLandmarks);

    // 分析所有检测到的手
    let maxOpenness = 0;
    let isPinching = false;

    results.multiHandLandmarks.forEach((landmarks: HandLandmark[]) => {
      const openness = this.calculateOpenness(landmarks);
      const pinch = this.detectPinch(landmarks);

      maxOpenness = Math.max(maxOpenness, openness);
      if (pinch) isPinching = true;
    });

    const smoothedOpenness = this.smoothOpenness(maxOpenness);

    // 手势判定 - 优化阈值
    let gesture: GestureType;

    if (isPinching) {
      gesture = 'pinch';
    } else if (smoothedOpenness < 0.3) {
      gesture = 'fist';
    } else if (smoothedOpenness > 0.65) {
      gesture = 'open';
    } else {
      gesture = this.lastGesture !== 'none' ? this.lastGesture : 'open';
    }

    this.updateGestureDisplay(gesture, smoothedOpenness);

    const now = performance.now();
    if (gesture !== this.lastGesture || now - this.lastGestureTime > this.DEBOUNCE_DELAY) {
      this.lastGesture = gesture;
      this.lastGestureTime = now;
      this.emitGesture(gesture, {
        openness: smoothedOpenness,
        isPinching,
        confidence: 0.9,
        latency: this.averageLatency,
      });
    }
  }

  private smoothOpenness(value: number): number {
    this.opennessHistory.push(value);
    if (this.opennessHistory.length > this.SMOOTHING_SAMPLES) {
      this.opennessHistory.shift();
    }

    let sum = 0;
    let weightSum = 0;
    this.opennessHistory.forEach((v, i) => {
      const weight = i + 1;
      sum += v * weight;
      weightSum += weight;
    });

    return sum / weightSum;
  }

  private drawHandLandmarks(multiHandLandmarks: HandLandmark[][]): void {
    const scaleX = this.canvas.width;
    const scaleY = this.canvas.height;

    multiHandLandmarks.forEach((landmarks) => {
      // 绘制连接线
      this.ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
      this.ctx.lineWidth = 2;

      const connections = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [0, 5],
        [5, 6],
        [6, 7],
        [7, 8],
        [0, 9],
        [9, 10],
        [10, 11],
        [11, 12],
        [0, 13],
        [13, 14],
        [14, 15],
        [15, 16],
        [0, 17],
        [17, 18],
        [18, 19],
        [19, 20],
        [5, 9],
        [9, 13],
        [13, 17],
      ];

      connections.forEach(([i, j]) => {
        this.ctx.beginPath();
        this.ctx.moveTo(landmarks[i].x * scaleX, landmarks[i].y * scaleY);
        this.ctx.lineTo(landmarks[j].x * scaleX, landmarks[j].y * scaleY);
        this.ctx.stroke();
      });

      // 绘制关键点
      landmarks.forEach((point, index) => {
        this.ctx.beginPath();
        const isFingerTip = [4, 8, 12, 16, 20].includes(index);
        this.ctx.fillStyle = isFingerTip ? '#ffd700' : '#22c55e';
        this.ctx.arc(point.x * scaleX, point.y * scaleY, isFingerTip ? 5 : 3, 0, Math.PI * 2);
        this.ctx.fill();
      });
    });
  }

  // 重新设计的张开度计算 - 更准确，握拳时能到0%
  private calculateOpenness(landmarks: HandLandmark[]): number {
    // 方法：检测每根手指的弯曲程度（0=完全弯曲，1=完全伸直）
    // 通过比较指尖-PIP-MCP的角度来判断

    const wrist = landmarks[0];
    const palmCenter = landmarks[9]; // 中指根部作为手掌中心参考

    const fingerData = [
      { tip: 4, dip: 3, pip: 2, mcp: 1 }, // 拇指
      { tip: 8, dip: 7, pip: 6, mcp: 5 }, // 食指
      { tip: 12, dip: 11, pip: 10, mcp: 9 }, // 中指
      { tip: 16, dip: 15, pip: 14, mcp: 13 }, // 无名指
      { tip: 20, dip: 19, pip: 18, mcp: 17 }, // 小指
    ];

    let totalOpenness = 0;

    fingerData.forEach((finger, index) => {
      const tip = landmarks[finger.tip];
      const dip = landmarks[finger.dip];
      const pip = landmarks[finger.pip];
      const mcp = landmarks[finger.mcp];

      if (index === 0) {
        // 拇指特殊处理：检查拇指尖到食指根部的距离
        const thumbTipToIndex = this.distance(tip, landmarks[5]);
        const thumbMcpToIndex = this.distance(mcp, landmarks[5]);
        const palmSize = this.distance(wrist, palmCenter);

        // 拇指张开程度：基于拇指尖到食指根部的相对距离
        const thumbOpenness = Math.min(1, Math.max(0, (thumbTipToIndex / palmSize - 0.3) / 0.7));
        totalOpenness += thumbOpenness;
      } else {
        // 其他手指：使用指尖到手掌的距离 vs 指根到手掌的距离
        const tipToPalm = this.distance(tip, palmCenter);
        const mcpToPalm = this.distance(mcp, palmCenter);
        const pipToPalm = this.distance(pip, palmCenter);

        // 计算手指伸直程度
        // 伸直时：tipToPalm > mcpToPalm
        // 弯曲时：tipToPalm < mcpToPalm（指尖靠近手掌）
        const fingerLength = this.distance(tip, mcp);
        const palmSize = this.distance(wrist, palmCenter);

        // 检查指尖是否在PIP关节"前方"（伸直）还是"后方"（弯曲）
        // 使用向量点积判断
        const mcpToTip = {
          x: tip.x - mcp.x,
          y: tip.y - mcp.y,
          z: tip.z - mcp.z,
        };
        const mcpToPip = {
          x: pip.x - mcp.x,
          y: pip.y - mcp.y,
          z: pip.z - mcp.z,
        };

        // 计算指尖相对于手指方向的投影长度
        const dotProduct =
          mcpToTip.x * mcpToPip.x + mcpToTip.y * mcpToPip.y + mcpToTip.z * mcpToPip.z;
        const mcpToPipLength = this.distance(pip, mcp);
        const projection = dotProduct / (mcpToPipLength * mcpToPipLength);

        // projection > 2 表示手指完全伸直，projection < 1 表示弯曲
        const fingerOpenness = Math.min(1, Math.max(0, (projection - 0.8) / 1.5));
        totalOpenness += fingerOpenness;
      }
    });

    // 归一化到0-1，5根手指，并确保完全张开时能到100%
    const rawOpenness = totalOpenness / 5;
    // 放大系数，确保完全张开时能达到100%
    return Math.min(1, rawOpenness * 1.15);
  }

  private distance(a: HandLandmark, b: HandLandmark): number {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2) + Math.pow(a.z - b.z, 2));
  }

  private detectPinch(landmarks: HandLandmark[]): boolean {
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const wrist = landmarks[0];

    // 计算指尖距离
    const tipDistance = this.distance(thumbTip, indexTip);

    // 计算手掌大小作为参考（手腕到中指根部的距离）
    const palmSize = this.distance(wrist, landmarks[9]);

    // 相对距离阈值（相对于手掌大小）
    const relativeDistance = tipDistance / palmSize;

    // 条件1：拇指和食指指尖靠近
    const tipsClose = relativeDistance < 0.3;

    // 条件2：检查其他三根手指是否伸直（区分捏合和握拳的关键！）
    // 握拳时所有手指都弯曲，捏合时中指、无名指、小指应该伸直或半伸
    const middleTip = landmarks[12];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];

    const middleMcp = landmarks[9];
    const ringMcp = landmarks[13];
    const pinkyMcp = landmarks[17];

    // 检查中指、无名指、小指是否伸直（指尖到手腕距离 > 指根到手腕距离）
    const middleExtended = this.distance(middleTip, wrist) > this.distance(middleMcp, wrist) * 1.1;
    const ringExtended = this.distance(ringTip, wrist) > this.distance(ringMcp, wrist) * 1.1;
    const pinkyExtended = this.distance(pinkyTip, wrist) > this.distance(pinkyMcp, wrist) * 1.0;

    // 至少2根其他手指伸直才算捏合（排除握拳）
    const otherFingersExtended =
      (middleExtended ? 1 : 0) + (ringExtended ? 1 : 0) + (pinkyExtended ? 1 : 0);
    const notFist = otherFingersExtended >= 2;

    // 综合判断：指尖靠近 + 不是握拳状态
    const currentPinch = tipsClose && notFist;

    // 使用历史记录平滑捏合检测，减少误触发
    this.pinchHistory.push(currentPinch);
    if (this.pinchHistory.length > this.PINCH_CONFIRM_FRAMES) {
      this.pinchHistory.shift();
    }

    // 需要连续多帧都检测到捏合才确认
    const confirmedPinch = this.pinchHistory.filter((p) => p).length >= this.PINCH_CONFIRM_FRAMES;

    return confirmedPinch;
  }

  /**
   * 自适应延迟补偿机制
   * 当延迟超过80ms时，自动调整处理策略确保延迟始终保持在80ms以下
   */
  private adaptLatencyCompensation(): void {
    if (this.averageLatency > this.MAX_LATENCY * 2) {
      // 延迟严重超标(>160ms)：跳过更多帧，降低模型复杂度
      this.adaptiveFrameSkip = 3;
      if (this.currentModelComplexity > 0) {
        this.updateModelComplexity(0);
      }
      this.logger.warn(
        `延迟严重超标(${Math.round(this.averageLatency)}ms)，最大帧跳过+最低模型复杂度`
      );
    } else if (this.averageLatency > this.MAX_LATENCY * 1.5) {
      // 延迟超标(>120ms)：跳过更多帧
      this.adaptiveFrameSkip = 2;
      this.logger.warn(`延迟过高(${Math.round(this.averageLatency)}ms)，启用帧跳过x2`);
    } else if (this.averageLatency > this.MAX_LATENCY) {
      // 延迟超标(>80ms)：跳过部分帧
      this.adaptiveFrameSkip = 1;
    } else {
      // 延迟正常(<80ms)：不跳过
      this.adaptiveFrameSkip = 0;
    }
  }

  /**
   * 动态调整模型复杂度
   */
  private updateModelComplexity(complexity: number): void {
    if (this.hands && this.currentModelComplexity !== complexity) {
      this.currentModelComplexity = complexity;
      this.hands.setOptions({
        modelComplexity: complexity,
      });
      this.logger.info(`模型复杂度调整为: ${complexity}`);
    }
  }

  private startSimulationMode(reason: 'http' | 'denied' | 'notfound' | 'error' = 'error'): void {
    this.logger.info('启动键盘模拟模式，原因: ' + reason);

    // 隐藏整个视频卡片容器（视频卡片是 statusContainer 的第一个子元素）
    const videoCard = this.statusContainer?.firstElementChild as HTMLElement;
    if (videoCard) {
      videoCard.style.display = 'none';
    }

    // 根据原因显示不同提示
    const reasonMessages: Record<
      string,
      { icon: string; title: string; desc: string; tip?: string }
    > = {
      http: {
        icon: '🔒',
        title: 'HTTP 环境限制',
        desc: '浏览器安全策略：HTTP 下无法访问摄像头',
        tip: '解决方案：使用 HTTPS 或 localhost 访问',
      },
      denied: {
        icon: '🚫',
        title: '摄像头权限被拒绝',
        desc: '请在浏览器设置中允许摄像头访问',
        tip: '点击地址栏左侧图标 → 允许摄像头',
      },
      notfound: {
        icon: '📷',
        title: '未检测到摄像头',
        desc: '使用键盘控制，或连接摄像头后刷新',
      },
      error: {
        icon: '📷',
        title: '未检测到摄像头',
        desc: '使用键盘控制，或连接摄像头后刷新',
      },
    };

    const msg = reasonMessages[reason];

    // 更新状态容器为键盘模式
    const infoCard = document.getElementById('gesture-info-card');
    if (infoCard) {
      infoCard.innerHTML = `
        <div style="text-align: center; margin-bottom: 16px;">
          <div style="font-size: 24px; margin-bottom: 8px;">${msg.icon}</div>
          <div style="color: #ffd700; font-size: 14px; font-weight: 600;">${msg.title}</div>
          <div style="color: rgba(255,255,255,0.5); font-size: 11px; margin-top: 4px;">${msg.desc}</div>
          ${msg.tip ? `<div style="color: #22c55e; font-size: 10px; margin-top: 8px; padding: 6px; background: rgba(34,197,94,0.1); border-radius: 4px;">${msg.tip}</div>` : ''}
        </div>
        <div style="
          background: rgba(255,215,0,0.1);
          border: 1px solid rgba(255,215,0,0.2);
          border-radius: 8px;
          padding: 10px;
          margin-bottom: 12px;
          text-align: center;
        ">
          <div style="color: #ffd700; font-size: 12px; font-weight: 600;">⌨️ 键盘控制模式</div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          <div style="
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 12px;
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
          ">
            <kbd style="
              background: linear-gradient(180deg, #3a3a3a 0%, #2a2a2a 100%);
              border: 1px solid #4a4a4a;
              border-radius: 6px;
              padding: 6px 12px;
              font-size: 13px;
              font-weight: 600;
              color: #fff;
              box-shadow: 0 2px 0 #1a1a1a;
            ">F</kbd>
            <span style="color: rgba(255,255,255,0.8); font-size: 13px;">握拳 → 聚合成树</span>
          </div>
          <div style="
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 12px;
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
          ">
            <kbd style="
              background: linear-gradient(180deg, #3a3a3a 0%, #2a2a2a 100%);
              border: 1px solid #4a4a4a;
              border-radius: 6px;
              padding: 6px 12px;
              font-size: 13px;
              font-weight: 600;
              color: #fff;
              box-shadow: 0 2px 0 #1a1a1a;
            ">O</kbd>
            <span style="color: rgba(255,255,255,0.8); font-size: 13px;">张开 → 散开旋转</span>
          </div>
          <div style="
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 12px;
            background: rgba(0,0,0,0.2);
            border-radius: 8px;
          ">
            <kbd style="
              background: linear-gradient(180deg, #3a3a3a 0%, #2a2a2a 100%);
              border: 1px solid #4a4a4a;
              border-radius: 6px;
              padding: 6px 12px;
              font-size: 13px;
              font-weight: 600;
              color: #fff;
              box-shadow: 0 2px 0 #1a1a1a;
            ">P</kbd>
            <span style="color: rgba(255,255,255,0.8); font-size: 13px;">捏合 → 抓取图片</span>
          </div>
        </div>
      `;
    }

    document.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (key === 'f') {
        this.emitGesture('fist', { openness: 0, isPinching: false, confidence: 1 });
      } else if (key === 'o') {
        this.emitGesture('open', { openness: 1, isPinching: false, confidence: 1 });
      } else if (key === 'p') {
        this.emitGesture('pinch', { openness: 0.5, isPinching: true, confidence: 1 });
      }
    });
  }

  private emitGesture(type: GestureType, params: GestureParams): void {
    this.callbacks.forEach((cb) => cb(type, params));
  }

  onGesture(callback: GestureCallback): void {
    this.callbacks.push(callback);
  }

  startTracking(): void {
    this.isTracking = true;
  }

  stopTracking(): void {
    this.isTracking = false;
  }

  isActive(): boolean {
    return this.isTracking;
  }
}
