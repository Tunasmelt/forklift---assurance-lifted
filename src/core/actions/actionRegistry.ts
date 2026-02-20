export const ACTION_GENERATE_TESTS = 'generateUnitTests';

export function listActionsForLanguage(languageId: string): string[] {
  if (['typescript', 'javascript', 'python'].includes(languageId)) {
    return [ACTION_GENERATE_TESTS];
  }
  return [];
}
