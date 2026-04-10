export type EasingFunction = (t: number) => number;

export interface Animation {
  id: string;
  startTime: number;
  duration: number;
  from: number;
  to: number;
  easing: EasingFunction;
  onUpdate: (value: number) => void;
  onComplete?: () => void;
}

export class AnimationManager {
  private animations: Map<string, Animation> = new Map();
  private currentTime = 0;

  // 缓动函数
  static easeOut(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  static easeInOut(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  static easeOutElastic(t: number): number {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  }

  static easeOutBack(t: number): number {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  static linear(t: number): number {
    return t;
  }

  animate(
    id: string,
    from: number,
    to: number,
    duration: number,
    onUpdate: (value: number) => void,
    easing: EasingFunction = AnimationManager.easeOut,
    onComplete?: () => void
  ): void {
    // 如果已存在同ID动画，先移除
    this.animations.delete(id);

    this.animations.set(id, {
      id,
      startTime: this.currentTime,
      duration,
      from,
      to,
      easing,
      onUpdate,
      onComplete,
    });
  }

  cancel(id: string): void {
    this.animations.delete(id);
  }

  update(delta: number): void {
    this.currentTime += delta;

    const completedAnimations: string[] = [];

    this.animations.forEach((anim, id) => {
      const elapsed = this.currentTime - anim.startTime;
      const progress = Math.min(elapsed / anim.duration, 1);
      const easedProgress = anim.easing(progress);
      const value = anim.from + (anim.to - anim.from) * easedProgress;

      anim.onUpdate(value);

      if (progress >= 1) {
        completedAnimations.push(id);
        if (anim.onComplete) {
          anim.onComplete();
        }
      }
    });

    completedAnimations.forEach((id) => this.animations.delete(id));
  }

  isAnimating(id: string): boolean {
    return this.animations.has(id);
  }
}
