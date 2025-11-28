// src/reporters/ConsoleReporter.ts
import chalk from 'chalk';
import type { ImpactResult } from '../types.js';

export class ConsoleReporter {
  static report(results: ImpactResult[], targetComponent: string, summary: any): void {
    console.log('\n' + chalk.bold.blue('🔍 组件影响范围分析结果'));
    console.log(chalk.gray(`目标组件: ${targetComponent}`));
  console.log(chalk.gray('='.repeat(80) + '\n'));

    // 摘要信息
    console.log(chalk.bold('📊 分析摘要:'));
    console.log(`   总影响文件: ${chalk.bold(summary.total)} 个`);
    console.log(`   直接依赖: ${chalk.bold(summary.direct)} 个`);
    console.log(`   高风险文件: ${chalk.bold(summary.highImpact)} 个`);
    console.log(`   平均风险分数: ${chalk.bold(summary.averageScore)}`);
    console.log('');

    // 详细结果
    console.log(chalk.bold('📋 详细影响范围:'));
    
    results.forEach((result, index) => {
      const rank = index + 1;
      const icon = this.getImpactIcon(result.impactType);
      const color = this.getImpactColor(result.score);
      
      console.log(`\n${icon} ${chalk.bold(`#${rank} ${result.filePath}`)}`);
      console.log(`   影响类型: ${this.getImpactTypeText(result.impactType)}`);
      console.log(`   依赖距离: ${result.distance}`);
  console.log(`   风险分数: ${color(String(result.score))}`);
      
      if (result.dependencyChain.length > 0) {
        console.log(`   依赖链: ${result.dependencyChain.join(' → ')}`);
      }
    });

  console.log('\n' + chalk.gray('='.repeat(80)));
  }

  private static getImpactIcon(impactType: string): string {
    switch (impactType) {
      case 'direct': return '🔴';
      case 'indirect': return '🟡';
      case 'style': return '🔵';
      case 'util': return '🟢';
      default: return '⚪';
    }
  }

  private static getImpactColor(score: number): (text: string) => string {
    if (score >= 80) return chalk.red;
    if (score >= 60) return chalk.yellow;
    if (score >= 40) return chalk.blue;
    return chalk.green;
  }

  private static getImpactTypeText(impactType: string): string {
    switch (impactType) {
      case 'direct': return '直接依赖';
      case 'indirect': return '间接依赖';
      case 'style': return '样式依赖';
      case 'util': return '工具函数';
      default: return '未知';
    }
  }
}
