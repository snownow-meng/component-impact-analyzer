// src/analyzers/VueAnalyzer.ts
import { parse } from '@vue/compiler-sfc';
import * as parser from '@babel/parser';
import { createRequire } from 'module';
import { readFile } from 'fs/promises';
import type { FileDependencies, ComponentDependency } from '../types.js';
import { PathResolver } from '../PathResolver.js';

export class VueAnalyzer {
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
      const { descriptor } = parse(content);

      // 分析 template 中的组件
      if (descriptor.template) {
        const templateComponents = this.analyzeTemplate(descriptor.template.content, filePath);
        dependencies.components.push(...templateComponents);
      }

      // 分析 script 中的导入和组件使用
      if (descriptor.script || descriptor.scriptSetup) {
        const scriptContent = descriptor.script?.content || descriptor.scriptSetup?.content || '';
        const scriptDeps = this.analyzeScript(scriptContent, filePath);
        dependencies.imports.push(...scriptDeps.imports);
        dependencies.components.push(...scriptDeps.components);
      }

    } catch (error) {
      console.warn(`解析 Vue 文件失败: ${filePath}`, error);
    }

    return dependencies;
  }

  private analyzeTemplate(templateContent: string, filePath: string): ComponentDependency[] {
    const components: ComponentDependency[] = [];
    
    // 简单的正则匹配组件标签（实际项目中可以使用更复杂的解析）
    const componentTagRegex = /<([A-Z][a-zA-Z0-9]*)(?:\s|>)/g;
    let match;
    
    while ((match = componentTagRegex.exec(templateContent)) !== null) {
      const componentName = match[1];
      if (componentName && !['template', 'script', 'style'].includes(componentName)) {
        const resolvedPath = this.pathResolver.resolveComponentPath(componentName, filePath);
        if (resolvedPath) {
          components.push({
            name: componentName,
            source: resolvedPath,
            type: 'component'
          });
        }
      }
    }
    
    return components;
  }

  private analyzeScript(scriptContent: string, filePath: string): { 
    imports: ComponentDependency[]; 
    components: ComponentDependency[]; 
  } {
    const imports: ComponentDependency[] = [];
    const components: ComponentDependency[] = [];

    try {
      const ast = parser.parse(scriptContent, {
        sourceType: 'module',
        plugins: ['typescript', 'jsx']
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
              imports.push({
                name,
                source,
                type: 'import'
              });
            }
          });
        },

        VariableDeclarator(path: any) {
          if (path.node.init?.type === 'CallExpression' && 
              path.node.init.callee.type === 'Identifier' &&
              path.node.init.callee.name === 'defineComponent' &&
              path.node.id.type === 'Identifier') {
            
            components.push({
              name: path.node.id.name,
              source: filePath,
              type: 'component'
            });
          }
        }
      });

    } catch (error) {
      console.warn(`解析 Vue script 失败: ${filePath}`, error);
    }

    return { imports, components };
  }
}