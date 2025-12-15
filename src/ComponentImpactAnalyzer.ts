// src/ComponentImpactAnalyzer.ts
import { FileCollector } from './FileCollector.js';
import { PathResolver } from './PathResolver.js';
import { VueAnalyzer } from './analyzers/VueAnalyzer.js';
import { ReactAnalyzer } from './analyzers/ReactAnalyzer.js';
import { DependencyGraph } from './DependencyGraph.js';
import { ImpactAnalyzer } from './ImpactAnalyzer.js';
import { ConsoleReporter } from './reporters/ConsoleReporter.js';
import { HTMLReporter } from './reporters/HTMLReporter.js';
import type { AnalysisConfig, ImpactResult, ChangeAnalysis } from './types.js';
import { readFile } from 'fs/promises';

export class ComponentImpactAnalyzer {
  private config: AnalysisConfig;

  constructor(config: AnalysisConfig) {
    this.config = config;
  }

  async analyze(): Promise<ImpactResult[]> {
    console.log('🚀 开始分析组件影响范围...\n');

    // 1. 收集文件
    const fileCollector = new FileCollector();
    const files = await fileCollector.collectFiles(this.config);
    console.log(`📁 找到 ${files.length} 个源文件`);

    // 2. 初始化解析器
    const pathResolver = new PathResolver(this.config);
    const vueAnalyzer = new VueAnalyzer(pathResolver);
    const reactAnalyzer = new ReactAnalyzer(pathResolver);
    const dependencyGraph = new DependencyGraph(pathResolver);

    // 3. 分析每个文件
    console.log('🔍 分析文件依赖关系...');
    for (const file of files) {
      try {
        let dependencies;
        
        if (fileCollector.isVueFile(file)) {
          dependencies = await vueAnalyzer.parseComponent(file);
        } else if (fileCollector.isReactFile(file)) {
          dependencies = await reactAnalyzer.parseComponent(file);
        } else {
          continue;
        }

        dependencyGraph.addNode(file, dependencies);
      } catch (error) {
        console.warn(`分析文件失败: ${file}`, error);
      }
    }
    // mark target node in graph so reporters/visualizations can highlight it
    dependencyGraph.markTarget(this.config.targetComponent);

    // 4. 分析影响范围
    console.log('📊 计算影响范围...');
    const impactAnalyzer = new ImpactAnalyzer(dependencyGraph);
    const results = impactAnalyzer.analyzeImpact(this.config.targetComponent);
    const summary = impactAnalyzer.getSummary(results);

    // If git patch available, analyze change content and attach to summary
    if (this.config.gitPatchPath) {
      try {
        const patchText = await readFile(this.config.gitPatchPath, 'utf-8');
        const changeAnalysis: ChangeAnalysis = analyzePatch(patchText, this.config.gitStartCommit, this.config.gitPatchPath, this.config.targetComponent);
        // attach to summary so reporters can show it
        (summary as any).changeAnalysis = changeAnalysis;
        console.log('🔧 变更分析已生成:', changeAnalysis);
      } catch (err) {
        console.warn('读取或分析补丁文件失败:', err);
      }
    }

    // 5. 生成报告
    ConsoleReporter.report(results, this.config.targetComponent, summary);

    if (this.config.output === 'html' || this.config.output === 'both') {
      await HTMLReporter.generateReport(
        results,
        this.config.targetComponent,
        summary,
        this.config.projectRoot,
        dependencyGraph
      );
    }

    console.log('\n✅ 分析完成!');
    return results;
  }
}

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
    // comments
    if (/^(\/\/|\/\*|\*|<!--)/.test(s)) return 'comment';
    // import / require
    if (/\bimport\b|\brequire\(|\bfrom\b/.test(s)) return 'import';
    // style-related: css selectors, css property lines, class attribute or style prop
    // detect CSS selector lines like ".btn {" or "#id {", and typical CSS property lines like "color: red;" or "--var: value;"
    if (/^\s*[.#][\w-]+\b/.test(s) || /\bclass\s*=|className\s*=|<style|<\w+\s+style=|:\w+\s*=/.test(s) || /^\s*[a-z][a-z0-9-]*\s*:/i.test(s) || /\.(css|scss|less)\b/.test(filename || targetFilePath || '')) return 'style';
    // template/html tags (for vue) : element-like lines
    if (/^<\/?[a-zA-Z][\w-]*/.test(s) || /<\/?[A-Z][\w-]*/.test(s) || /v-|:\w+|\bprops?\b/.test(s)) return 'template';
    // typescript types / interfaces — be conservative: require 'interface'|'type' or a JS-style property/type annotation
    if (/\binterface\b|\btype\b/.test(s) || /^\s*(?:const|let|var|export)?\s*[\w$]+\s*:\s*[A-Za-z0-9_<>{}\[\]\|]+/.test(s)) return 'types';
    // export / component definition / functions
    if (/\bexport\b|\bfunction\b|=>|\bconst\b|\blet\b|\bvar\b|class\s+\w+|defineComponent|setup\(/.test(s)) return 'logic';
    // other
    return 'other';
  };

  // parse hunks to get per-hunk counts and better attribution
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line.startsWith('@@')) {
      // parse header like: @@ -a,b +c,d @@
      const header = line;
      let hAdded = 0;
      let hRemoved = 0;
      i += 1;
      // process following lines until next hunk or diff header
      while (i < lines.length && !(lines[i] ?? '').startsWith('@@') && !(lines[i] ?? '').startsWith('diff --git')) {
        const l = lines[i] ?? '';
        if (l.startsWith('+') && !l.startsWith('+++')) {
          added += 1;
          hAdded += 1;
          const content = l.substring(1);
          const t = classify(content, targetFilePath);
          addedByType[t] = (addedByType[t] || 0) + 1;

          // function detection
          if (/\bfunction\b|=>|\bclass\s+\w+/.test(content)) functionsAdded += 1;
          // props detection (vue)
          if (/\bprops\b|defineProps\(|this\.\$props|props:/.test(content)) propsAdded += 1;
          // imports
          if (/\bimport\b|\brequire\(/.test(content)) importsAdded += 1;
          // class usage: detect template class attributes (allow spaces), className, classList, and CSS selectors
          if (/\bclass\s*=|className\s*=|classList\b/.test(content) || /^\s*[.#][\w-]+\b/.test(content)) classUsageAdded += 1;
          // component tags (heuristic: tags starting with uppercase)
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
      continue; // don't increment i here because already advanced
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