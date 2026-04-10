type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  element: HTMLDivElement;
}

export class Toast {
  private container: HTMLDivElement;
  private toasts: ToastItem[] = [];

  constructor() {
    this.container = document.createElement('div');
    this.container.id = 'toast-container';
    this.container.style.cssText = `
      position: fixed;
      bottom: 32px;
      right: 32px;
      display: flex;
      flex-direction: column-reverse;
      gap: 12px;
      z-index: 9999;
      pointer-events: none;
    `;
    document.body.appendChild(this.container);
  }

  show(message: string, type: ToastType = 'info', duration: number = 3000): void {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const toast = document.createElement('div');

    const config: Record<ToastType, { bg: string; border: string; icon: string; iconBg: string }> =
      {
        success: {
          bg: 'linear-gradient(135deg, rgba(22, 101, 52, 0.95) 0%, rgba(20, 83, 45, 0.95) 100%)',
          border: 'rgba(34, 197, 94, 0.3)',
          icon: '✓',
          iconBg: 'rgba(34, 197, 94, 0.2)',
        },
        error: {
          bg: 'linear-gradient(135deg, rgba(127, 29, 29, 0.95) 0%, rgba(153, 27, 27, 0.95) 100%)',
          border: 'rgba(239, 68, 68, 0.3)',
          icon: '✕',
          iconBg: 'rgba(239, 68, 68, 0.2)',
        },
        warning: {
          bg: 'linear-gradient(135deg, rgba(120, 53, 15, 0.95) 0%, rgba(146, 64, 14, 0.95) 100%)',
          border: 'rgba(245, 158, 11, 0.3)',
          icon: '⚠',
          iconBg: 'rgba(245, 158, 11, 0.2)',
        },
        info: {
          bg: 'linear-gradient(135deg, rgba(30, 58, 138, 0.95) 0%, rgba(29, 78, 216, 0.95) 100%)',
          border: 'rgba(59, 130, 246, 0.3)',
          icon: 'ℹ',
          iconBg: 'rgba(59, 130, 246, 0.2)',
        },
      };

    const c = config[type];

    toast.style.cssText = `
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      background: ${c.bg};
      border: 1px solid ${c.border};
      border-radius: 12px;
      color: #fff;
      font-size: 14px;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      backdrop-filter: blur(12px);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.05) inset;
      transform: translateX(120%);
      transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
      pointer-events: auto;
      min-width: 200px;
    `;

    toast.innerHTML = `
      <span style="
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        background: ${c.iconBg};
        border-radius: 8px;
        flex-shrink: 0;
      ">${c.icon}</span>
      <span style="flex: 1; line-height: 1.4;">${message}</span>
    `;

    this.container.appendChild(toast);

    // 入场动画
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        toast.style.transform = 'translateX(0)';
      });
    });

    this.toasts.push({ id, element: toast });

    // 自动移除
    setTimeout(() => this.remove(id), duration);
  }

  private remove(id: string): void {
    const index = this.toasts.findIndex((t) => t.id === id);
    if (index === -1) return;

    const toast = this.toasts[index];
    toast.element.style.transform = 'translateX(120%)';
    toast.element.style.opacity = '0';

    setTimeout(() => {
      toast.element.remove();
      this.toasts.splice(index, 1);
    }, 400);
  }
}
