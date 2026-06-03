import type { DependabotAlert, CodeScanningAlert, SecurityReportData, Severity } from '../types/security';

// ─── Severity counts ────────────────────────────────────────────────────────

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export function computeDependabotSeverity(alerts: DependabotAlert[]): SeverityCounts {
  const counts: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const a of alerts) {
    const sev = a.security_vulnerability.severity;
    counts[sev] = (counts[sev] ?? 0) + 1;
  }
  return counts;
}

export function computeCodeScanningSeverity(alerts: CodeScanningAlert[]): SeverityCounts {
  const counts: SeverityCounts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const a of alerts) {
    const s = a.rule.severity.toLowerCase();
    if (s === 'error') counts.high++;
    else if (s === 'warning') counts.medium++;
    else counts.low++;
  }
  return counts;
}

// ─── Days open ──────────────────────────────────────────────────────────────

export function daysOpen(dateStr: string): number {
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
}

// ─── Alert aging buckets ─────────────────────────────────────────────────────

export type AgeBucket = '<30d' | '30–90d' | '90–180d' | '180d–1yr' | '>1yr';

export interface AgingEntry {
  bucket: AgeBucket;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

const BUCKETS: { label: AgeBucket; min: number; max: number }[] = [
  { label: '<30d',      min: 0,   max: 29 },
  { label: '30–90d',   min: 30,  max: 89 },
  { label: '90–180d',  min: 90,  max: 179 },
  { label: '180d–1yr', min: 180, max: 364 },
  { label: '>1yr',     min: 365, max: Infinity },
];

export function computeAlertAging(alerts: DependabotAlert[]): AgingEntry[] {
  return BUCKETS.map(({ label, min, max }) => {
    const inBucket = alerts.filter((a) => { const d = daysOpen(a.created_at); return d >= min && d <= max; });
    return {
      bucket: label,
      critical: inBucket.filter((a) => a.security_vulnerability.severity === 'critical').length,
      high:     inBucket.filter((a) => a.security_vulnerability.severity === 'high').length,
      medium:   inBucket.filter((a) => a.security_vulnerability.severity === 'medium').length,
      low:      inBucket.filter((a) => a.security_vulnerability.severity === 'low').length,
    };
  });
}

// ─── Runtime vs dev scope ────────────────────────────────────────────────────

export interface ScopeSplit {
  runtime: number;
  development: number;
  unknown: number;
}

export function computeRuntimeVsDev(alerts: DependabotAlert[]): ScopeSplit {
  const result: ScopeSplit = { runtime: 0, development: 0, unknown: 0 };
  for (const a of alerts) {
    const scope = a.dependency.scope;
    if (scope === 'runtime') result.runtime++;
    else if (scope === 'development') result.development++;
    else result.unknown++;
  }
  return result;
}

// ─── Top packages ────────────────────────────────────────────────────────────

export interface PackageAlertCount {
  name: string;
  ecosystem: string;
  count: number;
  maxSeverity: Severity;
}

const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];

export function computeTopPackages(alerts: DependabotAlert[], topN = 10): PackageAlertCount[] {
  const map = new Map<string, PackageAlertCount>();
  for (const a of alerts) {
    const key = a.dependency.package.name;
    const sev = a.security_vulnerability.severity;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { name: key, ecosystem: a.dependency.package.ecosystem, count: 1, maxSeverity: sev });
    } else {
      existing.count++;
      if (SEVERITY_ORDER.indexOf(sev) < SEVERITY_ORDER.indexOf(existing.maxSeverity)) {
        existing.maxSeverity = sev;
      }
    }
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count || SEVERITY_ORDER.indexOf(a.maxSeverity) - SEVERITY_ORDER.indexOf(b.maxSeverity))
    .slice(0, topN);
}

// ─── Fix availability ────────────────────────────────────────────────────────

export interface FixAvailability {
  fixable: number;
  noFix: number;
}

export function computeFixAvailability(alerts: DependabotAlert[]): FixAvailability {
  let fixable = 0, noFix = 0;
  for (const a of alerts) {
    if (a.security_vulnerability.first_patched_version) fixable++;
    else noFix++;
  }
  return { fixable, noFix };
}

// ─── Tool coverage ───────────────────────────────────────────────────────────

export type ToolStatus = 'active' | 'passive' | 'none' | 'unknown';

export interface ToolCoverage {
  tool: string;
  status: ToolStatus;
  count: number;
  note?: string;
}

export function computeToolCoverage(data: SecurityReportData): ToolCoverage[] {
  const toolCounts: Record<string, number> = {};
  for (const a of data.codeScanningAlerts) {
    const name = a.tool.name;
    toolCounts[name] = (toolCounts[name] ?? 0) + 1;
  }
  const findCount = (match: string) => {
    const key = Object.keys(toolCounts).find((k) => k.toLowerCase().includes(match));
    return key ? toolCounts[key] : null;
  };

  const codeqlCount = findCount('codeql');
  const semgrepCount = findCount('semgrep');

  return [
    {
      tool: 'CodeQL',
      status: codeqlCount != null ? 'active' : data.codeScanningEnabled ? 'none' : 'none',
      count: codeqlCount ?? 0,
      note: codeqlCount != null ? `${codeqlCount} finding${codeqlCount !== 1 ? 's' : ''}` : data.codeScanningEnabled ? 'Enabled but no CodeQL results' : 'Not configured',
    },
    {
      tool: 'Semgrep',
      status: semgrepCount != null ? 'active' : 'none',
      count: semgrepCount ?? 0,
      note: semgrepCount != null ? `${semgrepCount} finding${semgrepCount !== 1 ? 's' : ''}` : 'Not configured',
    },
    {
      tool: 'Dependabot',
      status: data.dependabotEnabled ? 'passive' : 'none',
      count: data.dependabotAlerts.length,
      note: data.dependabotEnabled
        ? `${data.dependabotAlerts.length} open alert${data.dependabotAlerts.length !== 1 ? 's' : ''} (background — not CI-gated)`
        : 'Not enabled',
    },
    {
      tool: 'Secret Scanning',
      status: data.secretScanningEnabled ? 'active' : 'none',
      count: data.secretScanningAlerts.filter((a) => a.state === 'open').length,
      note: data.secretScanningEnabled
        ? `${data.secretScanningAlerts.filter((a) => a.state === 'open').length} open alert${data.secretScanningAlerts.filter((a) => a.state === 'open').length !== 1 ? 's' : ''}`
        : 'Not enabled ⚠',
    },
    {
      tool: 'DAST',
      status: 'none',
      count: 0,
      note: 'Not configured ⚠',
    },
  ];
}

// ─── Form output generation ──────────────────────────────────────────────────

function line(s = '') { return s; }
function heading(s: string) { return `\n${'═'.repeat(50)}\n${s}\n${'═'.repeat(50)}\n`; }
function sub(s: string) { return `\n──── ${s} ────`; }

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function generateFormOutput(data: SecurityReportData): string {
  const { repo, dependabotAlerts, codeScanningAlerts, secretScanningAlerts,
          dependabotEnabled, codeScanningEnabled, secretScanningEnabled, fetchedAt } = data;

  const sev = computeDependabotSeverity(dependabotAlerts);
  const fix = computeFixAvailability(dependabotAlerts);
  const tools = computeToolCoverage(data);
  const topPkgs = computeTopPackages(dependabotAlerts, 8);
  const aging = computeAlertAging(dependabotAlerts);
  const scope = computeRuntimeVsDev(dependabotAlerts);
  const oldest = dependabotAlerts.length > 0 ? Math.max(...dependabotAlerts.map((a) => daysOpen(a.created_at))) : 0;
  const totalDepBot = dependabotAlerts.length;
  const totalCS = codeScanningAlerts.length;
  const totalSecrets = secretScanningAlerts.filter((a) => a.state === 'open').length;
  const fixPct = totalDepBot > 0 ? ((fix.fixable / totalDepBot) * 100).toFixed(0) : '0';

  const isZaCode = repo.owner.toLowerCase() === 'caseware' && repo.repo.toLowerCase() === 'za-code';
  const isCwaCloud = repo.owner.toLowerCase() === 'cqscloud' && repo.repo.toLowerCase() === 'cwacloud';

  const lines: string[] = [
    `ADAPT IT VBU VULNERABILITY RISK ASSESSMENT`,
    `Repository: ${repo.label}  (${repo.owner}/${repo.repo})`,
    `Data fetched: ${formatDate(fetchedAt)}`,
    `Report generated: ${formatDate(new Date().toISOString())}`,
  ];

  // ── Section 2 ──────────────────────────────────────────────────────────────
  lines.push(heading('SECTION 2 — SYSTEM & APPLICATION EXPOSURE'));

  if (isCwaCloud) {
    lines.push(
      line('2.1  Internet-facing systems'),
      line('     - CWA Cloud Installer API: https://api.prod.casewareafrica.com'),
      line('     - CWAStats API: https://cwastats-api.prod.casewareafrica.com'),
      line('     - Portals: https://*.casewareafrica.com (exact URLs to be confirmed)'),
      line(),
      line('2.2  Sensitive / confidential data handled'),
      line('     - Licence keys, organisation records, user credentials (hashed)'),
      line('     - Own PostgreSQL database — independent of Active Directory'),
      line(),
      line('2.3  Public API / unauthenticated endpoints'),
      line('     - Fully public REST API with own email/password + JWT (no MFA)'),
      line('     - @Public() endpoints (no auth): /login, /register, /downloadPackage,'),
      line('       /automatedValidationCheck'),
      line('     - CWAStats Swagger UI at /api/swagger — NO authentication  ⚠ HIGH RISK'),
      line('     - CWA Cloud Installer Swagger UI — Basic Auth only when env vars set'),
    );
  } else if (isZaCode) {
    lines.push(
      line('2.1  Internet-facing systems'),
      line('     - Angular frontends: deployed as iframes within CaseWare Collaborate'),
      line('       (hosted on CaseWare International\'s AWS environment)'),
      line('     - NestJS backends: deployed within CaseWare\'s AWS environment'),
      line('     - Only publicly exposed endpoint per backend: /health'),
      line(),
      line('2.2  Sensitive / confidential data handled'),
      line('     - Audit and financial data rendered from CaseWare Collaborate'),
      line('     - User data stored for display purposes only (not for auth)'),
      line(),
      line('2.3  Public API exposure'),
      line('     - Only /health endpoints are publicly accessible'),
      line('     - OpenAPI specs exist (libs/openapi/) but are internal-only'),
      line('     - CaseWare Collaborate: ISO 27001:2022, SOC 2 Type 2, PCI DSS v3.2.1'),
    );
  } else {
    lines.push(
      line('2.1  Internet-facing systems'),
      line('     ⚠ USER TO COMPLETE — list production URLs'),
      line(),
      line('2.2  Sensitive data'),
      line('     ⚠ USER TO COMPLETE'),
      line(),
      line('2.3  Public API exposure'),
      line('     ⚠ USER TO COMPLETE'),
    );
  }

  // ── Section 3 ──────────────────────────────────────────────────────────────
  lines.push(heading('SECTION 3 — IDENTITY & ACCESS CONTROL'));

  if (isCwaCloud) {
    lines.push(
      line('3.1  MFA coverage'),
      line('     ❌ NO MFA on any BU-owned system'),
      line('     - CWA Cloud Installer API: email/password + JWT only'),
      line('     - CWAStats API: email/password + JWT only'),
      line(),
      line('3.2  Systems outside Active Directory'),
      line('     - ALL cwacloud systems use own PostgreSQL user database'),
      line('     - Fully independent of corporate Active Directory / SSO'),
      line(),
      line('3.3  Cloud services without MFA'),
      line('     - CWA Cloud Installer API  ⚠ HIGH RISK'),
      line('     - CWAStats API  ⚠ HIGH RISK'),
      line('     - AWS console access — USER TO CONFIRM whether MFA is enforced'),
    );
  } else if (isZaCode) {
    lines.push(
      line('3.1  MFA coverage'),
      line('     ✓ Authentication fully delegated to CaseWare International'),
      line('     ✓ MFA managed by CaseWare International (ISO 27001:2022 certified)'),
      line('     ✓ No BU-owned authentication layer'),
      line(),
      line('3.2  Systems outside Active Directory'),
      line('     ✓ All systems use CaseWare International authentication'),
      line('     ✓ No BU-owned user databases for authentication'),
      line(),
      line('3.3  Cloud services without MFA'),
      line('     N/A — authentication delegated to CaseWare International'),
    );
  } else {
    lines.push(
      line('3.1  MFA coverage — ⚠ USER TO COMPLETE'),
      line('3.2  Systems outside AD — ⚠ USER TO COMPLETE'),
      line('3.3  Cloud services without MFA — ⚠ USER TO COMPLETE'),
    );
  }

  // ── Section 4 ──────────────────────────────────────────────────────────────
  lines.push(heading('SECTION 4 — SECURITY TOOLING'));

  const codeqlTool = tools.find((t) => t.tool === 'CodeQL')!;
  const semgrepTool = tools.find((t) => t.tool === 'Semgrep')!;
  const dependabotTool = tools.find((t) => t.tool === 'Dependabot')!;
  const secretTool = tools.find((t) => t.tool === 'Secret Scanning')!;

  lines.push(
    line('4.1  Web Application Scanning (DAST)'),
    line('     Status: NOT IMPLEMENTED'),
    isCwaCloud
      ? line('     Gap: No DAST tooling configured for *.casewareafrica.com  ⚠ ACTION REQUIRED')
      : isZaCode
      ? line('     N/A: Hosted within CaseWare International\'s monitored platform')
      : line('     ⚠ USER TO CONFIRM'),
    line(),
    line('4.2  SAST / Code Scanning'),
    line(`     CodeQL:  ${codeqlTool.status === 'active' ? '✓ ACTIVE' : '❌ NOT CONFIGURED'}  — ${codeqlTool.note}`),
    line(`     Semgrep: ${semgrepTool.status === 'active' ? '✓ ACTIVE' : '❌ NOT CONFIGURED'}  — ${semgrepTool.note}`),
    codeScanningEnabled ? line('') : line('     ⚠ Code scanning is not enabled on this repository  ACTION REQUIRED'),
    line(),
    line('4.3  Dependency Scanning (SCA)'),
    line(`     Dependabot: ${dependabotTool.status !== 'none' ? '✓ ENABLED' : '❌ NOT ENABLED'}  — ${dependabotTool.note}`),
    isCwaCloud ? line('     ⚠ Passive alerts only — not gated in PR/CI checks') : line(''),
    line(),
    line('4.4  Secret Scanning'),
    line(`     Status: ${secretTool.status === 'active' ? '✓ ENABLED' : '❌ NOT ENABLED'}  — ${secretTool.note}`),
  );

  // ── Section 5 ──────────────────────────────────────────────────────────────
  lines.push(heading('SECTION 5 — SELF-ASSESSMENT'));

  lines.push(sub('5.1  Known Dependabot Vulnerabilities'));
  if (!dependabotEnabled) {
    lines.push(line('     Dependabot is not enabled — no data available  ⚠'));
  } else if (totalDepBot === 0) {
    lines.push(line('     ✓ No open Dependabot alerts'));
  } else {
    lines.push(
      line(`     Total open alerts: ${totalDepBot}`),
      line(`       Critical: ${sev.critical}`),
      line(`       High:     ${sev.high}`),
      line(`       Medium:   ${sev.medium}`),
      line(`       Low:      ${sev.low}`),
      line(),
      line(`     Oldest alert open: ${oldest} days`),
      line(`     Runtime-scope:     ${scope.runtime}  |  Dev-scope: ${scope.development}  |  Unknown: ${scope.unknown}`),
      line(`     Fix available:     ${fix.fixable}/${totalDepBot} alerts (${fixPct}%)  — ${fix.noFix} have no patch yet`),
      line(),
      line('     Age distribution:'),
      ...aging.map((e) => {
        const total = e.critical + e.high + e.medium + e.low;
        return line(`       ${e.bucket.padEnd(10)} ${String(total).padStart(3)} alerts (${e.critical}C ${e.high}H ${e.medium}M ${e.low}L)`);
      }),
      line(),
      line('     Top affected packages:'),
      ...topPkgs.map((p) =>
        line(`       ${p.name.padEnd(35)} ${p.count} alert${p.count !== 1 ? 's' : ''}  [max: ${p.maxSeverity.toUpperCase()}]  (${p.ecosystem})`)
      ),
    );
  }

  lines.push(sub('5.2  Code Scanning Findings'));
  if (!codeScanningEnabled) {
    lines.push(line('     Code scanning is NOT ENABLED on this repository  ⚠ GAP'));
  } else if (totalCS === 0) {
    lines.push(line('     ✓ Code scanning enabled — no open findings'));
  } else {
    const byTool = codeScanningAlerts.reduce<Record<string, number>>((acc, a) => {
      acc[a.tool.name] = (acc[a.tool.name] ?? 0) + 1;
      return acc;
    }, {});
    lines.push(
      line(`     Total open findings: ${totalCS}`),
      ...Object.entries(byTool).map(([tool, count]) => line(`       ${tool}: ${count}`)),
    );
  }

  lines.push(sub('5.3  Secret Scanning'));
  if (!secretScanningEnabled) {
    lines.push(line('     Secret scanning is NOT ENABLED  ⚠ GAP'));
  } else if (totalSecrets === 0) {
    lines.push(line('     ✓ Secret scanning enabled — 0 open alerts'));
  } else {
    lines.push(line(`     ⚠ ${totalSecrets} open secret alert${totalSecrets !== 1 ? 's' : ''} — requires immediate review`));
  }

  if (isCwaCloud) {
    lines.push(
      sub('5.4  High-Risk Systems'),
      line('     HIGHEST: CWA Cloud Installer API (api.prod.casewareafrica.com)'),
      line('             Public REST API, own auth, no MFA, unauthenticated endpoints, no scanning'),
      line('     HIGH:    CWAStats API (cwastats-api.prod.casewareafrica.com)'),
      line('             Swagger UI publicly accessible, own user DB, no MFA, no scanning'),
      line('     HIGH:    Angular portals — direct Angular XSS/XSRF vulnerabilities unpatched'),
    );
  } else if (isZaCode) {
    lines.push(
      sub('5.4  High-Risk Areas'),
      line('     ELEVATED: Notebook JS files — 14x insecure-document-method (Semgrep) in audit context'),
      line('     MODERATE: Long-aged production dependencies (some >2 years unpatched)'),
      line('     LOW:      Backend APIs (only /health public, auth via CaseWare Intl)'),
      line('     LOW:      Frontend (within CaseWare\'s ISO 27001 / SOC 2 certified platform)'),
    );
  }

  lines.push(
    sub('5.5  Security Incidents'),
    line('     ⚠ USER TO CONFIRM — no incidents known to automated assessment'),
    line(),
    sub('5.6  Escalations Required'),
    line('     ⚠ USER TO CONFIRM'),
    line(),
    line('─'.repeat(50)),
    line('This report was generated automatically from GitHub API data.'),
    line('Sections requiring manual input are marked ⚠ USER TO CONFIRM.'),
    line('─'.repeat(50)),
  );

  return lines.join('\n');
}
