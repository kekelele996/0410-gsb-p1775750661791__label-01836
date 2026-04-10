import * as THREE from 'three';

export type ParticleType =
  | 'sphere'
  | 'gift'
  | 'stocking'
  | 'bell'
  | 'tie'
  | 'triangle'
  | 'cube'
  | 'tree'
  | 'santa';

export const PARTICLE_TYPES: ParticleType[] = [
  'sphere',
  'gift',
  'stocking',
  'bell',
  'tie',
  'triangle',
  'cube',
  'tree',
  'santa',
];

interface InstancedData {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
}

export class ParticleFactory {
  private geometryCache: Map<ParticleType, THREE.BufferGeometry> = new Map();
  private materialCache: Map<ParticleType, THREE.MeshStandardMaterial> = new Map();

  // 粒子尺寸范围 (3-8mm视觉大小)
  // 与ParticleSystem.ts保持一致: MIN_SCALE=0.5, MAX_SCALE=1.2
  private readonly MIN_SIZE = 0.5;
  private readonly MAX_SIZE = 1.2;

  constructor() {
    this.initGeometries();
    this.initMaterials();
  }

  private initGeometries(): void {
    // 圆球 - 优化段数
    this.geometryCache.set('sphere', new THREE.SphereGeometry(0.2, 12, 12));

    // 礼物盒
    this.geometryCache.set('gift', this.createGiftGeometry());

    // 圣诞袜
    this.geometryCache.set('stocking', this.createStockingGeometry());

    // 铃铛
    this.geometryCache.set('bell', this.createBellGeometry());

    // 领带
    this.geometryCache.set('tie', this.createTieGeometry());

    // 三角形
    this.geometryCache.set('triangle', new THREE.TetrahedronGeometry(0.2));

    // 正方体
    this.geometryCache.set('cube', new THREE.BoxGeometry(0.25, 0.25, 0.25));

    // 树
    this.geometryCache.set('tree', this.createTreeGeometry());

    // 圣诞老人
    this.geometryCache.set('santa', this.createSantaGeometry());
  }

  private createGiftGeometry(): THREE.BufferGeometry {
    // 简化的礼物盒 - 使用单个盒子
    const geometry = new THREE.BoxGeometry(0.3, 0.25, 0.3);
    return geometry;
  }

  private createStockingGeometry(): THREE.BufferGeometry {
    // 简化的袜子形状
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.1, 0);
    shape.lineTo(0.1, -0.15);
    shape.quadraticCurveTo(0.12, -0.22, 0.2, -0.22);
    shape.lineTo(0.2, -0.18);
    shape.quadraticCurveTo(0.12, -0.18, 0.12, -0.12);
    shape.lineTo(0.12, 0.02);
    shape.lineTo(0, 0.02);
    shape.closePath();

    const extrudeSettings = {
      steps: 1,
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    };

    return new THREE.ExtrudeGeometry(shape, extrudeSettings);
  }

  private createBellGeometry(): THREE.BufferGeometry {
    // 简化的铃铛
    const geometry = new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.7);
    return geometry;
  }

  private createTieGeometry(): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.15);
    shape.lineTo(0.06, 0.1);
    shape.lineTo(0.04, 0);
    shape.lineTo(0.08, -0.2);
    shape.lineTo(0, -0.25);
    shape.lineTo(-0.08, -0.2);
    shape.lineTo(-0.04, 0);
    shape.lineTo(-0.06, 0.1);
    shape.closePath();

    const extrudeSettings = {
      steps: 1,
      depth: 0.025,
      bevelEnabled: false,
    };

    return new THREE.ExtrudeGeometry(shape, extrudeSettings);
  }

  private createTreeGeometry(): THREE.BufferGeometry {
    // 简化的树 - 单个锥形
    const geometry = new THREE.ConeGeometry(0.15, 0.35, 6);
    return geometry;
  }

  private createSantaGeometry(): THREE.BufferGeometry {
    // 简化的圣诞老人 - 球体
    const geometry = new THREE.SphereGeometry(0.15, 10, 10);
    geometry.scale(1, 1.3, 1);
    return geometry;
  }

  private initMaterials(): void {
    // 为每种粒子类型创建专属材质
    const materialConfigs: Record<
      ParticleType,
      { color: number; metalness: number; roughness: number }
    > = {
      sphere: { color: 0xc41e3a, metalness: 0.4, roughness: 0.5 },
      gift: { color: 0x1a472a, metalness: 0.3, roughness: 0.6 },
      stocking: { color: 0xc41e3a, metalness: 0.2, roughness: 0.7 },
      bell: { color: 0xffd700, metalness: 0.6, roughness: 0.4 },
      tie: { color: 0x4169e1, metalness: 0.4, roughness: 0.5 },
      triangle: { color: 0x22c55e, metalness: 0.5, roughness: 0.5 },
      cube: { color: 0xffd700, metalness: 0.5, roughness: 0.4 },
      tree: { color: 0x1a472a, metalness: 0.3, roughness: 0.6 },
      santa: { color: 0xc41e3a, metalness: 0.2, roughness: 0.7 },
    };

    Object.entries(materialConfigs).forEach(([type, config]) => {
      this.materialCache.set(
        type as ParticleType,
        new THREE.MeshStandardMaterial({
          color: config.color,
          metalness: config.metalness,
          roughness: config.roughness,
        })
      );
    });
  }

  // 获取用于 InstancedMesh 的几何体和材质
  getInstancedData(type: ParticleType): InstancedData {
    const geometry = this.geometryCache.get(type)!;
    const material = this.materialCache.get(type)!;

    // 不在这里缩放，让ParticleSystem控制每个实例的缩放
    return {
      geometry: geometry.clone(),
      material: material.clone(),
    };
  }

  // 保留原有方法用于非实例化场景
  createParticle(type: ParticleType): THREE.Mesh {
    const geometry = this.geometryCache.get(type) || this.geometryCache.get('sphere')!;
    const material = this.materialCache.get(type) || this.materialCache.get('sphere')!;

    const mesh = new THREE.Mesh(geometry.clone(), material.clone());
    const scale = this.MIN_SIZE + Math.random() * (this.MAX_SIZE - this.MIN_SIZE);
    mesh.scale.setScalar(scale);

    return mesh;
  }
}
