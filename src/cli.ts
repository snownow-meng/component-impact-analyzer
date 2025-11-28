// src/cli.ts (shebang removed; compiled CLI will be emitted to dist/cli.js and used in package.json bin)
import { Command } from 'commander';
import { ComponentImpactAnalyzer } from './ComponentImpactAnalyzer.js';
import type { AnalysisConfig } from './types.js';
import * as path from 'path';

const program = new Command();

program
  .name('impact-analyzer')
  .description('分析组件修改的影响范围')
  .version('1.0.0');

program
  .argument('<component>', '要分析的目标组件路径')
  .option('-p, --project <path>', '项目根目录', process.cwd())
  .option('-e, --extensions <extensions...>', '文件扩展名', ['.vue', '.js', '.jsx', '.ts', '.tsx'])
  .option('-x, --exclude <dirs...>', '排除的目录', ['node_modules', 'dist', 'test', 'tests'])
  .option('-o, --output <type>', '输出类型: console, html, both', 'console')
  .option('--alias <alias>', '路径别名，格式: "@:src,@components:src/components"')
  .action(async (component, options) => {
    try {
      // 解析别名配置
      const alias: Record<string, string> = {};
      if (options.alias) {
        options.alias.split(',').forEach((pair: string) => {
          const [key, value] = pair.split(':');
          if (key && value) {
            alias[key] = path.resolve(options.project, value);
          }
        });
      }

      const config: AnalysisConfig = {
        targetComponent: path.resolve(component),
        projectRoot: path.resolve(options.project),
        extensions: options.extensions,
        exclude: options.exclude,
        output: options.output,
        alias
      };

      const analyzer = new ComponentImpactAnalyzer(config);
      await analyzer.analyze();

    } catch (error) {
      console.error('❌ 分析失败:', error);
      process.exit(1);
    }
  });

program.parse();