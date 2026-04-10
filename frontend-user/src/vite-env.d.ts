/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
  readonly hot?: {
    accept(): void;
    dispose(cb: (data: unknown) => void): void;
  };
}

declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}

export {};
