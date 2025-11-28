// src/types.ts
export interface AnalysisConfig {
  targetComponent: string;
  projectRoot: string;
  extensions: string[];
  exclude: string[];
  alias?: Record<string, string>;
  output?: 'console' | 'html' | 'both';
}

export interface DependencyNode {
  filePath: string;
  dependencies: ComponentDependency[];
  dependents: Set<string>;
}

export interface ComponentDependency {
  name: string;
  source: string;
  type: 'component' | 'import' | 'export';
  line?: number;
  column?: number;
}

export interface ImpactResult {
  filePath: string;
  impactType: 'direct' | 'indirect' | 'style' | 'util';
  distance: number;
  score: number;
  dependencyChain: string[];
  // business-oriented metrics
  componentType?: string;
  impactedPages?: number;
}

export interface FileDependencies {
  filePath: string;
  components: ComponentDependency[];
  imports: ComponentDependency[];
  exports: ComponentDependency[];
}