// src/types.ts
export interface AnalysisConfig {
  targetComponent: string;
  projectRoot: string;
  extensions: string[];
  exclude: string[];
  alias?: Record<string, string>;
  output?: 'console' | 'html' | 'both';
  // optional git integration: start commit chosen by user (range: <start>..HEAD)
  gitStartCommit?: string;
  // path to saved patch file containing changes for target file in chosen range
  gitPatchPath?: string;
}

export interface DependencyNode {
  filePath: string;
  dependencies: ComponentDependency[];
  dependents: Set<string>;
  isTarget?: boolean;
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

export interface ChangeAnalysis {
  startCommit?: string;
  patchPath?: string;
  addedLines: number;
  removedLines: number;
  totalChangedLines: number;
  addedByType: Record<string, number>;
  removedByType: Record<string, number>;
  // additional metrics
  functionsAdded?: number;
  functionsRemoved?: number;
  propsAdded?: number;
  propsRemoved?: number;
  importsAdded?: number;
  importsRemoved?: number;
  classUsageAdded?: number;
  classUsageRemoved?: number;
  componentTagsAdded?: number;
  componentTagsRemoved?: number;
  // map of hunk-level summaries if needed
  hunks?: Array<{
    header: string;
    added: number;
    removed: number;
  }>;
}