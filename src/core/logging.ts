import * as vscode from 'vscode';

export class ForkLiftLogger {
  constructor(private readonly channel: vscode.OutputChannel) {}

  public error(message: string, error?: unknown): void {
    const suffix = error instanceof Error ? `: ${error.message}` : '';
    this.channel.appendLine(`[ERROR] ${message}${suffix}`);
  }
}

export function createLogger(context: vscode.ExtensionContext): ForkLiftLogger {
  const channel = vscode.window.createOutputChannel('Fork Lift');
  context.subscriptions.push(channel);
  return new ForkLiftLogger(channel);
}
