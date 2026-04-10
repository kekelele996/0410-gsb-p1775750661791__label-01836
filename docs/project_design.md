# 3D粒子系统 - 圣诞树交互应用

## 系统架构

```mermaid
flowchart TD
    subgraph Frontend["前端应用 (Three.js)"]
        A[摄像头模块] --> B[手势识别引擎]
        B --> C[手势状态管理]
        C --> D[粒子系统控制器]
        D --> E[Three.js渲染引擎]
        F[图片管理模块] --> D
        G[UI控制面板] --> D
    end

    subgraph HandTracking["手势识别系统"]
        H[MediaPipe Hands] --> I[手势分类器]
        I --> J[握拳检测]
        I --> K[张开检测]
        I --> L[捏合检测]
    end

    subgraph ParticleSystem["粒子系统"]
        M[InstancedMesh渲染] --> N[LOD管理器]
        N --> O[粒子物理引擎]
        O --> P[动画控制器]
    end

    B --> H
    D --> M
```

## 模块架构

```mermaid
flowchart LR
    subgraph Core["核心模块"]
        A1[ParticleSystem] --> A2[ParticleFactory]
        A2 --> A3[GeometryPool]
        A1 --> A4[AnimationManager]
    end

    subgraph Interaction["交互模块"]
        B1[HandTracker] --> B2[GestureRecognizer]
        B2 --> B3[GestureDebouncer]
        B3 --> B4[ActionDispatcher]
    end

    subgraph Rendering["渲染模块"]
        C1[SceneManager] --> C2[CameraController]
        C1 --> C3[LightingSystem]
        C1 --> C4[PostProcessing]
    end

    subgraph UI["UI模块"]
        D1[ControlPanel] --> D2[ImageUploader]
        D1 --> D3[SettingsPanel]
        D1 --> D4[FullscreenToggle]
    end

    B4 --> A1
    A1 --> C1
    D1 --> A1
```

## 数据流图

```mermaid
flowchart TD
    Camera[摄像头输入] --> |视频流| MediaPipe[MediaPipe处理]
    MediaPipe --> |手部关键点| GestureEngine[手势引擎]
    GestureEngine --> |手势类型+参数| StateManager[状态管理器]
    StateManager --> |动画指令| ParticleSystem[粒子系统]
    ParticleSystem --> |渲染数据| WebGLRenderer[WebGL渲染器]
    WebGLRenderer --> |画面输出| Canvas[Canvas画布]

    ImageUpload[图片上传] --> |图片数据| TextureLoader[纹理加载器]
    TextureLoader --> |纹理对象| ParticleSystem
```

## 接口清单

### 粒子系统API

| 方法                      | 参数                   | 描述           |
| ------------------------- | ---------------------- | -------------- |
| `init()`                  | config: ParticleConfig | 初始化粒子系统 |
| `setFormation(type)`      | 'tree' \| 'scattered'  | 设置粒子阵型   |
| `setScale(scale)`         | number (0-1)           | 设置缩放比例   |
| `addImageParticle(image)` | ImageData              | 添加图片粒子   |
| `reset()`                 | -                      | 重置粒子状态   |
| `update(delta)`           | number                 | 更新动画帧     |

### 手势识别API

| 方法                  | 参数            | 描述             |
| --------------------- | --------------- | ---------------- |
| `startTracking()`     | -               | 开始手势追踪     |
| `stopTracking()`      | -               | 停止手势追踪     |
| `onGesture(callback)` | GestureCallback | 注册手势回调     |
| `getHandOpenness()`   | -               | 获取手部张开程度 |

### UI控制API

| 方法                  | 参数     | 描述         |
| --------------------- | -------- | ------------ |
| `toggleFullscreen()`  | -        | 切换全屏     |
| `openImagePanel()`    | -        | 打开图片面板 |
| `importImages(files)` | FileList | 导入图片     |

## UI/UX 规范

### 色彩系统

| 用途     | 颜色值    | 说明   |
| -------- | --------- | ------ |
| 主色调   | `#1a472a` | 圣诞绿 |
| 辅助色   | `#c41e3a` | 圣诞红 |
| 强调色   | `#ffd700` | 金色   |
| 背景色   | `#0a0a0a` | 深黑   |
| 文字色   | `#ffffff` | 白色   |
| 次要文字 | `#a0a0a0` | 灰色   |

### 字体规范

- 主字体: `'Inter', -apple-system, BlinkMacSystemFont, sans-serif`
- 标题字号: 18px / 24px
- 正文字号: 14px
- 辅助字号: 12px
- 字重: 400 (正常) / 600 (加粗)

### 间距系统

- 基础单位: 8px
- 小间距: 8px
- 中间距: 16px
- 大间距: 24px
- 超大间距: 32px

### 圆角规范

- 小圆角: 4px (按钮、输入框)
- 中圆角: 8px (卡片)
- 大圆角: 12px (面板)
- 圆形: 50% (图标按钮)

### 阴影规范

- 卡片阴影: `0 4px 20px rgba(0, 0, 0, 0.3)`
- 悬浮阴影: `0 8px 30px rgba(0, 0, 0, 0.4)`
- 发光效果: `0 0 20px rgba(255, 215, 0, 0.5)`

### 动画规范

- 过渡时长: 200ms (快速) / 300ms (标准) / 400ms (慢速)
- 缓动函数: `cubic-bezier(0.4, 0, 0.2, 1)` (ease-out)
- 弹性缓动: `cubic-bezier(0.68, -0.55, 0.265, 1.55)`
