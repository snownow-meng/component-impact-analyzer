import type { ChangeAnalysis } from './types.js';

export function analyzePatch(patchText: string, startCommit?: string, patchPath?: string, targetFilePath?: string): ChangeAnalysis {
  const lines = patchText.split(/\r?\n/);
  let added = 0;
  let removed = 0;
  const addedByType: Record<string, number> = {};
  const removedByType: Record<string, number> = {};

  let functionsAdded = 0;
  let functionsRemoved = 0;
  let propsAdded = 0;
  let propsRemoved = 0;
  let importsAdded = 0;
  let importsRemoved = 0;
  let classUsageAdded = 0;
  let classUsageRemoved = 0;
  let componentTagsAdded = 0;
  let componentTagsRemoved = 0;

  const hunks: Array<{ header: string; added: number; removed: number }> = [];

  const classify = (content: string, filename?: string): string => {
    const s = content.trim();
    if (!s) return 'blank';
    if (/^(\/\/|\/\*|\*|<!--)/.test(s)) return 'comment';
    if (/\bimport\b|\brequire\(|\bfrom\b/.test(s)) return 'import';
    if (/^\s*[.#][\w-]+\b/.test(s) || /\bclass\s*=|className\s*=|<style|<\w+\s+style=|:\w+\s*=/.test(s) || /^\s*[a-z][a-z0-9-]*\s*:/i.test(s) || /\.(css|scss|less)\b/.test(filename || targetFilePath || '')) return 'style';
    if (/^<\/?[a-zA-Z][\w-]*/.test(s) || /<\/?[A-Z][\w-]*/.test(s) || /v-|:\w+|\bprops?\b/.test(s)) return 'template';
    if (/\binterface\b|\btype\b/.test(s) || /^\s*(?:const|let|var|export)?\s*[\w$]+\s*:\s*[A-Za-z0-9_<>{}\[\]\|]+/.test(s)) return 'types';
    if (/\bexport\b|\bfunction\b|=>|\bconst\b|\blet\b|\bvar\b|class\s+\w+|defineComponent|setup\(/.test(s)) return 'logic';
    return 'other';
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line.startsWith('@@')) {
      const header = line;
      let hAdded = 0;
      let hRemoved = 0;
      i += 1;
      while (i < lines.length && !(lines[i] ?? '').startsWith('@@') && !(lines[i] ?? '').startsWith('diff --git')) {
        const l = lines[i] ?? '';
        if (l.startsWith('+') && !l.startsWith('+++')) {
          added += 1;
          hAdded += 1;
          const content = l.substring(1);
          const t = classify(content, targetFilePath);
          addedByType[t] = (addedByType[t] || 0) + 1;
          if (/\bfunction\b|=>|\bclass\s+\w+/.test(content)) functionsAdded += 1;
          if (/\bprops\b|defineProps\(|this\.\$props|props:/.test(content)) propsAdded += 1;
          if (/\bimport\b|\brequire\(/.test(content)) importsAdded += 1;
          if (/\bclass\s*=|className\s*=|classList\b/.test(content) || /^\s*[.#][\w-]+\b/.test(content)) classUsageAdded += 1;
          if (/^\s*<([A-Z][\w-]*)/.test(content)) componentTagsAdded += 1;
        } else if (l.startsWith('-') && !l.startsWith('---')) {
          removed += 1;
          hRemoved += 1;
          const content = l.substring(1);
          const t = classify(content, targetFilePath);
          removedByType[t] = (removedByType[t] || 0) + 1;
          if (/\bfunction\b|=>|\bclass\s+\w+/.test(content)) functionsRemoved += 1;
          if (/\bprops\b|defineProps\(|this\.\$props|props:/.test(content)) propsRemoved += 1;
          if (/\bimport\b|\brequire\(/.test(content)) importsRemoved += 1;
          if (/\bclass\s*=|className\s*=|classList\b/.test(content) || /^\s*[.#][\w-]+\b/.test(content)) classUsageRemoved += 1;
          if (/^\s*<([A-Z][\w-]*)/.test(content)) componentTagsRemoved += 1;
        }
        i += 1;
      }
      hunks.push({ header, added: hAdded, removed: hRemoved });
      continue;
    }
    i += 1;
  }

  const total = added + removed;
  return {
    startCommit,
    patchPath,
    addedLines: added,
    removedLines: removed,
    totalChangedLines: total,
    addedByType,
    removedByType,
    functionsAdded,
    functionsRemoved,
    propsAdded,
    propsRemoved,
    importsAdded,
    importsRemoved,
    classUsageAdded,
    classUsageRemoved,
    componentTagsAdded,
    componentTagsRemoved,
    hunks
  };
}
