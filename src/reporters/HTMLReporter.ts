// src/reporters/HTMLReporter.ts
import { mkdir, writeFile } from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
import type { ImpactResult } from '../types.js';

export class HTMLReporter {
    static async generateReport(results: ImpactResult[], targetComponent: string, summary: any, outputPath: string, dependencyGraph: any): Promise<void> {
        // debug: log whether changeAnalysis is present
        try {
            console.log('HTMLReporter: changeAnalysis present =', !!(summary && summary.changeAnalysis));
            if (summary && summary.changeAnalysis) {
                console.log('HTMLReporter: changeAnalysis =', JSON.stringify(summary.changeAnalysis));
            }
        } catch (e) {
            // ignore logging errors
        }

        // if changeAnalysis has a startCommit, try to collect commits in the range
        let commitList: Array<{ hash: string; date: string; message: string }> = [];
        try {
            const ca = summary && summary.changeAnalysis;
            if (ca && ca.startCommit) {
                // use pipe-separated format to safely split
                const gitCmd = `git -C "${outputPath}" log --pretty=format:"%H|%ad|%s" --date=short ${ca.startCommit}..HEAD`;
                const { stdout } = await execAsync(gitCmd, { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
                const lines = (stdout || '').split(/\r?\n/).filter(Boolean);
                commitList = lines.map(line => {
                    const parts = line.split('|');
                    return { hash: parts[0] || '', date: parts[1] || '', message: parts.slice(2).join('|') || '' };
                });
            }
        } catch (err) {
            try { console.warn('HTMLReporter: 无法获取 git 提交列表:', err && (err as any).message || err); } catch (e) {}
            commitList = [];
        }

        const htmlContent = this.generateHTMLContent(results, targetComponent, summary, dependencyGraph, commitList);
    const fullOutputPath = path.resolve(outputPath, 'impact-analysis-report.html');
    
    await mkdir(path.dirname(fullOutputPath), { recursive: true });
    await writeFile(fullOutputPath, htmlContent, 'utf-8');
    
    console.log(`📄 HTML 报告已生成: ${fullOutputPath}`);
  }

    private static generateHTMLContent(results: ImpactResult[], targetComponent: string, summary: any, dependencyGraph: any, commitList?: Array<{ hash: string; date: string; message: string }>): string {
    const escapeHtml = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // prepare additional stats
    const directCount = results.filter(r => r.impactType === 'direct').length;
    const indirectCount = results.filter(r => r.impactType === 'indirect').length;
    const styleCount = results.filter(r => r.impactType === 'style').length;
    const utilCount = results.filter(r => r.impactType === 'util').length;

        // Build graph nodes and edges from dependencyGraph for visualization
        const allNodes = (dependencyGraph && typeof dependencyGraph.getAllNodes === 'function') ? dependencyGraph.getAllNodes() : [];
        // map results by filePath for quick lookup
        const resultsMap: Record<string, { score?: number, impactType?: string }> = {};
        for (const r of results) {
            resultsMap[r.filePath] = { score: r.score, impactType: r.impactType };
        }

        const graphNodes = allNodes.map((n: any) => {
            const meta = resultsMap[n.filePath] || {};
            const score = typeof meta.score === 'number' ? meta.score : undefined;
            let risk = 'unassessed';
            if (typeof score === 'number') {
                risk = score >= 80 ? 'high' : score >= 60 ? 'medium' : 'low';
            }
            return {
                id: n.filePath,
                label: path.basename(n.filePath),
                title: n.filePath,
                group: n.isTarget ? 'target' : 'normal',
                score,
                risk,
                impactType: meta.impactType
            };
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
        const resultsMapJSON = JSON.stringify(resultsMap);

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
        .results { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); margin-bottom: 20px;}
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
        <div class="results" style="margin-top:20px;">
            <h2>依赖关系图</h2>
            <div id="graph-controls" style="display:flex; gap:12px; align-items:center; margin-bottom:8px; flex-wrap:wrap;">
                <div id="legend" style="display:flex; gap:8px; align-items:center;">
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" id="filter-high" checked/> <span style="display:inline-block;width:12px;height:12px;background:#e74c3c;border-radius:2px"></span> 高风险</label>
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" id="filter-medium" checked/> <span style="display:inline-block;width:12px;height:12px;background:#f39c12;border-radius:2px"></span> 中风险</label>
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" id="filter-low" checked/> <span style="display:inline-block;width:12px;height:12px;background:#3498db;border-radius:2px"></span> 低风险</label>
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" id="filter-unassessed" checked/> <span style="display:inline-block;width:12px;height:12px;background:#cccccc;border-radius:2px"></span> 未评估</label>
                </div>
                <div style="margin-left:8px; color:#666; font-size:0.9em;">筛选: 显示所选风险等级的节点</div>
            </div>
            <div id="graph" style="height:600px; border:1px solid #ddd; border-radius:6px; background:white;"></div>
            <div style="margin-top:8px; font-size:0.9em; color:#555;">可缩放/拖拽，绿色节点为目标组件。</div>
        </div>
                        <div class="results">
        ${summary && summary.changeAnalysis ? (() => {
                            const ca = summary.changeAnalysis;
                            const start = ca.startCommit ? ca.startCommit.slice(0,8) : 'N/A';
                              const added = ca.addedLines ?? 0;
                              const removed = ca.removedLines ?? 0;
                              const total = ca.totalChangedLines ?? 0;
                              const addedTypes = ca.addedByType || {};
                              const removedTypes = ca.removedByType || {};
                              const functionsAdded = ca.functionsAdded ?? 0;
                              const functionsRemoved = ca.functionsRemoved ?? 0;
                              const propsAdded = ca.propsAdded ?? 0;
                              const propsRemoved = ca.propsRemoved ?? 0;
                              const importsAdded = ca.importsAdded ?? 0;
                              const importsRemoved = ca.importsRemoved ?? 0;
                              const classUsageAdded = ca.classUsageAdded ?? 0;
                              const classUsageRemoved = ca.classUsageRemoved ?? 0;
                              const compAdded = ca.componentTagsAdded ?? 0;
                              const compRemoved = ca.componentTagsRemoved ?? 0;
                              const styleLinesAdded = Number(addedTypes['style'] || 0);
                              const styleLinesRemoved = Number(removedTypes['style'] || 0);
                              const combinedStyleAdded = styleLinesAdded + (classUsageAdded ?? 0);
                              const combinedStyleRemoved = styleLinesRemoved + (classUsageRemoved ?? 0);

                              const typeRows = Object.keys({...addedTypes, ...removedTypes}).filter(k => !!k).sort();

                              // debug: ensure numeric values
                              try { console.log('HTMLReporter: addedByType=', addedTypes, 'removedByType=', removedTypes, 'typeRows=', typeRows); } catch (e) {}

                            return `
                                <div style="margin-top:12px;">
                                    <strong>Git 变更范围:</strong> <span>${start} .. HEAD</span>
                                    ${commitList && commitList.length > 0 ? `
                                        <div style="margin-top:8px; background:#fff; padding:8px; border-radius:6px;">
                                            <strong>提交列表</strong>
                                            <div style="margin-top:6px; font-size:0.95em; color:#333;">
                                                ${commitList.map(c => `<div style="font-family:monospace; padding:2px 0;">${escapeHtml(c.hash.slice(0,8))} ${escapeHtml(c.date)} ${escapeHtml(c.message)}</div>`).join('')}
                                            </div>
                                        </div>
                                    ` : ''}
                                    <div style="margin-top:8px; display:flex; gap:12px;">
                                        <div class="summary-card" style="padding:12px;">
                                            <div class="summary-number">${total}</div>
                                            <div>变更总行数</div>
                                        </div>
                                        <div class="summary-card" style="padding:12px;">
                                            <div class="summary-number">+${added}</div>
                                            <div>新增行</div>
                                        </div>
                                        <div class="summary-card" style="padding:12px;">
                                            <div class="summary-number">-${removed}</div>
                                            <div>删除行</div>
                                        </div>
                                    </div>
                                    <div style="margin-top:10px; display:grid; grid-template-columns: repeat(auto-fit,minmax(200px,1fr)); gap:8px;">
                                        <div style="background:#fff; padding:10px; border-radius:6px;">
                                            <strong>函数变更</strong>
                                            <div>新增: ${functionsAdded} / 删除: ${functionsRemoved}</div>
                                        </div>
                                        <div style="background:#fff; padding:10px; border-radius:6px;">
                                            <strong>Props 变更</strong>
                                            <div>新增: ${propsAdded} / 删除: ${propsRemoved}</div>
                                        </div>
                                        <div style="background:#fff; padding:10px; border-radius:6px;">
                                            <strong>导入语句</strong>
                                            <div>新增: ${importsAdded} / 删除: ${importsRemoved}</div>
                                        </div>
                                        <div style="background:#fff; padding:10px; border-radius:6px;">
                                            <strong>样式变更</strong>
                                            <div>新增: ${combinedStyleAdded} / 删除: ${combinedStyleRemoved}</div>
                                        </div>
                                        <div style="background:#fff; padding:10px; border-radius:6px;">
                                            <strong>组件标签</strong>
                                            <div>新增: ${compAdded} / 删除: ${compRemoved}</div>
                                        </div>
                                    </div>
                                    <div style="margin-top:10px; background:#fff; padding:10px; border-radius:6px;">
                                        <strong>变更按类型分布</strong>
                                        <table style="width:100%; margin-top:8px; border-collapse:collapse; font-size:0.9em;">
                                            <thead><tr><th style="text-align:left; padding:6px; border-bottom:1px solid #eee;">类型</th><th style="text-align:right; padding:6px; border-bottom:1px solid #eee;">新增</th><th style="text-align:right; padding:6px; border-bottom:1px solid #eee;">删除</th></tr></thead>
                                            <tbody>
                                                ${typeRows.map(t => `<tr><td style="padding:6px; border-bottom:1px solid #f5f5f5;">${t}</td><td style="text-align:right; padding:6px;">${Number(addedTypes[t] || 0)}</td><td style="text-align:right; padding:6px;">${Number(removedTypes[t] || 0)}</td></tr>`).join('')}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            `;
                        })() : ''}
        </div>
        <div class="results">
            <h2>详细影响范围</h2>
            ${results.map((result, index) => this.generateResultHTML(result, index)).join('')}
        </div>

                
    </div>
        <script src="https://unpkg.com/vis-network/standalone/umd/vis-network.min.js"></script>
        <script>
            (function(){
                const nodes = new vis.DataSet(${nodesJSON});
                const edges = new vis.DataSet(${edgesJSON});
                const resultsMap = ${resultsMapJSON};

                const container = document.getElementById('graph');
                const data = { nodes, edges };
                const options = {
                    nodes: { shape: 'dot', size: 10, font: { size: 12 } },
                    edges: { arrows: { to: { enabled: true, scaleFactor: 0.5 } }, smooth: true, color: { color: '#3498db' } },
                    physics: { stabilization: false, barnesHut: { gravitationalConstant: -20000, springLength: 100 } },
                    groups: {
                        target: { color: { background: '#27ae60', border: '#1e8449' }, shape: 'star' },
                        normal: { color: { background: '#3498db' } }
                    }
                };

                const network = new vis.Network(container, data, options);

                // initial coloring based on risk
                nodes.forEach(function(node){
                    const n = node;
                    const risk = n.risk || 'unassessed';
                    if (n.group === 'target') {
                        nodes.update({ id: n.id, color: { background: '#27ae60', border: '#1e8449' } });
                        return;
                    }
                    if (risk === 'high') nodes.update({ id: n.id, color: { background: '#e74c3c' } });
                    else if (risk === 'medium') nodes.update({ id: n.id, color: { background: '#f39c12' } });
                    else if (risk === 'low') nodes.update({ id: n.id, color: { background: '#3498db' } });
                    else nodes.update({ id: n.id, color: { background: '#cccccc' } });
                });

                // filtering controls
                const chkHigh = document.getElementById('filter-high');
                const chkMedium = document.getElementById('filter-medium');
                const chkLow = document.getElementById('filter-low');
                const chkUn = document.getElementById('filter-unassessed');

                        function applyFilters(){
                            const showHigh = chkHigh.checked;
                            const showMedium = chkMedium.checked;
                            const showLow = chkLow.checked;
                            const showUn = chkUn.checked;

                            nodes.forEach(function(node){
                                const risk = node.risk || 'unassessed';
                                let visible = true;
                                if (risk === 'high' && !showHigh) visible = false;
                                if (risk === 'medium' && !showMedium) visible = false;
                                if (risk === 'low' && !showLow) visible = false;
                                if (risk === 'unassessed' && !showUn) visible = false;

                                // determine color to preserve styling when toggling
                                let colorObj = { background: '#cccccc' };
                                if (risk === 'high') colorObj = { background: '#e74c3c' };
                                else if (risk === 'medium') colorObj = { background: '#f39c12' };
                                else if (risk === 'low') colorObj = { background: '#3498db' };

                                // if this node is the target, use the target green and border regardless
                                if (node.group === 'target') {
                                    colorObj = { background: '#27ae60', border: '#1e8449' };
                                }

                                nodes.update({ id: node.id, hidden: !visible, color: colorObj });
                            });
                        }

                [chkHigh, chkMedium, chkLow, chkUn].forEach(chk => chk.addEventListener('change', applyFilters));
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