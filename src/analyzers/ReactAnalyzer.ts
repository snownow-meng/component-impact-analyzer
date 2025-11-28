// src/analyzers/ReactAnalyzer.ts
import * as parser from '@babel/parser';
import { createRequire } from 'module';
import { readFile } from 'fs/promises';
import type { FileDependencies } from '../types.js';
import { PathResolver } from '../PathResolver.js';

export class ReactAnalyzer {
  private pathResolver: PathResolver;

  constructor(pathResolver: PathResolver) {
    this.pathResolver = pathResolver;
  }

  async parseComponent(filePath: string): Promise<FileDependencies> {
  const content = await readFile(filePath, 'utf-8');
    
    const dependencies: FileDependencies = {
      filePath,
      components: [],
      imports: [],
      exports: []
    };

    try {
      const ast = parser.parse(content, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript']
      });

      const req = createRequire(import.meta.url);
      const babelTraverse = req('@babel/traverse');
      const traverseFn = (babelTraverse && (babelTraverse.default ?? babelTraverse)) as any;

      if (typeof traverseFn !== 'function') {
        throw new TypeError('traverseFn is not a function');
      }

      traverseFn(ast, {
        ImportDeclaration(path: any) {
          const source = path.node.source.value;
          path.node.specifiers.forEach((specifier: any) => {
            let name = '';
            if (specifier.type === 'ImportDefaultSpecifier') {
              name = specifier.local.name;
            } else if (specifier.type === 'ImportSpecifier') {
              name = specifier.local.name;
            }

            if (name) {
              dependencies.imports.push({
                name,
                source,
                type: 'import'
              });
            }
          });
        },

        JSXElement(path: any) {
          const elementName = path.node.openingElement.name;
          if (elementName.type === 'JSXIdentifier' && /^[A-Z]/.test(elementName.name)) {
            const componentName = elementName.name;
            
            dependencies.components.push({
              name: componentName,
              source: filePath, // 需要后续解析实际路径
              type: 'component'
            });
          }
        },

        ExportDefaultDeclaration(path: any) {
          if (path.node.declaration.type === 'Identifier') {
            dependencies.exports.push({
              name: path.node.declaration.name,
              source: filePath,
              type: 'export'
            });
          }
        },

        ExportNamedDeclaration(path: any) {
          path.node.specifiers?.forEach((specifier: any) => {
            if (specifier.type === 'ExportSpecifier') {
              dependencies.exports.push({
                name: specifier.local.name,
                source: filePath,
                type: 'export'
              });
            }
          });
        }
      });

      // 解析组件实际路径
      await this.resolveComponentPaths(dependencies, filePath);

    } catch (error) {
      console.warn(`解析 React 文件失败: ${filePath}`, error);
    }

    return dependencies;
  }

  private async resolveComponentPaths(dependencies: FileDependencies, filePath: string): Promise<void> {
    for (const component of dependencies.components) {
      // 在 imports 中查找对应的组件
  const importInfo = dependencies.imports.find((imp: any) => imp.name === component.name);
      if (importInfo) {
        const resolvedPath = this.pathResolver.resolveImportPath(importInfo.source, filePath);
        if (resolvedPath) {
          component.source = resolvedPath;
        }
      } else {
        // 可能是本地定义的组件
        component.source = filePath;
      }
    }
  }
}