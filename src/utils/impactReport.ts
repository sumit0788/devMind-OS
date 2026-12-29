import { diffHunks, diffRows } from './lineDiff';
import { kindLabel } from '../types/changeImpact';
import type { ImpactItem, SimulationDetails } from '../types/changeImpact';

const EFFECT = { breaking: 'breaks', behavioral: 'behaves differently', type: 'types only' } as const;

/** The whole result as a Markdown document. */
export function impactReport(title: string, repository: string, { impact, risk }: SimulationDetails, source: { before: string; after: string | null }): string {
  const { analysis } = impact;
  const open = analysis.limitations.filter((limitation) => limitation.open);
  const lines: string[] = [`# Change impact report: ${title}`, '', `Repository: ${repository}  `, `Created: ${new Date().toLocaleString()}  `, `Analysis: complete${open.length > 0 ? ', with places to check by hand (listed below)' : ''}`, ''];
  const section = (heading: string, body: string[], empty: string) => lines.push(`## ${heading}`, '', ...(body.length > 0 ? body : [empty]), '');
  const at = (item: { file: string; line: number }) => `${item.file}:${item.line}`;
  const describe = (item: ImpactItem) => [
    `- **${item.qualifiedName}** (${kindLabel(item.kind)}, ${EFFECT[item.effect]}), ${at(item)}`,
    `  - ${item.reason}`,
    `  - Path: ${item.path.map((step) => step.name).join(' → ')}`,
  ];

  lines.push(analysis.summary, '', `**Risk: ${risk.score}/100, ${risk.category}. Verdict: ${risk.finalVerdict}.**`, '');

  const diff = diffHunks(diffRows(source.before, source.after ?? '')).flatMap((hunk) => [
    ...(hunk.skipped > 0 ? [`@@ ${hunk.skipped} unchanged @@`] : []),
    ...hunk.rows.map((row) => `${{ same: ' ', removed: '-', added: '+' }[row.type]} ${String(row.oldLine ?? row.newLine).padStart(4)}  ${row.text}`),
  ]);
  if (source.after === null) section('The change', [`${impact.target.path} is removed (${source.before.split('\n').length} lines).`], '');
  else section('The change', diff.length > 0 ? ['````diff', ...diff, '````'] : [], 'The two versions are identical.');
  section(
    `Files that can no longer be loaded (${analysis.loadFailures.length})`,
    analysis.loadFailures.map((failure) => `- **${at(failure)}**${failure.isEntry && !failure.isTest ? ' (a program or page starts here)' : ''}: ${failure.cause}${failure.chain.length > 1 ? `. Chain: ${failure.chain.join(' → ')}` : ''}`),
    'None.'
  );
  section(
    'Changed code',
    analysis.changedEntities.flatMap((entity) => [`- **${entity.qualifiedName}** (${kindLabel(entity.kind)}, ${at(entity)})`, ...entity.details.map((detail) => `  - ${detail}`)]),
    'No code changed in a way that affects behaviour.'
  );
  section(
    'Affected files',
    analysis.affectedFiles.map((file) => `- ${file.depth === 0 ? 'Changed' : `Depth ${file.depth}`}: **${file.path}**. ${file.reason}`),
    'None.'
  );
  section(`Direct impact (${analysis.direct.length})`, analysis.direct.flatMap(describe), 'None.');
  section(`Indirect impact (${analysis.indirect.length})`, analysis.indirect.flatMap(describe), 'None.');
  section('Affected APIs', analysis.affectedApis.map((item) => `- ${item.httpMethod} ${item.routePaths?.join(', ') || item.name} (${at(item)})`), 'None.');
  section('Affected tests', analysis.affectedTests.map((item) => `- ${item.qualifiedName} (${at(item)})`), 'No test reaches the changed code.');
  section('Errors after this change', analysis.compilerFindings.map((finding) => `- ${finding.code} at ${at(finding)}${finding.isNewLine ? ' (line of the edited text)' : ''}: ${finding.message}`), 'None.');
  section(
    'Risk analysis',
    risk.factors.flatMap((factor) => [
      `- **${factor.label}: ${factor.points}/${factor.maxPoints}.** ${factor.measuredDetail}`,
      ...(factor.points > 0 ? factor.evidence.map((evidence) => `  - ${evidence}`) : []),
    ]),
    'None.'
  );
  section('Recommended actions', risk.recommendedActions.map((action) => `- [ ] ${action.kind.toUpperCase()}: ${action.text}`), 'None.');
  const explain = (limitations: typeof analysis.limitations) =>
    limitations.flatMap((limitation) => [
      `- ${limitation.message}`,
      ...(limitation.locations || []).map((location) => `  - ${at(location)}${location.snippet ? ` \`${location.snippet.replace(/`/g, "'")}\`` : ''}`),
    ]);
  if (open.length > 0) section('To check by hand', explain(open), '');
  section('Good to know', explain(analysis.limitations.filter((limitation) => !limitation.open)), 'Nothing.');
  return lines.join('\n');
}

export function downloadText(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
