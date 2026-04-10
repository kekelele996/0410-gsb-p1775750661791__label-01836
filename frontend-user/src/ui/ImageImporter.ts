import { Logger } from '../utils/Logger';
import { Toast } from './Toast';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// 设置PDF.js worker为本地文件
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface ImageImportResult {
  images: string[];
  count: number;
  errors: string[];
}

export type ImportCallback = (images: string[]) => void;

export class ImageImporter {
  private logger = new Logger('ImageImporter');
  private toast: Toast;
  private container: HTMLElement | null = null;
  private dropZone: HTMLElement | null = null;
  private fileInput: HTMLInputElement | null = null;
  private docInput: HTMLInputElement | null = null;
  private previewGrid: HTMLElement | null = null;
  private onImportCallback: ImportCallback | null = null;
  private importedImages: string[] = [];
  private isOpen = false;

  constructor(toast: Toast) {
    this.toast = toast;
  }

  init(): void {
    this.createOverlay();
    this.createPanel();
    this.setupGlobalDragDrop();
    this.logger.info('图片导入模块初始化完成');
  }

  setOnImport(callback: ImportCallback): void {
    this.onImportCallback = callback;
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.showPanel();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.hidePanel();
  }

  toggle(): void {
    this.isOpen ? this.close() : this.open();
  }

  getImportedImages(): string[] {
    return [...this.importedImages];
  }

  getImageCount(): number {
    return this.importedImages.length;
  }

  clearImages(): void {
    this.importedImages = [];
    this.updatePreview();
  }

  private createOverlay(): void {
    const overlay = document.createElement('div');
    overlay.id = 'image-importer-overlay';
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(8px);
      z-index: 299;
      opacity: 0;
      visibility: hidden;
      transition: all 0.3s ease;
    `;
    overlay.addEventListener('click', () => this.close());
    document.body.appendChild(overlay);
  }

  private createPanel(): void {
    this.container = document.createElement('div');
    this.container.id = 'image-importer-panel';
    this.container.className = 'ui-panel';
    this.container.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0.9);
      width: 520px;
      max-width: 90vw;
      max-height: 85vh;
      padding: 0;
      z-index: 300;
      opacity: 0;
      visibility: hidden;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    `;

    this.container.innerHTML = this.getPanelHTML();
    document.body.appendChild(this.container);

    this.bindElements();
    this.bindEvents();
  }

  private getPanelHTML(): string {
    return `
      <div class="importer-header" style="
        padding: 24px 28px 20px;
        border-bottom: 1px solid var(--color-border);
        display: flex;
        justify-content: space-between;
        align-items: center;
      ">
        <div>
          <h3 style="margin: 0; font-size: 20px; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 24px;">📥</span>
            图片导入
          </h3>
          <p style="margin: 6px 0 0; font-size: 13px; color: var(--color-text-secondary);">
            支持图片、PDF、DOCX、PPTX、ZIP
          </p>
        </div>
        <button id="importer-close-btn" class="ui-icon-button" style="width: 36px; height: 36px; border-radius: 50%;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="importer-body" style="padding: 24px 28px; overflow-y: auto; flex: 1;">
        <!-- 拖放区域 -->
        <div id="importer-drop-zone" style="
          border: 2px dashed rgba(255, 255, 255, 0.2);
          border-radius: var(--radius-lg);
          padding: 36px 24px;
          text-align: center;
          margin-bottom: 20px;
          transition: all 0.25s ease;
          cursor: pointer;
          background: rgba(0, 0, 0, 0.2);
          position: relative;
        ">
          <div class="drop-icon" style="font-size: 52px; margin-bottom: 14px; transition: transform 0.3s ease;">📁</div>
          <div style="color: #fff; font-size: 16px; font-weight: 500; margin-bottom: 8px;">
            拖放文件到此处
          </div>
          <div style="color: var(--color-text-secondary); font-size: 13px; line-height: 1.6;">
            支持：图片 / PDF / DOCX / PPTX / ZIP<br>
            <span style="color: rgba(255,255,255,0.4); font-size: 12px;">不支持旧版 .doc 和 .ppt 格式</span>
          </div>
          <div class="drop-hint" style="
            position: absolute;
            inset: 0;
            background: rgba(255, 215, 0, 0.15);
            border-radius: inherit;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 18px;
            font-weight: 600;
            color: var(--color-gold);
            opacity: 0;
            transition: opacity 0.2s ease;
            pointer-events: none;
          ">释放以添加图片</div>
        </div>

        <!-- 操作按钮组 -->
        <div class="action-buttons" style="display: flex; gap: 12px; margin-bottom: 20px;">
          <button id="importer-select-btn" class="ui-button" style="flex: 1; justify-content: center;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <span>选择图片</span>
          </button>
          <button id="importer-doc-btn" class="ui-button" style="flex: 1; justify-content: center; background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
            <span>从文档导入</span>
          </button>
        </div>

        <!-- 隐藏的文件输入 -->
        <input type="file" id="importer-file-input" accept="image/*" multiple style="display: none;">
        <input type="file" id="importer-doc-input" accept=".zip,.pdf,.doc,.docx,.ppt,.pptx" style="display: none;">

        <!-- 预览区域 -->
        <div id="importer-preview-section" style="display: none;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
            <span style="font-size: 14px; font-weight: 500; color: #fff;">
              已选择 <span id="importer-count" style="color: var(--color-gold);">0</span> 张图片
            </span>
            <button id="importer-clear-btn" style="
              padding: 6px 14px;
              background: rgba(239, 68, 68, 0.15);
              border: 1px solid rgba(239, 68, 68, 0.3);
              border-radius: 6px;
              color: #f87171;
              font-size: 12px;
              cursor: pointer;
              transition: all 0.2s ease;
            ">清除全部</button>
          </div>
          <div id="importer-preview-grid" style="
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
            gap: 10px;
            max-height: 200px;
            overflow-y: auto;
            padding: 4px;
          "></div>
        </div>
      </div>

      <div class="importer-footer" style="
        padding: 20px 28px;
        border-top: 1px solid var(--color-border);
        display: flex;
        justify-content: flex-end;
        gap: 12px;
      ">
        <button id="importer-cancel-btn" style="
          padding: 12px 24px;
          background: transparent;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          color: var(--color-text-secondary);
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s ease;
        ">取消</button>
        <button id="importer-confirm-btn" class="ui-button" style="padding: 12px 28px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          <span>确认导入</span>
        </button>
      </div>
    `;
  }

  private bindElements(): void {
    if (!this.container) return;
    this.dropZone = this.container.querySelector('#importer-drop-zone');
    this.fileInput = this.container.querySelector('#importer-file-input');
    this.docInput = this.container.querySelector('#importer-doc-input');
    this.previewGrid = this.container.querySelector('#importer-preview-grid');
  }

  private bindEvents(): void {
    if (!this.container) return;

    // 关闭按钮
    this.container
      .querySelector('#importer-close-btn')
      ?.addEventListener('click', () => this.close());
    this.container
      .querySelector('#importer-cancel-btn')
      ?.addEventListener('click', () => this.close());

    // 选择图片按钮
    this.container.querySelector('#importer-select-btn')?.addEventListener('click', () => {
      this.fileInput?.click();
    });

    // 文档导入按钮
    this.container.querySelector('#importer-doc-btn')?.addEventListener('click', () => {
      this.docInput?.click();
    });

    // 文件选择事件
    this.fileInput?.addEventListener('change', () => {
      if (this.fileInput?.files) {
        this.handleImageFiles(this.fileInput.files);
        this.fileInput.value = '';
      }
    });

    // 文档选择事件
    this.docInput?.addEventListener('change', () => {
      if (this.docInput?.files?.[0]) {
        this.handleDocumentFile(this.docInput.files[0]);
        this.docInput.value = '';
      }
    });

    // 拖放区域事件
    this.setupDropZone();

    // 清除按钮
    this.container.querySelector('#importer-clear-btn')?.addEventListener('click', () => {
      this.importedImages = [];
      this.updatePreview();
      this.toast.show('已清除所有图片', 'info');
    });

    // 确认导入按钮
    this.container.querySelector('#importer-confirm-btn')?.addEventListener('click', () => {
      this.confirmImport();
    });
  }

  private setupDropZone(): void {
    if (!this.dropZone) return;

    const hint = this.dropZone.querySelector('.drop-hint') as HTMLElement;
    const icon = this.dropZone.querySelector('.drop-icon') as HTMLElement;

    this.dropZone.addEventListener('click', () => this.fileInput?.click());

    this.dropZone.addEventListener('dragenter', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    this.dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.dropZone!.style.borderColor = 'var(--color-gold)';
      this.dropZone!.style.background = 'rgba(255, 215, 0, 0.08)';
      if (hint) hint.style.opacity = '1';
      if (icon) icon.style.transform = 'scale(1.1)';
    });

    this.dropZone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.resetDropZoneStyle();
    });

    this.dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.resetDropZoneStyle();

      const items = e.dataTransfer?.items;
      const files = e.dataTransfer?.files;

      if (items) {
        this.handleDropItems(items);
      } else if (files) {
        this.handleImageFiles(files);
      }
    });
  }

  private resetDropZoneStyle(): void {
    if (!this.dropZone) return;
    this.dropZone.style.borderColor = 'rgba(255, 255, 255, 0.2)';
    this.dropZone.style.background = 'rgba(0, 0, 0, 0.2)';
    const hint = this.dropZone.querySelector('.drop-hint') as HTMLElement;
    const icon = this.dropZone.querySelector('.drop-icon') as HTMLElement;
    if (hint) hint.style.opacity = '0';
    if (icon) icon.style.transform = 'scale(1)';
  }

  private async handleDropItems(items: DataTransferItemList): Promise<void> {
    const imageFiles: File[] = [];
    const docFiles: File[] = [];
    const entries: FileSystemEntry[] = [];

    // 收集所有条目
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const entry = item.webkitGetAsEntry?.();
        if (entry) {
          entries.push(entry);
        } else {
          const file = item.getAsFile();
          if (file) {
            if (this.isImageFile(file)) {
              imageFiles.push(file);
            } else if (this.isDocumentFile(file)) {
              docFiles.push(file);
            }
          }
        }
      }
    }

    // 处理文件系统条目（支持文件夹）
    for (const entry of entries) {
      const files = await this.readEntry(entry);
      for (const f of files) {
        if (this.isImageFile(f)) {
          imageFiles.push(f);
        } else if (this.isDocumentFile(f)) {
          docFiles.push(f);
        }
      }
    }

    // 处理图片文件
    if (imageFiles.length > 0) {
      await this.processImageFiles(imageFiles);
    }

    // 处理文档文件（ZIP/DOCX/PPTX）
    for (const doc of docFiles) {
      await this.handleDocumentFile(doc);
    }

    if (imageFiles.length === 0 && docFiles.length === 0) {
      this.toast.show('未找到有效的图片或文档文件', 'warning');
    }
  }

  private isDocumentFile(file: File): boolean {
    return /\.(zip|pdf|doc|docx|ppt|pptx)$/i.test(file.name);
  }

  private async readEntry(entry: FileSystemEntry): Promise<File[]> {
    const files: File[] = [];

    if (entry.isFile) {
      const file = await this.getFileFromEntry(entry as FileSystemFileEntry);
      if (file) files.push(file);
    } else if (entry.isDirectory) {
      const dirReader = (entry as FileSystemDirectoryEntry).createReader();
      const entries = await this.readDirectoryEntries(dirReader);
      for (const subEntry of entries) {
        const subFiles = await this.readEntry(subEntry);
        files.push(...subFiles);
      }
    }

    return files;
  }

  private getFileFromEntry(entry: FileSystemFileEntry): Promise<File | null> {
    return new Promise((resolve) => {
      entry.file(
        (file) => resolve(file),
        () => resolve(null)
      );
    });
  }

  private readDirectoryEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
    return new Promise((resolve) => {
      reader.readEntries(
        (entries) => resolve(entries),
        () => resolve([])
      );
    });
  }

  private isImageFile(file: File): boolean {
    const imageTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/bmp',
      'image/svg+xml',
    ];
    return imageTypes.includes(file.type) || /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(file.name);
  }

  private async handleImageFiles(files: FileList): Promise<void> {
    const imageFiles = Array.from(files).filter((f) => this.isImageFile(f));
    if (imageFiles.length === 0) {
      this.toast.show('请选择有效的图片文件', 'warning');
      return;
    }
    await this.processImageFiles(imageFiles);
  }

  private async processImageFiles(files: File[]): Promise<void> {
    this.toast.show(`正在处理 ${files.length} 张图片...`, 'info');

    const results = await Promise.all(files.map((file) => this.readFileAsDataURL(file)));

    const validImages = results.filter((r): r is string => r !== null);
    this.importedImages.push(...validImages);
    this.updatePreview();
    this.toast.show(`已添加 ${validImages.length} 张图片`, 'success');
  }

  private readFileAsDataURL(file: File): Promise<string | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  private async handleDocumentFile(file: File): Promise<void> {
    const ext = file.name.split('.').pop()?.toLowerCase();
    const fileSizeMB = file.size / (1024 * 1024);

    // 文件大小警告
    if (fileSizeMB > 50) {
      this.toast.show(`文件过大(${fileSizeMB.toFixed(1)}MB)，可能导致浏览器卡顿`, 'warning', 4000);
    } else if (fileSizeMB > 20) {
      this.toast.show(`文件较大(${fileSizeMB.toFixed(1)}MB)，处理可能需要一些时间`, 'info', 3000);
    }

    this.toast.show(`正在处理: ${file.name}`, 'info', 2000);

    try {
      switch (ext) {
        case 'zip':
          await this.extractImagesFromZip(file);
          break;
        case 'pdf':
          await this.extractImagesFromPdf(file);
          break;
        case 'doc':
        case 'docx':
          await this.extractImagesFromDocx(file);
          break;
        case 'ppt':
        case 'pptx':
          await this.extractImagesFromPptx(file);
          break;
        default:
          this.toast.show('不支持的文档格式', 'error');
      }
    } catch (error) {
      this.logger.error('文档处理失败', error);
      if (fileSizeMB > 20) {
        this.toast.show('文档处理失败，文件可能过大，建议拆分后重试', 'error', 4000);
      } else {
        this.toast.show('文档处理失败，请重试', 'error');
      }
    }
  }

  private async extractImagesFromZip(file: File): Promise<void> {
    try {
      const zip = await JSZip.loadAsync(file);
      const images: string[] = [];
      const imageFiles: JSZip.JSZipObject[] = [];

      zip.forEach((relativePath: string, zipEntry: JSZip.JSZipObject) => {
        if (!zipEntry.dir && /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(relativePath)) {
          imageFiles.push(zipEntry);
        }
      });

      if (imageFiles.length === 0) {
        this.toast.show('ZIP文件中未找到图片', 'warning');
        return;
      }

      this.toast.show(`正在提取 ${imageFiles.length} 张图片...`, 'info');

      for (const zipEntry of imageFiles) {
        const blob = await zipEntry.async('blob');
        const dataUrl = await this.blobToDataURL(blob);
        if (dataUrl) images.push(dataUrl);
      }

      if (images.length > 0) {
        this.importedImages.push(...images);
        this.updatePreview();
        this.toast.show(`从ZIP中提取了 ${images.length} 张图片`, 'success');
      }
    } catch (error) {
      this.logger.error('ZIP解析失败', error);
      this.toast.show('ZIP文件解析失败', 'error');
    }
  }

  private async extractImagesFromPdf(file: File): Promise<void> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages;
      const images: string[] = [];

      // 页数警告
      if (numPages > 50) {
        this.toast.show(`PDF共${numPages}页，处理可能需要较长时间`, 'warning', 4000);
      } else {
        this.toast.show(`正在处理PDF，共 ${numPages} 页...`, 'info', 2000);
      }

      // 渲染每一页为图片
      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const scale = 2; // 2倍缩放以获得更清晰的图片
        const viewport = page.getViewport({ scale });

        // 创建canvas
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) continue;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        // 渲染页面到canvas
        await page.render({
          canvasContext: context,
          viewport: viewport,
        }).promise;

        // 转换为dataURL
        const dataUrl = canvas.toDataURL('image/png');
        images.push(dataUrl);

        // 大文件显示进度
        if (numPages > 10 && i % 10 === 0) {
          this.toast.show(`已处理 ${i}/${numPages} 页...`, 'info', 1500);
        }
      }

      if (images.length > 0) {
        this.importedImages.push(...images);
        this.updatePreview();
        this.toast.show(`从PDF中提取了 ${images.length} 页作为图片`, 'success', 3000);
      }
    } catch (error) {
      this.logger.error('PDF解析失败', error);
      this.toast.show('PDF文件解析失败', 'error', 3000);
    }
  }

  private getMimeType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      bmp: 'image/bmp',
    };
    return mimeTypes[ext || ''] || 'image/png';
  }

  private blobToDataURL(blob: Blob): Promise<string | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }

  private async extractImagesFromDocx(file: File): Promise<void> {
    // 检查是否为旧版.doc格式
    if (file.name.toLowerCase().endsWith('.doc') && !file.name.toLowerCase().endsWith('.docx')) {
      this.toast.show('不支持旧版.doc格式，请转换为.docx后再上传', 'warning', 4000);
      return;
    }

    try {
      const zip = await JSZip.loadAsync(file);
      const images = await this.extractImagesFromOfficeZip(zip, 'word/media/');

      if (images.length > 0) {
        this.importedImages.push(...images);
        this.updatePreview();
        this.toast.show(`从文档中提取了 ${images.length} 张图片`, 'success');
      } else {
        this.toast.show('文档中未找到图片', 'warning');
      }
    } catch (error) {
      this.logger.error('DOCX解析失败', error);
      this.toast.show('文档解析失败，请确保是有效的.docx文件', 'error');
    }
  }

  private async extractImagesFromPptx(file: File): Promise<void> {
    // 检查是否为旧版.ppt格式
    if (file.name.toLowerCase().endsWith('.ppt') && !file.name.toLowerCase().endsWith('.pptx')) {
      this.toast.show('不支持旧版.ppt格式，请转换为.pptx后再上传', 'warning', 4000);
      return;
    }

    try {
      const zip = await JSZip.loadAsync(file);
      const images = await this.extractImagesFromOfficeZip(zip, 'ppt/media/');

      if (images.length > 0) {
        this.importedImages.push(...images);
        this.updatePreview();
        this.toast.show(`从演示文稿中提取了 ${images.length} 张图片`, 'success');
      } else {
        this.toast.show('演示文稿中未找到图片', 'warning');
      }
    } catch (error) {
      this.logger.error('PPTX解析失败', error);
      this.toast.show('演示文稿解析失败，请确保是有效的.pptx文件', 'error');
    }
  }

  private async extractImagesFromOfficeZip(zip: JSZip, mediaPath: string): Promise<string[]> {
    const images: string[] = [];
    const imageEntries: JSZip.JSZipObject[] = [];

    zip.forEach((relativePath: string, zipEntry: JSZip.JSZipObject) => {
      if (
        !zipEntry.dir &&
        relativePath.startsWith(mediaPath) &&
        /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(relativePath)
      ) {
        imageEntries.push(zipEntry);
      }
    });

    for (const zipEntry of imageEntries) {
      const blob = await zipEntry.async('blob');
      const dataUrl = await this.blobToDataURL(blob);
      if (dataUrl) images.push(dataUrl);
    }

    return images;
  }

  private updatePreview(): void {
    const section = this.container?.querySelector('#importer-preview-section') as HTMLElement;
    const countEl = this.container?.querySelector('#importer-count');

    if (!section || !this.previewGrid || !countEl) return;

    const count = this.importedImages.length;
    countEl.textContent = String(count);

    if (count > 0) {
      section.style.display = 'block';
      this.previewGrid.innerHTML = this.importedImages
        .map(
          (img, idx) => `
        <div class="preview-item" data-index="${idx}" style="
          position: relative;
          aspect-ratio: 1;
          border-radius: 8px;
          overflow: hidden;
          cursor: pointer;
          transition: transform 0.2s ease;
        ">
          <img src="${img}" style="width: 100%; height: 100%; object-fit: cover;">
          <button class="remove-btn" data-index="${idx}" style="
            position: absolute;
            top: 4px;
            right: 4px;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background: rgba(0, 0, 0, 0.7);
            border: none;
            color: #fff;
            font-size: 12px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            opacity: 0;
            transition: opacity 0.2s ease;
          ">×</button>
        </div>
      `
        )
        .join('');

      // 绑定删除事件
      this.previewGrid.querySelectorAll('.preview-item').forEach((item) => {
        item.addEventListener('mouseenter', () => {
          const btn = item.querySelector('.remove-btn') as HTMLElement;
          if (btn) btn.style.opacity = '1';
        });
        item.addEventListener('mouseleave', () => {
          const btn = item.querySelector('.remove-btn') as HTMLElement;
          if (btn) btn.style.opacity = '0';
        });
      });

      this.previewGrid.querySelectorAll('.remove-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt((btn as HTMLElement).dataset.index || '0');
          this.importedImages.splice(idx, 1);
          this.updatePreview();
        });
      });
    } else {
      section.style.display = 'none';
    }
  }

  private showPanel(): void {
    const overlay = document.getElementById('image-importer-overlay');
    if (overlay) {
      overlay.style.opacity = '1';
      overlay.style.visibility = 'visible';
    }
    if (this.container) {
      this.container.style.opacity = '1';
      this.container.style.visibility = 'visible';
      this.container.style.transform = 'translate(-50%, -50%) scale(1)';
    }
  }

  private hidePanel(): void {
    const overlay = document.getElementById('image-importer-overlay');
    if (overlay) {
      overlay.style.opacity = '0';
      overlay.style.visibility = 'hidden';
    }
    if (this.container) {
      this.container.style.opacity = '0';
      this.container.style.visibility = 'hidden';
      this.container.style.transform = 'translate(-50%, -50%) scale(0.9)';
    }
  }

  private confirmImport(): void {
    if (this.importedImages.length === 0) {
      this.toast.show('请先添加图片', 'warning');
      return;
    }

    if (this.onImportCallback) {
      this.onImportCallback([...this.importedImages]);
    }

    this.toast.show(`成功导入 ${this.importedImages.length} 张图片`, 'success');
    this.importedImages = [];
    this.updatePreview();
    this.close();
  }

  private setupGlobalDragDrop(): void {
    // 全局拖放支持 - 当面板未打开时也可以拖放
    let dragCounter = 0;
    const globalDropOverlay = document.createElement('div');
    globalDropOverlay.id = 'global-drop-overlay';
    globalDropOverlay.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.8);
      backdrop-filter: blur(8px);
      z-index: 9999;
      display: none;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      gap: 16px;
    `;
    globalDropOverlay.innerHTML = `
      <div style="font-size: 72px; animation: bounce 1s ease infinite;">📥</div>
      <div style="color: #fff; font-size: 24px; font-weight: 600;">释放以添加图片</div>
      <div style="color: rgba(255,255,255,0.6); font-size: 14px;">支持批量添加图片文件</div>
    `;

    const style = document.createElement('style');
    style.textContent = `
      @keyframes bounce {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-10px); }
      }
    `;
    document.head.appendChild(style);
    document.body.appendChild(globalDropOverlay);

    document.addEventListener('dragenter', (e) => {
      if (this.isOpen) return;
      e.preventDefault();
      dragCounter++;
      if (dragCounter === 1) {
        globalDropOverlay.style.display = 'flex';
      }
    });

    document.addEventListener('dragleave', (e) => {
      if (this.isOpen) return;
      e.preventDefault();
      dragCounter--;
      if (dragCounter === 0) {
        globalDropOverlay.style.display = 'none';
      }
    });

    document.addEventListener('dragover', (e) => {
      if (this.isOpen) return;
      e.preventDefault();
    });

    document.addEventListener('drop', async (e) => {
      if (this.isOpen) return;
      e.preventDefault();
      dragCounter = 0;
      globalDropOverlay.style.display = 'none';

      const items = e.dataTransfer?.items;
      const files = e.dataTransfer?.files;

      if (items || files) {
        this.open();
        // 延迟处理，等待面板打开
        setTimeout(() => {
          if (items) {
            this.handleDropItems(items);
          } else if (files) {
            this.handleImageFiles(files);
          }
        }, 100);
      }
    });

    globalDropOverlay.addEventListener('dragover', (e) => e.preventDefault());
    globalDropOverlay.addEventListener('drop', async (e) => {
      e.preventDefault();
      dragCounter = 0;
      globalDropOverlay.style.display = 'none';

      const items = e.dataTransfer?.items;
      const files = e.dataTransfer?.files;

      if (items || files) {
        this.open();
        setTimeout(() => {
          if (items) {
            this.handleDropItems(items);
          } else if (files) {
            this.handleImageFiles(files);
          }
        }, 100);
      }
    });
  }
}
