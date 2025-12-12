// src/cli.ts (shebang removed; compiled CLI will be emitted to dist/cli.js and used in package.json bin)
import { Command } from 'commander';
import { ComponentImpactAnalyzer } from './ComponentImpactAnalyzer.js';
import type { AnalysisConfig } from './types.js';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as readline from 'readline';
import { mkdir, writeFile } from 'fs/promises';

const execAsync = promisify(exec);

const program = new Command();

program
  .name('impact-analyzer')
  .description('分析组件修改的影响范围')
  .version('1.0.0');

program
  .argument('[component]', '要分析的目标组件路径（可选，若使用 --gui 可留空）')
  .option('-p, --project <path>', '项目根目录', process.cwd())
  .option('-e, --extensions <extensions...>', '文件扩展名', ['.vue', '.js', '.jsx', '.ts', '.tsx'])
  .option('-x, --exclude <dirs...>', '排除的目录', ['node_modules', 'dist', 'test', 'tests'])
  .option('-o, --output <type>', '输出类型: console, html, both', 'console')
  .option('--alias <alias>', '路径别名，格式: "@:src,@components:src/components"')
  .option('--gui', '打开交互式可视化选择界面（在 Windows 上使用本机对话框）')
  .action(async (component, options) => {
    try {
      // 如果使用 GUI 模式，则通过本机对话框选择项目根目录和目标文件
      if (options.gui) {
        // Helper to run PowerShell and show FolderBrowserDialog
        const selectFolder = async (): Promise<string> => {
          const ps = `Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.SelectedPath = (Get-Location).Path; $f.ShowDialog() | Out-Null; Write-Output $f.SelectedPath`;
          const { stdout } = await execAsync(`powershell -NoProfile -Command "${ps.replace(/"/g, '\\"')}"`);
          return stdout ? String(stdout).trim() : '';
        };

        // Helper to run PowerShell OpenFileDialog with initial directory and filter
        const selectFile = async (initialDir: string): Promise<string> => {
          const filter = "Vue files (*.vue)|*.vue|JS/TS files (*.js;*.ts;*.jsx;*.tsx)|*.js;*.ts;*.jsx;*.tsx|All files (*.*)|*.*";
          const ps = `Add-Type -AssemblyName System.Windows.Forms; $ofd = New-Object System.Windows.Forms.OpenFileDialog; $ofd.InitialDirectory = '${initialDir.replace(/'/g, "''")}'; $ofd.Filter = '${filter.replace(/'/g, "''")}'; $ofd.Multiselect = $false; $ofd.ShowDialog() | Out-Null; Write-Output $ofd.FileName`;
          const { stdout } = await execAsync(`powershell -NoProfile -Command "${ps.replace(/"/g, '\\"')}"`);
          return stdout ? String(stdout).trim() : '';
        };

        console.log('🖼️ 打开可视化选择界面...');
        const projectRoot = await selectFolder();
        if (!projectRoot) {
          console.error('未选择项目根目录，已取消。');
          process.exit(1);
        }

        console.log(`已选择项目根目录: ${projectRoot}`);
        const targetFile = await selectFile(projectRoot);
        if (!targetFile) {
          console.error('未选择目标文件，已取消。');
          process.exit(1);
        }

        console.log(`已选择目标文件: ${targetFile}`);

        // 将选择结果覆盖 component 和 project 选项
        component = targetFile;
        options.project = projectRoot;
        // GUI 模式下默认也生成 HTML 报告，方便可视化查看
        if (!options.output || options.output === 'console') {
          options.output = 'both';
        }
      }

      // 若未提供 component 且未使用 GUI，则报错并退出
      if (!component && !options.gui) {
        console.error('❌ 错误: 需要指定目标组件路径，或使用 --gui 来交互选择。');
        process.exit(1);
      }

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

      // 如果是 GUI 模式，提供选择 git 起始提交的交互
      if (options.gui) {
        try {
          const projectRoot = config.projectRoot;
          // Use plain git log via node to avoid encoding issues; present a numbered list in terminal for selection
          const { stdout: commitsRaw } = await execAsync(
            `git log --pretty=format:"%H %ad %s" --date=short -n 200`,
            { cwd: projectRoot, encoding: 'utf8', maxBuffer: 1024 * 1024 }
          );

          const commits = (commitsRaw || '').split(/\r?\n/).filter(Boolean);
          if (commits.length === 0) {
            console.log('未找到任何 git 提交，跳过 git 变更获取。');
          } else {
            console.log('\n请选择起始提交（分析范围为 选择的提交..HEAD）：');
            commits.forEach((c, i) => console.log(`${i + 1}. ${c}`));

            const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
            const question = (q: string) => new Promise<string>(resolve => rl.question(q, resolve));
            const answer = await question('输入序号 (回车跳过): ');
            rl.close();

            const idx = parseInt((answer || '').trim(), 10);
            if (!isNaN(idx) && idx >= 1 && idx <= commits.length) {
              const chosenLine = commits[idx - 1];
              if (chosenLine) {
                const startCommit = chosenLine.split(/\s+/)[0];
                config.gitStartCommit = startCommit;

                // get patch for the target file in range <startCommit>..HEAD using git directly (UTF-8)
                const relPath = path.relative(config.projectRoot, config.targetComponent);
                const { stdout: patchOutput } = await execAsync(
                  `git log --pretty=format:"%H %ad %s" --date=short -p ${startCommit}..HEAD -- "${relPath.replace(/"/g, '\\"')}"`,
                  { cwd: projectRoot, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
                );

                // save patch to .impact-history/<filename>-<start>.patch
                const historyDir = path.resolve(config.projectRoot, '.impact-history');
                await mkdir(historyDir, { recursive: true });
                const base = path.basename(config.targetComponent).replace(/[^a-zA-Z0-9._-]/g, '_');
                const shortId = startCommit ? startCommit.slice(0, 8) : 'unknown';
                const patchFileName = `${base}-${shortId}.patch`;
                const patchPath = path.join(historyDir, patchFileName);
                await writeFile(patchPath, patchOutput || '', 'utf-8');
                config.gitPatchPath = patchPath;
                console.log(`📦 已保存补丁到: ${patchPath}`);
              } else {
                console.log('未选择有效提交，跳过 git 变更获取。');
              }
            } else {
              console.log('未选择有效序号，跳过 git 变更获取。');
            }
          }
        } catch (err) {
          console.warn('尝试获取 git 提交/补丁时发生错误:', err);
        }
      }

      const analyzer = new ComponentImpactAnalyzer(config);
      await analyzer.analyze();

      // 若为 GUI 模式，自动在默认浏览器中打开生成的 HTML 报告
      if (options.gui) {
        try {
          const reportPath = path.resolve(options.project, 'impact-analysis-report.html');
          // Use cmd start to open default browser on Windows
          await execAsync(`cmd /c start "" "${reportPath.replace(/"/g, '\\"')}"`);
          console.log('已在默认浏览器中打开报告。');
        } catch (err) {
          console.warn('尝试打开报告时发生错误:', err);
        }
      }

    } catch (error) {
      console.error('❌ 分析失败:', error);
      process.exit(1);
    }
  });

program.parse();