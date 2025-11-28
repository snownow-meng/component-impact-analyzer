// src/ImpactAnalyzer.ts
import { DependencyGraph } from './DependencyGraph.js';
import type { ImpactResult } from './types.js';
import * as path from 'path';

export class ImpactAnalyzer {
  private graph: DependencyGraph;

  constructor(graph: DependencyGraph) {
    this.graph = graph;
  }

  analyzeImpact(targetComponentPath: string): ImpactResult[] {
    const impactedFiles = this.graph.findImpactScope(targetComponentPath);
    const results: ImpactResult[] = [];

    for (const filePath of impactedFiles) {
      const impactType = this.determineImpactType(filePath, targetComponentPath);
      const dependencyChain = this.graph.getDependencyChain(targetComponentPath, filePath);
  const rawDistance = dependencyChain.length - 1;
  const distance = rawDistance >= 1 ? rawDistance : 1; // normalize minimum distance to 1
      // compute business metrics
      const componentType = this.inferComponentType(filePath);
      const impactedPages = this.countImpactedPages(filePath);

  const score = this.calculateImpactScore(impactType, distance, dependencyChain, filePath, componentType, impactedPages);

      results.push({
        filePath,
        impactType,
        distance,
        componentType,
        impactedPages,
        score,
        dependencyChain
      });
    }

    // 按影响分数排序
    return results.sort((a, b) => b.score - a.score);
  }

  private determineImpactType(filePath: string, targetPath: string): ImpactResult['impactType'] {
    const node = this.graph.getNode(filePath);
    if (!node) return 'indirect';

    // 检查是否是直接依赖：比较规范化路径是否与目标组件路径相等
    const normalizedTarget = path.resolve(targetPath).split(path.sep).join('/');
    const directDependency = node.dependencies.some(dep => {
      try {
        const depSourceRaw = (dep as any).source as string | undefined;
        if (!depSourceRaw) return false;

        const resolvedDep = path.isAbsolute(depSourceRaw)
          ? path.resolve(depSourceRaw)
          : path.resolve(path.dirname(filePath), depSourceRaw);

        // normalize separators for comparison
        const normResolved = resolvedDep.split(path.sep).join('/');

        return normResolved === normalizedTarget;
      } catch (e) {
        return false;
      }
    });

    if (directDependency) return 'direct';

    // 检查是否是样式文件
    if (filePath.endsWith('.css') || filePath.endsWith('.scss') || filePath.endsWith('.less')) {
      return 'style';
    }

    // 检查是否是工具函数
    if (filePath.includes('/utils/') || filePath.includes('/helpers/')) {
      return 'util';
    }

    return 'indirect';
  }

  private calculateImpactScore(
    impactType: ImpactResult['impactType'], 
    distance: number, 
    _chain: string[],
    filePath: string,
    componentType?: string,
    impactedPages?: number
  ): number {
    // New scoring design (0-100):
    // 1) base weight by impact type
    // 2) distance decay (exponential) -> multiplier
    // 3) chain-length penalty (long chains reduce impact)
    // 4) fan-in boost: files depended upon by many others get a small boost
    // 5) clamp to [0,100]

    // base weights
    // tuned base weights (lower direct baseline to avoid always-high 100)
    const baseMap: Record<string, number> = {
      direct: 75,
      indirect: 55,
      style: 35,
      util: 25
    };

    const base = baseMap[impactType] ?? 50;

    // distance decay: stronger decay for larger distances
    // multiplier = exp(-lambda * (distance - 1)), distance is >=1
  const lambda = 1.0; // stronger decay so distance>1 reduces score faster
    const distanceMultiplier = Math.exp(-lambda * (distance - 1));

    // fan-in boost: how many direct dependents this file has (local importance)
    let fanIn = 0;
    try {
      const node = this.graph.getNode(filePath);
      fanIn = node ? node.dependents.size : 0;
    } catch (e) {
      fanIn = 0;
    }
  // small boost per dependent, capped at +30%
  const fanInBoost = 1 + Math.min(0.3, fanIn * 0.03);

    // combine
    // business dimension adjustments
    // componentType influence (e.g., 'page' > 'layout' > 'widget')
  const typeBoostMap: Record<string, number> = {
      page: 1.15,
      layout: 1.08,
      widget: 1.03,
      default: 1
    };
  let typeBoost: number = typeBoostMap.default ?? 1;
  if (componentType && Object.prototype.hasOwnProperty.call(typeBoostMap, componentType)) {
    // safe read because we checked the key exists
    typeBoost = (typeBoostMap as any)[componentType] as number;
  }

    // impactedPages multiplier: if this file affects many pages, increase importance (log scale)
  // impactedPages multiplier: modest log-scaled boost, capped at +50%
  const pagesBoost = impactedPages && impactedPages > 0 ? (1 + Math.min(0.5, Math.log10(impactedPages + 1) * 0.15)) : 1;

  let score = base * distanceMultiplier * fanInBoost * typeBoost * pagesBoost;

    // clamp and round
    score = Math.max(0, Math.min(100, score));
    return Math.round(score * 100) / 100;
  }

  getHighImpactFiles(results: ImpactResult[], threshold: number = 70): ImpactResult[] {
    return results.filter(result => result.score >= threshold);
  }

  getSummary(results: ImpactResult[]): {
    total: number;
    direct: number;
    highImpact: number;
    averageScore: number;
  } {
    const direct = results.filter(r => r.impactType === 'direct').length;
    const highImpact = this.getHighImpactFiles(results).length;
  const averageScore = results.length > 0 ? results.reduce((sum, r) => sum + r.score, 0) / results.length : 0;

    return {
      total: results.length,
      direct,
      highImpact,
      averageScore: Math.round(averageScore * 100) / 100
    };
  }

  // Infer business-oriented component type from file path
  private inferComponentType(filePath: string): string | undefined {
    const p = filePath.toLowerCase();
    if (p.includes('/pages/') || p.includes('/views/') || p.endsWith('.page.vue')) return 'page';
    if (p.includes('/layout/') || p.includes('/layouts/')) return 'layout';
    if (p.includes('/components/') || p.includes('/widgets/')) return 'widget';
    return undefined;
  }

  // Count how many page files (under /pages/) depend (directly or indirectly) on this file
  private countImpactedPages(filePath: string): number {
    const allNodes = this.graph.getAllNodes();
    let count = 0;

    for (const node of allNodes) {
      const p = node.filePath.toLowerCase();
      if (p.includes('/pages/') || p.includes('/views/')) {
        // check if node depends (via chain) on filePath
        const chain = this.graph.getDependencyChain(filePath, node.filePath);
        if (chain && chain.length > 0) count += 1;
      }
    }

    return count;
  }
}