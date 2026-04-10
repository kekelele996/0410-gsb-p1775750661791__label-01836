import * as THREE from 'three';
import { ParticleFactory, ParticleType, PARTICLE_TYPES } from './ParticleFactory';
import { TreeFormation } from './TreeFormation';
import { AnimationManager } from '../core/AnimationManager';
import { Logger } from '../utils/Logger';
import { ImageParticle } from './ImageParticle';
import { PerformanceMonitor } from '../utils/PerformanceMonitor';

interface InstancedParticleGroup {
  mesh: THREE.InstancedMesh;
  type: ParticleType;
  count: number;
  maxCount: number;
  dummy: THREE.Object3D;
  originalPositions: THREE.Vector3[];
  treePositions: THREE.Vector3[];
  rotationSpeeds: THREE.Vector3[];
  scales: number[];
  rotations: THREE.Euler[];
}

export class ParticleSystem {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private animationManager: AnimationManager;
  private logger = new Logger('ParticleSystem');
  
  // 使用 InstancedMesh 进行实例化渲染
  private instancedGroups: InstancedParticleGroup[] = [];
  private imageParticles: ImageParticle[] = [];
  private particleFactory!: ParticleFactory;
  private treeFormation!: TreeFormation;
  private performanceMonitor!: PerformanceMonitor;
  
  private formationProgress = 0;
  private targetFormation = 0;
  private isScattered = true;
  
  private rotationX = 0;
  private rotationY = 0;
  private readonly ROTATION_SPEED_X = THREE.MathUtils.degToRad(3);
  private readonly ROTATION_SPEED_Y = THREE.MathUtils.degToRad(5);
  
  /**
   * 粒子尺寸计算（3-8mm视觉大小）
   * 
   * 计算公式：
   * - 相机距离: 12 单位
   * - FOV: 60°
   * - 屏幕可视高度 = 2 * distance * tan(FOV/2) = 2 * 12 * tan(30°) ≈ 13.86 单位
   * - 假设屏幕高度 1080px，则 1单位 ≈ 78px
   * - 1mm 在屏幕上约 3.78px（96 DPI）
   * - 3mm = 11.3px ≈ 0.145 单位
   * - 8mm = 30.2px ≈ 0.387 单位
   * 
   * 考虑几何体本身大小（约0.2-0.3单位），最终缩放系数：
   */
  private readonly MIN_SCALE = 0.5;   // 3mm视觉大小
  private readonly MAX_SCALE = 1.2;   // 8mm视觉大小
  
  // 散开范围
  private readonly SCATTER_RANGE = 12;
  private readonly SCATTER_HEIGHT = 10;
  
  // 每种粒子类型的数量，确保均匀分布
  private readonly PARTICLES_PER_TYPE = 80;
  private readonly TOTAL_PARTICLES = PARTICLE_TYPES.length * 80;
  
  // 性能降级模式
  private isLowPerformanceMode = false;
  private particleRatio = 1.0;
  
  // LOD 当前状态
  private currentLODLevel = 0;
  
  private topLight!: THREE.PointLight;
  private topLightMesh!: THREE.Mesh;
  private topGlow!: THREE.Mesh;
  private lightTime = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    animationManager: AnimationManager
  ) {
    this.scene = scene;
    this.camera = camera;
    this.animationManager = animationManager;
  }

  async init(): Promise<void> {
    this.logger.info('初始化粒子系统 (InstancedMesh)...');

    this.particleFactory = new ParticleFactory();
    this.treeFormation = new TreeFormation();
    this.performanceMonitor = new PerformanceMonitor();
    
    // 设置性能回调
    this.performanceMonitor.setCallbacks({
      onLowPerformance: () => this.enableLowPerformanceMode(),
      onNormalPerformance: () => this.disableLowPerformanceMode()
    });

    // 使用 InstancedMesh 创建粒子
    await this.createInstancedParticles();
    this.createTopLight();

    this.logger.info(`粒子系统初始化完成，共 ${this.TOTAL_PARTICLES} 个粒子（${PARTICLE_TYPES.length} 个 InstancedMesh）`);
  }

  private async createInstancedParticles(): Promise<void> {
    // 生成所有粒子的树形态位置索引，然后洗牌确保均匀混合
    const shuffledTreeIndices = this.generateShuffledIndices(this.TOTAL_PARTICLES);
    
    let globalIndex = 0;
    
    // 为每种粒子类型创建一个 InstancedMesh
    // 注：9个 InstancedMesh 比 504 个独立 Mesh 的 draw call 少很多
    PARTICLE_TYPES.forEach((type) => {
      const { geometry, material } = this.particleFactory.getInstancedData(type);
      
      const instancedMesh = new THREE.InstancedMesh(
        geometry,
        material,
        this.PARTICLES_PER_TYPE
      );
      instancedMesh.castShadow = true;
      instancedMesh.receiveShadow = true;
      instancedMesh.frustumCulled = true;
      
      const dummy = new THREE.Object3D();
      const originalPositions: THREE.Vector3[] = [];
      const treePositions: THREE.Vector3[] = [];
      const rotationSpeeds: THREE.Vector3[] = [];
      const scales: number[] = [];
      const rotations: THREE.Euler[] = [];

      for (let i = 0; i < this.PARTICLES_PER_TYPE; i++) {
        const scatteredPos = new THREE.Vector3(
          (Math.random() - 0.5) * this.SCATTER_RANGE,
          (Math.random() - 0.5) * this.SCATTER_HEIGHT + 2,
          (Math.random() - 0.5) * this.SCATTER_RANGE
        );
        
        // 使用洗牌后的索引获取树形态位置，确保不同类型粒子均匀混合
        const shuffledIndex = shuffledTreeIndices[globalIndex];
        const treePos = this.treeFormation.getPosition(shuffledIndex, this.TOTAL_PARTICLES);
        
        const scale = this.MIN_SCALE + Math.random() * (this.MAX_SCALE - this.MIN_SCALE);
        const rotSpeed = new THREE.Vector3(
          (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 1.5
        );
        const rotation = new THREE.Euler(
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2
        );

        originalPositions.push(scatteredPos.clone());
        treePositions.push(treePos);
        rotationSpeeds.push(rotSpeed);
        scales.push(scale);
        rotations.push(rotation);

        dummy.position.copy(scatteredPos);
        dummy.rotation.copy(rotation);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        instancedMesh.setMatrixAt(i, dummy.matrix);

        globalIndex++;
      }

      instancedMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(instancedMesh);

      this.instancedGroups.push({
        mesh: instancedMesh,
        type,
        count: this.PARTICLES_PER_TYPE,
        maxCount: this.PARTICLES_PER_TYPE,
        dummy,
        originalPositions,
        treePositions,
        rotationSpeeds,
        scales,
        rotations
      });
    });
  }

  /**
   * Fisher-Yates 洗牌算法 - 确保粒子类型在树形态中均匀混合
   */
  private generateShuffledIndices(count: number): number[] {
    const indices = Array.from({ length: count }, (_, i) => i);
    
    // Fisher-Yates shuffle with seeded random for reproducibility
    for (let i = count - 1; i > 0; i--) {
      const seed = i * 12.9898 + 78.233;
      const random = Math.abs(Math.sin(seed) * 43758.5453) % 1;
      const j = Math.floor(random * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    
    return indices;
  }

  private createTopLight(): void {
    this.topLight = new THREE.PointLight(0xffd700, 1.5, 15);
    this.topLight.position.set(0, 5, 0);
    this.topLight.visible = false;
    this.scene.add(this.topLight);

    const bulbGeometry = new THREE.SphereGeometry(0.3, 16, 16);
    const bulbMaterial = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0xffd700,
      emissiveIntensity: 1,
      metalness: 0.3,
      roughness: 0.2
    });
    this.topLightMesh = new THREE.Mesh(bulbGeometry, bulbMaterial);
    this.topLightMesh.position.set(0, 5, 0);
    this.topLightMesh.visible = false;
    this.scene.add(this.topLightMesh);

    const glowGeometry = new THREE.SphereGeometry(0.6, 16, 16);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd700,
      transparent: true,
      opacity: 0.25
    });
    this.topGlow = new THREE.Mesh(glowGeometry, glowMaterial);
    this.topGlow.position.set(0, 5, 0);
    this.topGlow.visible = false;
    this.scene.add(this.topGlow);
  }

  setOpenness(openness: number): void {
    this.targetFormation = 1 - openness;
    this.isScattered = openness > 0.5;
  }

  formTree(openness: number): void {
    this.setOpenness(openness);
    
    if (!this.animationManager.isAnimating('formation')) {
      this.animationManager.animate(
        'formation',
        this.formationProgress,
        this.targetFormation,
        0.3, // 300ms
        (value) => { this.formationProgress = value; },
        AnimationManager.easeOut
      );
      this.triggerHaptic('medium');
    }
  }

  scatter(openness: number): void {
    this.setOpenness(openness);
    
    if (!this.animationManager.isAnimating('formation')) {
      this.animationManager.animate(
        'formation',
        this.formationProgress,
        this.targetFormation,
        0.3, // 300ms
        (value) => { this.formationProgress = value; },
        AnimationManager.easeOut
      );
      this.triggerHaptic('light');
    }
  }

  captureImage(): void {
    // 捏合手势：在散开状态下触发已有图片粒子的随机动效
    // 使用 formationProgress 判断：< 0.5 表示更接近散开状态
    if (this.formationProgress > 0.5) {
      this.logger.info('捏合：需要先张开手（粒子散开状态）');
      return;
    }
    
    if (this.imageParticles.length === 0) {
      this.logger.info('捏合：请先导入图片');
      return;
    }
    
    // 随机选择一个图片粒子，触发其独特的过渡动效
    const randomIndex = Math.floor(Math.random() * this.imageParticles.length);
    this.imageParticles[randomIndex].triggerCombinedEffects();
    this.triggerHaptic('heavy');
    this.logger.info('捏合：触发图片粒子动效');
  }
  
  addImage(imageData: string): void {
    const imageParticle = new ImageParticle(this.scene, this.animationManager, this.camera);
    
    // 散开位置 - 随机分布
    const scatteredPos = new THREE.Vector3(
      (Math.random() - 0.5) * this.SCATTER_RANGE,
      (Math.random() - 0.5) * this.SCATTER_HEIGHT + 2,
      (Math.random() - 0.5) * this.SCATTER_RANGE
    );
    
    // 树形态位置 - 使用TreeFormation计算
    // 图片粒子的索引从普通粒子数量开始
    const imageIndex = this.TOTAL_PARTICLES + this.imageParticles.length;
    const totalWithImages = this.TOTAL_PARTICLES + this.imageParticles.length + 1;
    const treePos = this.treeFormation.getPosition(imageIndex, totalWithImages);
    
    // 设置两个位置
    imageParticle.setPositions(scatteredPos, treePos);
    
    // 立即同步当前手势状态
    imageParticle.setGestureState(
      this.formationProgress,
      this.isScattered,
      this.rotationX,
      this.rotationY
    );
    
    // 加载图片
    imageParticle.loadImage(imageData);
    
    // 添加到列表
    this.imageParticles.push(imageParticle);
    this.logger.info(`添加图片粒子，当前共 ${this.imageParticles.length} 个`);
  }

  removeAllImages(): void {
    this.imageParticles.forEach(ip => ip.dispose());
    this.imageParticles = [];
    this.logger.info('已清除所有图片粒子');
  }

  reset(): void {
    this.instancedGroups.forEach(group => {
      for (let i = 0; i < group.maxCount; i++) {
        group.originalPositions[i].set(
          (Math.random() - 0.5) * this.SCATTER_RANGE,
          (Math.random() - 0.5) * this.SCATTER_HEIGHT + 2,
          (Math.random() - 0.5) * this.SCATTER_RANGE
        );
      }
      group.count = group.maxCount;
      group.mesh.count = group.maxCount;
    });

    this.formationProgress = 0;
    this.targetFormation = 0;
    this.isScattered = true;
    this.rotationX = 0;
    this.rotationY = 0;
    this.currentLODLevel = 0;

    this.logger.info('粒子系统已重置');
  }

  update(delta: number): void {
    this.performanceMonitor.begin();
    
    this.updateTopLight(delta);
    this.updateInstancedParticles(delta);
    
    // 更新图片粒子，传递完整的手势状态（和普通粒子一致）
    this.imageParticles.forEach(ip => {
      ip.setGestureState(
        this.formationProgress,
        this.isScattered,
        this.rotationX,
        this.rotationY
      );
      ip.update(delta);
    });
    
    this.updateLOD();
    
    this.performanceMonitor.end();
  }

  private updateTopLight(delta: number): void {
    this.lightTime += delta;
    const period = 1.5;
    const phase = (Math.sin(this.lightTime * Math.PI * 2 / period) + 1) / 2;
    
    const intensity = 1.2 + phase * 0.8;
    this.topLight.intensity = intensity * this.formationProgress;
    
    const material = this.topLightMesh.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = 0.5 + phase * 0.5;
    
    const visible = this.formationProgress > 0.5;
    this.topLightMesh.visible = visible;
    this.topLight.visible = visible;
    this.topGlow.visible = visible;
    
    if (visible) {
      this.topGlow.scale.setScalar(1 + phase * 0.3);
    }
  }

  private updateInstancedParticles(delta: number): void {
    if (this.isScattered) {
      this.rotationX += this.ROTATION_SPEED_X * delta;
      this.rotationY += this.ROTATION_SPEED_Y * delta;
    }

    const tempPos = new THREE.Vector3();

    this.instancedGroups.forEach(group => {
      const activeCount = group.mesh.count;
      
      for (let i = 0; i < activeCount; i++) {
        const original = group.originalPositions[i];
        const tree = group.treePositions[i];
        const rotSpeed = group.rotationSpeeds[i];
        const scale = group.scales[i];
        const rotation = group.rotations[i];

        tempPos.lerpVectors(original, tree, this.formationProgress);

        if (this.formationProgress < 1) {
          const rotFactor = (1 - this.formationProgress) * 0.5;
          tempPos.applyAxisAngle(new THREE.Vector3(1, 0, 0), this.rotationX * rotFactor);
          tempPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.rotationY * rotFactor);
        }

        group.dummy.position.copy(tempPos);
        
        rotation.x += rotSpeed.x * delta * (1 - this.formationProgress * 0.3);
        rotation.y += rotSpeed.y * delta * (1 - this.formationProgress * 0.3);
        rotation.z += rotSpeed.z * delta * (1 - this.formationProgress * 0.3);
        group.dummy.rotation.copy(rotation);
        
        const targetScale = scale * (0.95 + this.formationProgress * 0.1);
        group.dummy.scale.setScalar(targetScale);
        
        group.dummy.updateMatrix();
        group.mesh.setMatrixAt(i, group.dummy.matrix);
      }
      
      group.mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /**
   * LOD系统 - 基于maxCount调整，而非当前count
   */
  private updateLOD(): void {
    const cameraPos = this.camera.position;
    const center = new THREE.Vector3(0, 0, 0);
    const distance = cameraPos.distanceTo(center);

    // 确定LOD级别
    let newLODLevel = 0;
    if (distance > 30) {
      newLODLevel = 2;
    } else if (distance > 20) {
      newLODLevel = 1;
    }

    // 只在LOD级别变化时更新
    if (newLODLevel !== this.currentLODLevel) {
      this.currentLODLevel = newLODLevel;
      
      const ratios = [1.0, 0.75, 0.5];
      const ratio = ratios[newLODLevel] * this.particleRatio;

      this.instancedGroups.forEach(group => {
        group.mesh.count = Math.floor(group.maxCount * ratio);
      });
    }
  }

  /**
   * 触觉反馈 - 支持不同强度
   */
  private triggerHaptic(intensity: 'light' | 'medium' | 'heavy'): void {
    if (!('vibrate' in navigator)) return;
    
    const patterns: Record<string, number | number[]> = {
      light: 20,
      medium: 50,
      heavy: [50, 30, 100]
    };
    
    try {
      navigator.vibrate(patterns[intensity]);
    } catch {
      // 某些设备不支持振动
    }
  }

  getImageCount(): number {
    return this.imageParticles.length;
  }

  getPerformanceStats(): { fps: number; frameTime: number } {
    return this.performanceMonitor.getStats();
  }

  private enableLowPerformanceMode(): void {
    if (this.isLowPerformanceMode) return;
    
    this.isLowPerformanceMode = true;
    this.particleRatio = 0.5;
    
    this.instancedGroups.forEach(group => {
      group.mesh.count = Math.floor(group.maxCount * this.particleRatio);
    });
    
    this.logger.warn('启用低性能模式，粒子数量减少50%');
  }

  private disableLowPerformanceMode(): void {
    if (!this.isLowPerformanceMode) return;
    
    this.isLowPerformanceMode = false;
    this.particleRatio = 1.0;
    
    this.instancedGroups.forEach(group => {
      group.mesh.count = group.maxCount;
    });
    
    this.logger.info('恢复正常性能模式');
  }
}
