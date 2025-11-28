// src/PathResolver.ts
import * as path from 'path';
import * as fs from 'fs';
import { createRequire } from 'module';
import type { AnalysisConfig } from './types.js';

// Simple, predictable path resolver that handles:
// - relative imports (./, ../)
// - basic alias replacement (e.g. @/ -> /abs/path)
// - trying common extensions and index files
export class PathResolver {
  private alias: Record<string, string>;
  private extensions = ['.js', '.jsx', '.ts', '.tsx', '.vue', '.json'];
  private projectRoot: string | undefined;

  constructor(config: AnalysisConfig) {
    this.alias = config.alias || {};
  this.projectRoot = config.projectRoot;
  }

  resolveImportPath(importPath: string, importer: string): string | null {
    // relative path
    if (importPath.startsWith('.')) {
      const base = path.resolve(path.dirname(importer));
      return this.tryResolveWithExtensions(path.resolve(base, importPath));
    }

    // alias path
    for (const [alias, aliasPath] of Object.entries(this.alias)) {
      if (importPath === alias || importPath.startsWith(alias + '/')) {
        const replaced = importPath.replace(alias, aliasPath);
        return this.tryResolveWithExtensions(path.resolve(replaced));
      }
    }

    // fallback to node resolution
    try {
      const req = createRequire(importer);
      return req.resolve(importPath);
    } catch (e) {
      return null;
    }
  }

  resolveComponentPath(componentName: string, currentFilePath: string): string | null {
    const possiblePaths = [
      `./${componentName}.vue`,
      `./${componentName}/index.vue`,
      `./components/${componentName}.vue`,
    ];

    for (const possiblePath of possiblePaths) {
      const resolved = this.resolveImportPath(possiblePath, currentFilePath);
      if (resolved) return resolved;
    }

    // try project-level components directory if projectRoot is available
    if (this.projectRoot) {
      const projectGuess = path.resolve(this.projectRoot, 'src', 'components', componentName + '.vue');
      const tryPath = this.tryResolveWithExtensions(projectGuess.replace(/\\/g, '/'));
      if (tryPath) return tryPath;
    }

    return null;
  }

  private tryResolveWithExtensions(basePath: string): string | null {
    // direct file
    if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) return basePath;

    // try adding extensions
    for (const ext of this.extensions) {
      if (fs.existsSync(basePath + ext)) return basePath + ext;
    }

    // try index files
    for (const ext of this.extensions) {
      const indexPath = path.join(basePath, 'index' + ext);
      if (fs.existsSync(indexPath)) return indexPath;
    }

    return null;
  }
}