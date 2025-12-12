// src/DependencyGraph.ts
import type { DependencyNode, FileDependencies } from './types.js';
import { PathResolver } from './PathResolver.js';
import * as path from 'path';

function normalizePath(p: string): string {
  // produce absolute path and use forward slashes for consistent map keys
  try {
    const abs = path.isAbsolute(p) ? path.resolve(p) : path.resolve(p);
    return abs.split(path.sep).join('/');
  } catch (e) {
    return p;
  }
}

export class DependencyGraph {
  private nodes: Map<string, DependencyNode> = new Map();
  private edges: Map<string, Set<string>> = new Map();
  private pathResolver: PathResolver;

  constructor(pathResolver: PathResolver) {
    this.pathResolver = pathResolver;
  }

  addNode(filePath: string, dependencies: FileDependencies): void {
    const normalizedFilePath = normalizePath(filePath);

    const node: DependencyNode = {
      filePath: normalizedFilePath,
      dependencies: [...dependencies.components, ...dependencies.imports],
      dependents: new Set()
    };

    // If a placeholder node already exists (created when other files referenced this file
    // before it was analyzed), preserve its dependents set so we don't lose transitive edges.
    const existing = this.nodes.get(normalizedFilePath);
    if (existing) {
      node.dependents = existing.dependents;
    }

    this.nodes.set(normalizedFilePath, node);

    // Preserve any existing edges (dependents) previously recorded for this path
    if (!this.edges.has(normalizedFilePath)) {
      this.edges.set(normalizedFilePath, new Set());
    }

    // 建立依赖关系
    this.buildDependencies(node);
  }

  // Mark a node as the analysis target. Creates a placeholder node if necessary.
  markTarget(targetComponentPath: string): void {
    const normalized = normalizePath(targetComponentPath);
    const existing = this.nodes.get(normalized);
    if (existing) {
      existing.isTarget = true;
      this.nodes.set(normalized, existing);
    } else {
      // Create placeholder node to represent target
      this.nodes.set(normalized, {
        filePath: normalized,
        dependencies: [],
        dependents: new Set(),
        isTarget: true
      });

      if (!this.edges.has(normalized)) {
        this.edges.set(normalized, new Set());
      }
    }
  }

  private buildDependencies(node: DependencyNode): void {
    for (const dependency of node.dependencies) {
      let resolvedPath: string | null = null;

      if (dependency.type === 'component') {
        resolvedPath = this.pathResolver.resolveComponentPath(dependency.name, node.filePath);
      } else if (dependency.type === 'import') {
        resolvedPath = this.pathResolver.resolveImportPath(dependency.source, node.filePath);
      }

      if (resolvedPath) {
        const normalizedResolved = normalizePath(resolvedPath);

        // Ensure edges map has entry for resolvedPath
        if (!this.edges.has(normalizedResolved)) {
          this.edges.set(normalizedResolved, new Set());
        }
        this.edges.get(normalizedResolved)!.add(node.filePath);

        // If the target node exists, add dependent; otherwise create a placeholder node so dependents are tracked
        if (!this.nodes.has(normalizedResolved)) {
          this.nodes.set(normalizedResolved, {
            filePath: normalizedResolved,
            dependencies: [],
            dependents: new Set([node.filePath])
          });
        } else {
          this.nodes.get(normalizedResolved)!.dependents.add(node.filePath);
        }
      }
    }
  }

  findImpactScope(targetComponentPath: string): string[] {
    const impactedFiles = new Set<string>();
    const normalizedTarget = normalizePath(targetComponentPath);
    const queue: string[] = [normalizedTarget];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const currentPath = queue.shift()!;
      
      if (visited.has(currentPath)) continue;
      visited.add(currentPath);

      if (currentPath !== normalizedTarget) {
        impactedFiles.add(currentPath);
      }

      const node = this.nodes.get(currentPath);
      if (node) {
        for (const dependent of node.dependents) {
          if (!visited.has(dependent)) {
            queue.push(dependent);
          }
        }
      }
    }

    return Array.from(impactedFiles);
  }

  getNode(filePath: string): DependencyNode | undefined {
    return this.nodes.get(normalizePath(filePath));
  }

  getAllNodes(): DependencyNode[] {
    return Array.from(this.nodes.values());
  }

  getDependencyChain(sourcePath: string, targetPath: string): string[] {
    // Use BFS to find the shortest dependency chain from sourcePath -> targetPath
    const normalizedSource = normalizePath(sourcePath);
    const normalizedTarget = normalizePath(targetPath);
    if (normalizedSource === normalizedTarget) return [normalizedSource];

    const queue: string[][] = [[normalizedSource]];
    const visited = new Set<string>([normalizedSource]);

    while (queue.length > 0) {
      const p = queue.shift()!;
      const last = p[p.length - 1] as string;

      const node = this.nodes.get(last);
      if (!node) continue;

      for (const dependent of node.dependents) {
        if (visited.has(dependent)) continue;
        const newPath = [...p, dependent];
        if (dependent === normalizedTarget) {
          return newPath;
        }
        visited.add(dependent);
        queue.push(newPath);
      }
    }

    return [];
  }
  
}