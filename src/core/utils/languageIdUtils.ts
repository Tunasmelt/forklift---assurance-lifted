/**
 * Normalize language identifiers to canonical forms.
 * VS Code uses 'csharp' for C#, but some legacy code might reference 'c#'.
 * This utility ensures consistency throughout the codebase.
 */

export type SupportedLanguageId = 'typescript' | 'javascript' | 'python' | 'java' | 'csharp';

/**
 * Normalize a language ID to its canonical form.
 * @param langId - The language ID to normalize
 * @returns The canonical language ID, or undefined if not a supported language
 */
export function normalizeLanguageId(langId: string | undefined): SupportedLanguageId | undefined {
  if (!langId) {
    return undefined;
  }

  const normalized = langId.toLowerCase();

  // Map common variants to canonical forms
  const map: Record<string, SupportedLanguageId> = {
    // TypeScript & JavaScript
    'typescript': 'typescript',
    'ts': 'typescript',
    'javascript': 'javascript',
    'js': 'javascript',
    // Python
    'python': 'python',
    'py': 'python',
    // Java
    'java': 'java',
    // C#
    'csharp': 'csharp',
    'c#': 'csharp',
    'cs': 'csharp'
  };

  return map[normalized];
}

/**
 * Check if a language ID is supported by Fork Lift.
 * @param langId - The language ID to check
 * @returns true if the language is supported
 */
export function isSupportedLanguage(langId: string | undefined): boolean {
  return normalizeLanguageId(langId) !== undefined;
}

/**
 * Get list of all supported language IDs (canonical forms).
 * @returns Array of canonical language IDs
 */
export function getSupportedLanguages(): SupportedLanguageId[] {
  return ['typescript', 'javascript', 'python', 'java', 'csharp'];
}
