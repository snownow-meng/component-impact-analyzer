// src/FileCollector.ts
import fg from 'fast-glob';
import type { AnalysisConfig } from './types.js';

export class FileCollector {
  async collectFiles(config: AnalysisConfig): Promise<string[]> {
    const { projectRoot, extensions, exclude } = config;
    
    const patterns = extensions.map(ext => `**/*${ext}`);
    const ignorePatterns = exclude.map(dir => `**/${dir}/**`);
    
    const files = await fg(patterns, {
      cwd: projectRoot,
      ignore: ignorePatterns,
      absolute: true,
      onlyFiles: true
    });
    
    return files;
  }

  isVueFile(filePath: string): boolean {
    return filePath.endsWith('.vue');
  }

  isReactFile(filePath: string): boolean {
    return /\.(jsx|tsx|js|ts)$/.test(filePath) && 
           !filePath.endsWith('.d.ts') &&
           !filePath.includes('.test.') &&
           !filePath.includes('.spec.');
  }
}