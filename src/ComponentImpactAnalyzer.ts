// src/ComponentImpactAnalyzer.ts
import { FileCollector } from './FileCollector.js';
import { PathResolver } from './PathResolver.js';
import { VueAnalyzer } from './analyzers/VueAnalyzer.js';
import { ReactAnalyzer } from './analyzers/ReactAnalyzer.js';
import { DependencyGraph } from './DependencyGraph.js';
import { ImpactAnalyzer } from './ImpactAnalyzer.js';
import { ConsoleReporter } from './reporters/ConsoleReporter.js';
import { HTMLReporter } from './reporters/HTMLReporter.js';
import type { AnalysisConfig, ImpactResult } from './types.js';
import * as path from 'path';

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
        // only analyze files under the configured project root
        const relative = path.relative(this.config.projectRoot, file);
        if (relative.startsWith('..') || path.isAbsolute(relative) && relative.startsWith('..')) {
          continue;
        }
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

  // 4. 分析影响范围
  console.log('📊 计算影响范围...');
  const impactAnalyzer = new ImpactAnalyzer(dependencyGraph);
    const results = impactAnalyzer.analyzeImpact(this.config.targetComponent);
    const summary = impactAnalyzer.getSummary(results);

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