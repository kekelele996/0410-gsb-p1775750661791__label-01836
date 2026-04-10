type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export class Logger {
  private module: string;
  private static enabled = true;

  constructor(module: string) {
    this.module = module;
  }

  private log(level: LogLevel, message: string, ...args: unknown[]): void {
    if (!Logger.enabled) return;

    const timestamp = new Date().toISOString().split('T')[1].slice(0, 12);
    const prefix = `[${timestamp}] [${this.module}]`;

    const styles: Record<LogLevel, string> = {
      debug: 'color: #888',
      info: 'color: #4fc3f7',
      warn: 'color: #ffb74d',
      error: 'color: #ef5350',
    };

    console[level](`%c${prefix} ${message}`, styles[level], ...args);
  }

  debug(message: string, ...args: unknown[]): void {
    this.log('debug', message, ...args);
  }

  info(message: string, ...args: unknown[]): void {
    this.log('info', message, ...args);
  }

  warn(message: string, ...args: unknown[]): void {
    this.log('warn', message, ...args);
  }

  error(message: string, ...args: unknown[]): void {
    this.log('error', message, ...args);
  }

  static enable(): void {
    Logger.enabled = true;
  }

  static disable(): void {
    Logger.enabled = false;
  }
}
