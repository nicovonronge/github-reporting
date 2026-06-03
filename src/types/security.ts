export interface SecurityRepoConfig {
  owner: string;
  repo: string;
  label: string;
}

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface DependabotAlert {
  number: number;
  state: 'open' | 'dismissed' | 'fixed' | 'auto_dismissed';
  dependency: {
    package: { ecosystem: string; name: string };
    manifest_path: string;
    scope: 'runtime' | 'development' | null;
  };
  security_advisory: {
    ghsa_id: string;
    cve_id: string | null;
    summary: string;
    severity: Severity;
    cvss: { score: number; vector_string: string } | null;
    published_at: string;
    updated_at: string;
  };
  security_vulnerability: {
    package: { ecosystem: string; name: string };
    severity: Severity;
    vulnerable_version_range: string;
    first_patched_version: { identifier: string } | null;
  };
  created_at: string;
  updated_at: string;
  auto_dismissed_at: string | null;
  html_url: string;
}

export interface CodeScanningAlert {
  number: number;
  rule: {
    id: string;
    name: string;
    severity: string; // 'error' | 'warning' | 'note' | 'none'
    description: string;
    tags: string[] | null;
  };
  tool: {
    name: string;
    version: string | null;
  };
  state: 'open' | 'dismissed' | 'fixed';
  created_at: string;
  updated_at: string;
  most_recent_instance: {
    ref: string;
    location: { path: string; start_line: number };
    message: { text: string };
  } | null;
  html_url: string;
}

export interface SecretScanningAlert {
  number: number;
  state: 'open' | 'resolved';
  secret_type: string;
  secret_type_display_name: string;
  created_at: string;
  resolved_at: string | null;
  html_url: string;
}

export interface SecurityReportData {
  repo: SecurityRepoConfig;
  dependabotAlerts: DependabotAlert[];
  codeScanningAlerts: CodeScanningAlert[];
  secretScanningAlerts: SecretScanningAlert[];
  dependabotEnabled: boolean;
  codeScanningEnabled: boolean;
  secretScanningEnabled: boolean;
  fetchedAt: string;
}
