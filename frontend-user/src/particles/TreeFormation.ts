import * as THREE from 'three';

/**
 * 圣诞树形态生成器
 * 使用分层锥形结构 + 黄金角螺旋算法确保粒子均匀分布
 */
export class TreeFormation {
  // 树的整体尺寸
  private readonly TREE_HEIGHT = 5.5;
  private readonly TREE_BASE_RADIUS = 1.8;  // 底部半径，更苗条
  private readonly TREE_TOP_RADIUS = 0.05;
  private readonly TRUNK_HEIGHT = 1.3;  // 树桩更高
  private readonly TRUNK_RADIUS = 0.35;

  // 黄金角（弧度）- 用于均匀分布
  private readonly GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
  
  // 树冠分层参数 - 模拟真实圣诞树的层次感
  private readonly LAYER_COUNT = 6;

  /**
   * 获取粒子在圣诞树形态中的位置
   * 使用黄金角螺旋算法确保均匀分布
   */
  getPosition(index: number, totalCount: number): THREE.Vector3 {
    const trunkParticles = Math.floor(totalCount * 0.06); // 树干粒子
    const starParticles = Math.floor(totalCount * 0.02); // 顶部星星区域
    const treeParticles = totalCount - trunkParticles - starParticles;

    if (index < trunkParticles) {
      return this.getTrunkPosition(index, trunkParticles);
    } else if (index < trunkParticles + treeParticles) {
      return this.getTreeCrownPosition(index - trunkParticles, treeParticles);
    } else {
      return this.getStarPosition(index - trunkParticles - treeParticles, starParticles);
    }
  }

  private getTrunkPosition(index: number, count: number): THREE.Vector3 {
    // 树干使用圆柱分布，更密集
    const layers = 3;
    const particlesPerLayer = Math.ceil(count / layers);
    const layerIndex = Math.floor(index / particlesPerLayer);
    const indexInLayer = index % particlesPerLayer;
    
    const angle = (indexInLayer / particlesPerLayer) * Math.PI * 2 + (index * this.GOLDEN_ANGLE * 0.5);
    const radiusVariation = 0.8 + this.seededRandom(index) * 0.2;
    const radius = this.TRUNK_RADIUS * radiusVariation;
    const height = -this.TREE_HEIGHT / 2 + (layerIndex / layers) * this.TRUNK_HEIGHT;

    return new THREE.Vector3(
      Math.cos(angle) * radius,
      height,
      Math.sin(angle) * radius
    );
  }

  private getTreeCrownPosition(index: number, count: number): THREE.Vector3 {
    const t = index / count;
    
    // 关键修正：使用 1 - (1-t)^0.6 让底部粒子更多
    // 当 t 从 0->1 时，heightRatio 也从 0->1，但底部增长更慢
    // 这样前面的粒子（小 t）会集中在底部
    const heightRatio = 1 - Math.pow(1 - t, 0.6);
    const crownHeight = this.TREE_HEIGHT - this.TRUNK_HEIGHT;
    const height = -this.TREE_HEIGHT / 2 + this.TRUNK_HEIGHT + heightRatio * crownHeight;
    
    // 计算当前高度在树冠中的归一化位置 (0=底部, 1=顶部)
    const normalizedHeight = heightRatio;
    
    // 锥形轮廓：底部宽，顶部窄
    const taper = 1 - Math.pow(normalizedHeight, 1.2);
    const baseRadius = this.TREE_BASE_RADIUS * taper + this.TREE_TOP_RADIUS;
    
    // 添加层次感：在特定高度略微向外凸出
    const layerEffect = this.getLayerEffect(normalizedHeight);
    const radius = baseRadius * (1 + layerEffect * 0.15);
    
    // 黄金角螺旋
    const angle = index * this.GOLDEN_ANGLE;
    
    // 减小随机扰动，保持更清晰的树形轮廓
    const jitter = 0.06;
    const jitterX = (this.seededRandom(index * 3) - 0.5) * jitter;
    const jitterY = (this.seededRandom(index * 3 + 1) - 0.5) * jitter * 0.3;
    const jitterZ = (this.seededRandom(index * 3 + 2) - 0.5) * jitter;

    // 半径变化更小，保持轮廓一致性
    const radiusVariation = 0.9 + this.seededRandom(index) * 0.2;

    return new THREE.Vector3(
      Math.cos(angle) * radius * radiusVariation + jitterX,
      height + jitterY,
      Math.sin(angle) * radius * radiusVariation + jitterZ
    );
  }
  
  /**
   * 计算层次效果 - 模拟圣诞树的分层枝叶
   */
  private getLayerEffect(normalizedHeight: number): number {
    // 在每层的边缘位置产生向外凸出的效果
    const layerHeight = 1 / this.LAYER_COUNT;
    const posInLayer = (normalizedHeight % layerHeight) / layerHeight;
    
    // 使用正弦波产生平滑的层次过渡
    // 每层底部略微向外凸出
    return Math.sin(posInLayer * Math.PI) * (1 - normalizedHeight * 0.5);
  }
  
  /**
   * 顶部星星区域 - 聚集在树顶形成明亮的顶点
   */
  private getStarPosition(index: number, count: number): THREE.Vector3 {
    const angle = index * this.GOLDEN_ANGLE * 2;
    const t = index / count;
    
    // 星星区域呈小球形分布在树顶
    const radius = 0.15 * (1 - t * 0.5);
    const heightOffset = t * 0.3;
    
    return new THREE.Vector3(
      Math.cos(angle) * radius * this.seededRandom(index + 100),
      this.TREE_HEIGHT / 2 - 0.1 + heightOffset,
      Math.sin(angle) * radius * this.seededRandom(index + 200)
    );
  }

  /**
   * 确定性伪随机数生成器
   * 确保相同索引总是产生相同的随机值
   */
  private seededRandom(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  getTopPosition(): THREE.Vector3 {
    return new THREE.Vector3(0, this.TREE_HEIGHT / 2, 0);
  }

  getBoundingBox(): THREE.Box3 {
    return new THREE.Box3(
      new THREE.Vector3(-this.TREE_BASE_RADIUS, -this.TREE_HEIGHT / 2, -this.TREE_BASE_RADIUS),
      new THREE.Vector3(this.TREE_BASE_RADIUS, this.TREE_HEIGHT / 2, this.TREE_BASE_RADIUS)
    );
  }

  /**
   * 验证粒子分布均匀性
   * 返回各区域的粒子密度统计
   */
  validateDistribution(totalCount: number): { 
    topDensity: number; 
    middleDensity: number; 
    bottomDensity: number;
    trunkDensity: number;
    isUniform: boolean;
  } {
    let topCount = 0;
    let middleCount = 0;
    let bottomCount = 0;
    let trunkCount = 0;

    for (let i = 0; i < totalCount; i++) {
      const pos = this.getPosition(i, totalCount);
      const normalizedY = (pos.y + this.TREE_HEIGHT / 2) / this.TREE_HEIGHT;
      
      if (normalizedY < this.TRUNK_HEIGHT / this.TREE_HEIGHT) {
        trunkCount++;
      } else if (normalizedY > 0.75) {
        topCount++;
      } else if (normalizedY > 0.4) {
        middleCount++;
      } else {
        bottomCount++;
      }
    }

    const crownTotal = totalCount - trunkCount;
    const topDensity = topCount / crownTotal;
    const middleDensity = middleCount / crownTotal;
    const bottomDensity = bottomCount / crownTotal;
    const trunkDensity = trunkCount / totalCount;

    // 圣诞树形态：底部应该比顶部密度略高（因为面积更大）
    // 检查分布是否符合预期的锥形分布
    const isUniform = 
      bottomDensity >= middleDensity * 0.8 &&
      middleDensity >= topDensity * 0.7 &&
      trunkDensity > 0.05 && trunkDensity < 0.15;

    return { topDensity, middleDensity, bottomDensity, trunkDensity, isUniform };
  }
}
