// src/reporters/HTMLReporter.ts
import { mkdir, writeFile } from 'fs/promises';
import * as path from 'path';
import type { ImpactResult } from '../types.js';

export class HTMLReporter {
    static async generateReport(results: ImpactResult[], targetComponent: string, summary: any, outputPath: string, dependencyGraph: any): Promise<void> {
        const htmlContent = this.generateHTMLContent(results, targetComponent, summary, dependencyGraph);
    const fullOutputPath = path.resolve(outputPath, 'impact-analysis-report.html');
    
    await mkdir(path.dirname(fullOutputPath), { recursive: true });
    await writeFile(fullOutputPath, htmlContent, 'utf-8');
    
    console.log(`📄 HTML 报告已生成: ${fullOutputPath}`);
  }

    private static generateHTMLContent(results: ImpactResult[], targetComponent: string, summary: any, dependencyGraph: any): string {
    // prepare additional stats
    const directCount = results.filter(r => r.impactType === 'direct').length;
    const indirectCount = results.filter(r => r.impactType === 'indirect').length;
    const styleCount = results.filter(r => r.impactType === 'style').length;
    const utilCount = results.filter(r => r.impactType === 'util').length;

        // Build graph nodes and edges from dependencyGraph for visualization
        const allNodes = (dependencyGraph && typeof dependencyGraph.getAllNodes === 'function') ? dependencyGraph.getAllNodes() : [];
        const resultMap: Record<string, any> = {};
        // gather risk levels from results
        const HIGH_THRESHOLD = 70;
        const MEDIUM_THRESHOLD = 40;
        for (const r of results) {
            resultMap[r.filePath] = r;
        }

        const graphNodes = allNodes.map((n: any) => {
            const fp: string = n.filePath;
            let group = 'normal';
            if (fp === targetComponent) group = 'target';
            else if (resultMap[fp]) {
                const score = resultMap[fp].score ?? 0;
                if (score >= HIGH_THRESHOLD) group = 'high';
                else if (score >= MEDIUM_THRESHOLD) group = 'medium';
                else group = 'low';
            }
            return { id: fp, label: path.basename(fp), title: fp, group };
        });

        const graphEdges: Array<{ from: string, to: string }> = [];
        for (const n of allNodes) {
            if (!n.dependents) continue;
            for (const dep of Array.from(n.dependents)) {
                graphEdges.push({ from: String(dep), to: n.filePath });
            }
        }

        const nodesJSON = JSON.stringify(graphNodes);
        const edgesJSON = JSON.stringify(graphEdges);

        return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>组件影响范围分析报告</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
        .header { background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); margin-bottom: 20px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
        .summary-card { background: white; padding: 20px; border-radius: 8px; text-align: center; box-shadow: 0 2px 5px rgba(0,0,0,0.1); }
        .summary-number { font-size: 2em; font-weight: bold; margin-bottom: 5px; }
        .results { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .result-item { border-left: 4px solid #ddd; padding: 15px; margin: 10px 0; background: #fafafa; }
        .result-item.high { border-left-color: #e74c3c; }
        .result-item.medium { border-left-color: #f39c12; }
        .result-item.low { border-left-color: #3498db; }
        .file-path { font-weight: bold; margin-bottom: 5px; }
        .impact-type { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 0.8em; margin-right: 10px; }
        .impact-direct { background: #e74c3c; color: white; }
        .impact-indirect { background: #f39c12; color: white; }
        .impact-style { background: #3498db; color: white; }
        .impact-util { background: #2ecc71; color: white; }
        .score { float: right; font-weight: bold; }
        .dependency-chain { font-size: 0.9em; color: #666; margin-top: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔍 组件影响范围分析报告</h1>
            <p>目标组件: <strong>${targetComponent}</strong></p>
            
                        <div class="summary">
                <div class="summary-card">
                    <div class="summary-number">${summary.total}</div>
                    <div>总影响文件</div>
                </div>
                <div class="summary-card">
                    <div class="summary-number">${summary.direct}</div>
                    <div>直接依赖</div>
                </div>
                <div class="summary-card">
                    <div class="summary-number">${summary.highImpact}</div>
                    <div>高风险文件</div>
                </div>
                <div class="summary-card">
                    <div class="summary-number">${summary.averageScore}</div>
                    <div>平均风险分数</div>
                </div>
            </div>
                        <!-- additional breakdown -->
                        <div style="margin-top: 12px; display:flex; gap:12px;">
                            <div class="summary-card">
                                <div class="summary-number">${directCount}</div>
                                <div>直接依赖数量</div>
                            </div>
                            <div class="summary-card">
                                <div class="summary-number">${indirectCount}</div>
                                <div>间接依赖数量</div>
                            </div>
                            <div class="summary-card">
                                <div class="summary-number">${styleCount}</div>
                                <div>样式依赖</div>
                            </div>
                            <div class="summary-card">
                                <div class="summary-number">${utilCount}</div>
                                <div>工具/函数依赖</div>
                            </div>
                        </div>
        </div>
                <div class="results">
            <h2>详细影响范围</h2>
            ${results.map((result, index) => this.generateResultHTML(result, index)).join('')}
        </div>

                <div class="results" style="margin-top:20px;">
                        <h2>依赖关系图</h2>
                        <div id="graph" style="height:600px; border:1px solid #ddd; border-radius:6px; background:white;"></div>
                        <div style="margin-top:8px; font-size:0.9em; color:#555;">可缩放/拖拽，红色节点为目标组件，橙色为高风险节点。</div>
                </div>
    </div>
        <script src="https://unpkg.com/vis-network/standalone/umd/vis-network.min.js"></script>
        <script>
            (function(){
                const nodes = new vis.DataSet(${nodesJSON});
                const edges = new vis.DataSet(${edgesJSON});

                const container = document.getElementById('graph');
                const data = { nodes, edges };
                const options = {
                    nodes: { shape: 'dot', size: 10, font: { size: 12 } },
                    edges: { arrows: { to: { enabled: true, scaleFactor: 0.5 } }, smooth: true },
                    physics: { stabilization: false, barnesHut: { gravitationalConstant: -20000, springLength: 100 } },
                    groups: {
                        target: { color: { background: '#2ecc71', border: '#27ae60' }, shape: 'star' },
                        high: { color: { background: '#e74c3c', border: '#c0392b' } },
                        medium: { color: { background: '#f39c12', border: '#d35400' } },
                        low: { color: { background: '#3498db', border: '#2980b9' } },
                        normal: { color: { background: '#95a5a6' } }
                    }
                };

                const network = new vis.Network(container, data, options);

                // highlight results by score
                const highRiskIds = ${JSON.stringify(results.filter(r=>r.score>=80).map(r=>r.filePath))};
                highRiskIds.forEach(id=>{ try{ nodes.update({id, color:{background:'#f39c12'}}) } catch(e){} });
            })();
        </script>
</body>
</html>
    `;
  }

  private static generateResultHTML(result: ImpactResult, index: number): string {
        const scoreClass = result.score >= 80 ? 'high' : result.score >= 60 ? 'medium' : 'low';
        const impactClass = `impact-${result.impactType}`;

        return `
        <div class="result-item ${scoreClass}">
                <div class="file-path">#${index + 1} ${result.filePath}</div>
                <div>
                        <span class="impact-type ${impactClass}">${this.getImpactTypeText(result.impactType)}</span>
                        <span style="margin-left:8px;">依赖距离: ${result.distance}</span>
                        <span class="score">风险分数: ${result.score}</span>
                </div>
                        <div style="margin-top:8px; font-size:0.9em; color:#555;">
                            <strong>详细信息:</strong>
                            <ul>
                                <li>影响类型: ${this.getImpactTypeText(result.impactType)}</li>
                                <li>组件类型: ${result.componentType ?? 'unknown'}</li>
                                <li>依赖距离: ${result.distance}</li>
                                <li>影响页面数量: ${result.impactedPages ?? 0}</li>
                                <li>风险分数: ${result.score}</li>
                                <li>依赖链长度: ${result.dependencyChain.length}</li>
                            </ul>
                        </div>
                ${result.dependencyChain.length > 0 ? 
                    `<div class="dependency-chain">依赖链: ${result.dependencyChain.join(' → ')}</div>` : ''}
        </div>
        `;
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