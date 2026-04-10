import * as THREE from 'three';
import { Logger } from '../utils/Logger';

export class SceneManager {
  public scene!: THREE.Scene;
  public camera!: THREE.PerspectiveCamera;
  public renderer!: THREE.WebGLRenderer;
  private container!: HTMLElement;
  private logger = new Logger('SceneManager');

  // 相机控制
  private isDragging = false;
  private previousMousePosition = { x: 0, y: 0 };
  private cameraRotation = { x: 0, y: 0 };
  private cameraDistance = 12; // 拉近相机
  private targetRotation = { x: 0, y: 0 };

  async init(): Promise<void> {
    this.logger.info('初始化场景...');

    this.container = document.getElementById('canvas-container')!;
    
    // 创建场景
    this.scene = new THREE.Scene();
    
    // 创建渐变星空背景
    this.createGradientBackground();
    
    // 添加星星
    this.createStars();
    
    // 雾效果（深蓝色调）
    this.scene.fog = new THREE.Fog(0x0a1628, 25, 60);

    // 创建相机
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    this.updateCameraPosition();

    // 创建渲染器 (WebGL 2.0 with fallback)
    const canvas = document.createElement('canvas');
    let context = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });

    // WebGL 2.0 降级方案
    let isWebGL2 = true;
    if (!context) {
      this.logger.warn('WebGL 2.0 不支持，降级到 WebGL 1.0');
      context = canvas.getContext('webgl', {
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      }) as WebGL2RenderingContext;
      isWebGL2 = false;
    }

    if (!context) {
      throw new Error('WebGL 不支持');
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context,
      antialias: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.appendChild(this.renderer.domElement);

    // 添加灯光
    this.setupLights();

    // 添加地面网格
    this.addGroundGrid();

    // 事件监听
    this.setupEventListeners();

    this.logger.info('场景初始化完成');
  }

  private setupLights(): void {
    // 环境光 - 冷色调
    const ambientLight = new THREE.AmbientLight(0x4466aa, 0.4);
    this.scene.add(ambientLight);

    // 主光源 - 月光效果
    const mainLight = new THREE.DirectionalLight(0xaaccff, 0.8);
    mainLight.position.set(10, 20, 10);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.camera.near = 0.5;
    mainLight.shadow.camera.far = 50;
    this.scene.add(mainLight);

    // 补光 - 冷蓝色
    const fillLight = new THREE.DirectionalLight(0x6688cc, 0.3);
    fillLight.position.set(-10, 10, -10);
    this.scene.add(fillLight);

    // 雪地反光
    const snowReflect = new THREE.DirectionalLight(0xddeeff, 0.2);
    snowReflect.position.set(0, -5, 0);
    this.scene.add(snowReflect);

    // 圣诞氛围点光源
    const redLight = new THREE.PointLight(0xff3333, 0.6, 15);
    redLight.position.set(-4, 3, 4);
    this.scene.add(redLight);

    const greenLight = new THREE.PointLight(0x33ff66, 0.5, 15);
    greenLight.position.set(4, 3, -4);
    this.scene.add(greenLight);
    
    // 金色星星光
    const goldLight = new THREE.PointLight(0xffdd44, 0.4, 12);
    goldLight.position.set(0, 8, 0);
    this.scene.add(goldLight);
  }

  private addGroundGrid(): void {
    // 雪地地面 - 单一完整平面，无缝隙
    const groundGeometry = new THREE.CircleGeometry(30, 64);
    
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0xf0f5ff,      // 略带蓝色的白雪
      roughness: 0.95,
      metalness: 0.05
    });
    
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -5;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  /**
   * 创建渐变星空背景 - 冬夜氛围
   */
  private createGradientBackground(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    
    // 冬夜深蓝渐变
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, '#050510');      // 顶部深夜空
    gradient.addColorStop(0.3, '#0a1525');    // 深蓝
    gradient.addColorStop(0.5, '#0f2035');    // 冬夜蓝
    gradient.addColorStop(0.7, '#152540');    // 略亮
    gradient.addColorStop(1, '#1a3050');      // 底部地平线微光
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2, 512);
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.LinearFilter;
    this.scene.background = texture;
  }

  /**
   * 创建星星和飘雪效果
   */
  private createStars(): void {
    // 星星
    const starsGeometry = new THREE.BufferGeometry();
    const starCount = 1200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    
    for (let i = 0; i < starCount; i++) {
      const radius = 35 + Math.random() * 35;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = Math.abs(radius * Math.sin(phi) * Math.sin(theta) * 0.6) + 5;
      positions[i * 3 + 2] = radius * Math.cos(phi);
      
      // 冬夜星星 - 白色/淡蓝
      const brightness = 0.7 + Math.random() * 0.3;
      colors[i * 3] = brightness;
      colors[i * 3 + 1] = brightness;
      colors[i * 3 + 2] = brightness + Math.random() * 0.1;
    }
    
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starsGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const starsMaterial = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      sizeAttenuation: true
    });
    
    const stars = new THREE.Points(starsGeometry, starsMaterial);
    stars.name = 'stars';
    this.scene.add(stars);
    
    // 飘雪效果
    this.createSnowfall();
  }

  /**
   * 创建飘雪
   */
  private createSnowfall(): void {
    const snowGeometry = new THREE.BufferGeometry();
    const snowCount = 800;
    const positions = new Float32Array(snowCount * 3);
    const velocities = new Float32Array(snowCount * 3);
    
    for (let i = 0; i < snowCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 25 - 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 40;
      
      velocities[i * 3] = (Math.random() - 0.5) * 0.02;
      velocities[i * 3 + 1] = -0.02 - Math.random() * 0.03;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;
    }
    
    snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    snowGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    
    const snowMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.08,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true
    });
    
    const snow = new THREE.Points(snowGeometry, snowMaterial);
    snow.name = 'snow';
    this.scene.add(snow);
  }

  /**
   * 更新飘雪动画
   */
  private updateSnowfall(): void {
    const snow = this.scene.getObjectByName('snow') as THREE.Points;
    if (!snow) return;
    
    const positions = snow.geometry.attributes.position as THREE.BufferAttribute;
    const velocities = snow.geometry.attributes.velocity as THREE.BufferAttribute;
    
    for (let i = 0; i < positions.count; i++) {
      let x = positions.getX(i) + velocities.getX(i);
      let y = positions.getY(i) + velocities.getY(i);
      let z = positions.getZ(i) + velocities.getZ(i);
      
      // 雪花落到地面后重置到顶部
      if (y < -5) {
        y = 20;
        x = (Math.random() - 0.5) * 40;
        z = (Math.random() - 0.5) * 40;
      }
      
      positions.setXYZ(i, x, y, z);
    }
    
    positions.needsUpdate = true;
  }

  private setupEventListeners(): void {
    // 窗口大小变化
    window.addEventListener('resize', this.onResize);

    // 鼠标/触摸控制
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('wheel', this.onWheel);

    // 触摸事件
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStart);
    this.renderer.domElement.addEventListener('touchmove', this.onTouchMove);
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd);
  }

  private onResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // 响应式相机距离和FOV调整
    if (width < 480) {
      // 手机竖屏
      this.cameraDistance = 18;
      this.camera.fov = 70;
    } else if (width < 768) {
      // 手机横屏/小平板
      this.cameraDistance = 16;
      this.camera.fov = 65;
    } else if (width < 1200) {
      // 平板/小桌面
      this.cameraDistance = 14;
      this.camera.fov = 62;
    } else if (width < 1920) {
      // 标准桌面
      this.cameraDistance = 12;
      this.camera.fov = 60;
    } else {
      // 大屏幕
      this.cameraDistance = 10;
      this.camera.fov = 55;
    }
    
    this.camera.updateProjectionMatrix();
    this.updateCameraPosition();
  };

  private onMouseDown = (event: MouseEvent): void => {
    this.isDragging = true;
    this.previousMousePosition = { x: event.clientX, y: event.clientY };
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.isDragging) return;

    const deltaX = event.clientX - this.previousMousePosition.x;
    const deltaY = event.clientY - this.previousMousePosition.y;

    this.targetRotation.y += deltaX * 0.005;
    this.targetRotation.x += deltaY * 0.005;
    this.targetRotation.x = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, this.targetRotation.x));

    this.previousMousePosition = { x: event.clientX, y: event.clientY };
  };

  private onMouseUp = (): void => {
    this.isDragging = false;
  };

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.cameraDistance += event.deltaY * 0.01;
    this.cameraDistance = Math.max(5, Math.min(30, this.cameraDistance));
  };

  private onTouchStart = (event: TouchEvent): void => {
    if (event.touches.length === 1) {
      this.isDragging = true;
      this.previousMousePosition = {
        x: event.touches[0].clientX,
        y: event.touches[0].clientY
      };
    }
  };

  private onTouchMove = (event: TouchEvent): void => {
    if (!this.isDragging || event.touches.length !== 1) return;

    const deltaX = event.touches[0].clientX - this.previousMousePosition.x;
    const deltaY = event.touches[0].clientY - this.previousMousePosition.y;

    this.targetRotation.y += deltaX * 0.005;
    this.targetRotation.x += deltaY * 0.005;
    this.targetRotation.x = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, this.targetRotation.x));

    this.previousMousePosition = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY
    };
  };

  private onTouchEnd = (): void => {
    this.isDragging = false;
  };

  private updateCameraPosition(): void {
    const x = Math.sin(this.cameraRotation.y) * Math.cos(this.cameraRotation.x) * this.cameraDistance;
    const y = Math.sin(this.cameraRotation.x) * this.cameraDistance + 2;
    const z = Math.cos(this.cameraRotation.y) * Math.cos(this.cameraRotation.x) * this.cameraDistance;

    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0, 0);
  }

  render(): void {
    // 平滑相机旋转
    this.cameraRotation.x += (this.targetRotation.x - this.cameraRotation.x) * 0.1;
    this.cameraRotation.y += (this.targetRotation.y - this.cameraRotation.y) * 0.1;
    this.updateCameraPosition();
    
    // 更新飘雪
    this.updateSnowfall();

    this.renderer.render(this.scene, this.camera);
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }
}
