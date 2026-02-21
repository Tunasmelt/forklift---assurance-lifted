import * as vscode from 'vscode';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogContext {
  filePath?: string;
  operation?: string;
  patchId?: string;
  [key: string]: string | number | boolean | undefined;
}

export class ForkLiftLogger {
  private isDebugMode = false;

  constructor(private readonly channel: vscode.OutputChannel) {
    this.isDebugMode = vscode.workspace.getConfiguration('forklift.debug').get('verbose', false);
  }

  private formatMessage(level: LogLevel, message: string, context?: LogContext, error?: unknown): string {
    const timestamp = new Date().toISOString().split('T')[1];
    const contextStr = context && Object.keys(context).length > 0
      ? ` | ${Object.entries(context)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}`
      : '';
    const errorStr = error instanceof Error ? ` | ${error.message}` : (error ? ` | ${String(error)}` : '');
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}${errorStr}`;
  }

  private splitContextAndError(contextOrError?: LogContext | unknown, maybeError?: unknown): { context?: LogContext; error?: unknown } {
    if (maybeError !== undefined) {
      return { context: contextOrError as LogContext | undefined, error: maybeError };
    }
    if (contextOrError instanceof Error) {
      return { error: contextOrError };
    }
    if (typeof contextOrError === 'object' && contextOrError !== null) {
      return { context: contextOrError as LogContext };
    }
    if (contextOrError !== undefined) {
      return { error: contextOrError };
    }
    return {};
  }

  public debug(message: string, contextOrError?: LogContext | unknown, error?: unknown): void {
    const parts = this.splitContextAndError(contextOrError, error);
    if (this.isDebugMode) {
      this.channel.appendLine(this.formatMessage('debug', message, parts.context, parts.error));
    }
  }

  public info(message: string, contextOrError?: LogContext | unknown): void {
    const parts = this.splitContextAndError(contextOrError, undefined);
    this.channel.appendLine(this.formatMessage('info', message, parts.context, parts.error));
  }

  public warn(message: string, contextOrError?: LogContext | unknown, error?: unknown): void {
    const parts = this.splitContextAndError(contextOrError, error);
    this.channel.appendLine(this.formatMessage('warn', message, parts.context, parts.error));
  }

  public error(message: string, contextOrError?: LogContext | unknown, error?: unknown): void {
    const parts = this.splitContextAndError(contextOrError, error);
    this.channel.appendLine(this.formatMessage('error', message, parts.context, parts.error));
  }

  public show(): void {
    this.channel.show(true);
  }
}

export function createLogger(context: vscode.ExtensionContext): ForkLiftLogger {
  const channel = vscode.window.createOutputChannel('Fork Lift');
  context.subscriptions.push(channel);
  return new ForkLiftLogger(channel);
}
