import type { CopilotRecord } from '../types/copilot';

/** Parses a file containing either a JSON array or concatenated JSON objects */
export function parseRecords(text: string): CopilotRecord[] {
  const trimmed = text.trim();

  // Try JSON array first
  if (trimmed.startsWith('[')) {
    return JSON.parse(trimmed) as CopilotRecord[];
  }

  // NDJSON or concatenated objects — split on newlines between objects
  const records: CopilotRecord[] = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        const chunk = trimmed.slice(start, i + 1);
        records.push(JSON.parse(chunk) as CopilotRecord);
        start = -1;
      }
    }
  }

  return records;
}

export interface OverviewStats {
  totalInteractions: number;
  totalLocAdded: number;
  totalLocSuggested: number;
  avgAcceptanceRate: number;
  activeUsers: number;
  activeDays: number;
  reportStart: string;
  reportEnd: string;
}

export function computeOverview(records: CopilotRecord[]): OverviewStats {
  const users = new Set(records.map((r) => r.user_login));
  const days = new Set(records.map((r) => r.day));
  const totalGen = records.reduce((s, r) => s + r.code_generation_activity_count, 0);
  const totalAcc = records.reduce((s, r) => s + r.code_acceptance_activity_count, 0);

  return {
    totalInteractions: records.reduce((s, r) => s + r.user_initiated_interaction_count, 0),
    totalLocAdded: records.reduce((s, r) => s + r.loc_added_sum, 0),
    totalLocSuggested: records.reduce((s, r) => s + r.loc_suggested_to_add_sum, 0),
    avgAcceptanceRate: totalGen > 0 ? (totalAcc / totalGen) * 100 : 0,
    activeUsers: users.size,
    activeDays: days.size,
    reportStart: records[0]?.report_start_day ?? '',
    reportEnd: records[0]?.report_end_day ?? '',
  };
}

export interface DailyActivity {
  day: string;
  interactions: number;
  codeGenerations: number;
  locAdded: number;
  locSuggested: number;
}

export function computeDailyActivity(records: CopilotRecord[]): DailyActivity[] {
  const map = new Map<string, DailyActivity>();

  for (const r of records) {
    const existing = map.get(r.day) ?? {
      day: r.day,
      interactions: 0,
      codeGenerations: 0,
      locAdded: 0,
      locSuggested: 0,
    };
    existing.interactions += r.user_initiated_interaction_count;
    existing.codeGenerations += r.code_generation_activity_count;
    existing.locAdded += r.loc_added_sum;
    existing.locSuggested += r.loc_suggested_to_add_sum;
    map.set(r.day, existing);
  }

  return Array.from(map.values()).sort((a, b) => a.day.localeCompare(b.day));
}

export interface FeatureStat {
  feature: string;
  interactions: number;
  codeGenerations: number;
  locAdded: number;
}

export function computeFeatureStats(records: CopilotRecord[]): FeatureStat[] {
  const map = new Map<string, FeatureStat>();

  for (const r of records) {
    for (const f of r.totals_by_feature) {
      const existing = map.get(f.feature) ?? {
        feature: f.feature,
        interactions: 0,
        codeGenerations: 0,
        locAdded: 0,
      };
      existing.interactions += f.user_initiated_interaction_count;
      existing.codeGenerations += f.code_generation_activity_count;
      existing.locAdded += f.loc_added_sum;
      map.set(f.feature, existing);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.interactions - a.interactions);
}

export interface LanguageStat {
  language: string;
  locAdded: number;
  codeGenerations: number;
}

export function computeLanguageStats(records: CopilotRecord[]): LanguageStat[] {
  const map = new Map<string, LanguageStat>();

  for (const r of records) {
    for (const lf of r.totals_by_language_feature) {
      const existing = map.get(lf.language) ?? {
        language: lf.language,
        locAdded: 0,
        codeGenerations: 0,
      };
      existing.locAdded += lf.loc_added_sum;
      existing.codeGenerations += lf.code_generation_activity_count;
      map.set(lf.language, existing);
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.locAdded - a.locAdded)
    .slice(0, 10);
}

export interface ModelStat {
  model: string;
  codeGenerations: number;
  locAdded: number;
}

export function computeModelStats(records: CopilotRecord[]): ModelStat[] {
  const map = new Map<string, ModelStat>();

  for (const r of records) {
    for (const lm of r.totals_by_language_model) {
      const existing = map.get(lm.model) ?? {
        model: lm.model,
        codeGenerations: 0,
        locAdded: 0,
      };
      existing.codeGenerations += lm.code_generation_activity_count;
      existing.locAdded += lm.loc_added_sum;
      map.set(lm.model, existing);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.codeGenerations - a.codeGenerations);
}

export interface UserStat {
  user_login: string;
  interactions: number;
  codeGenerations: number;
  codeAcceptances: number;
  acceptanceRate: number;
  locAdded: number;
  locSuggested: number;
  daysActive: number;
  usedChat: boolean;
  usedAgent: boolean;
  usedCodeReview: boolean;
  usedCli: boolean;
  ides: string[];
}

export function computeUserStats(records: CopilotRecord[]): UserStat[] {
  const map = new Map<string, UserStat>();

  for (const r of records) {
    const existing = map.get(r.user_login) ?? {
      user_login: r.user_login,
      interactions: 0,
      codeGenerations: 0,
      codeAcceptances: 0,
      acceptanceRate: 0,
      locAdded: 0,
      locSuggested: 0,
      daysActive: 0,
      usedChat: false,
      usedAgent: false,
      usedCodeReview: false,
      usedCli: false,
      ides: [],
    };

    existing.interactions += r.user_initiated_interaction_count;
    existing.codeGenerations += r.code_generation_activity_count;
    existing.codeAcceptances += r.code_acceptance_activity_count;
    existing.locAdded += r.loc_added_sum;
    existing.locSuggested += r.loc_suggested_to_add_sum;
    existing.daysActive += 1;
    existing.usedChat = existing.usedChat || r.used_chat;
    existing.usedAgent = existing.usedAgent || r.used_agent;
    existing.usedCodeReview = existing.usedCodeReview || r.used_copilot_code_review_active;
    existing.usedCli = existing.usedCli || r.used_cli;

    for (const ide of r.totals_by_ide) {
      if (!existing.ides.includes(ide.ide)) existing.ides.push(ide.ide);
    }

    map.set(r.user_login, existing);
  }

  const stats = Array.from(map.values());
  for (const s of stats) {
    s.acceptanceRate = s.codeGenerations > 0
      ? (s.codeAcceptances / s.codeGenerations) * 100
      : 0;
  }

  return stats.sort((a, b) => b.interactions - a.interactions);
}

export interface UserModelStat {
  user_login: string;
  /** model name → { codeGenerations, locAdded } */
  models: Record<string, { codeGenerations: number; locAdded: number }>;
  total: number;
}

export function computeUserModelStats(records: CopilotRecord[]): { rows: UserModelStat[]; allModels: string[] } {
  const map = new Map<string, UserModelStat>();
  const modelSet = new Set<string>();

  for (const r of records) {
    for (const lm of r.totals_by_language_model) {
      modelSet.add(lm.model);
      const row = map.get(r.user_login) ?? { user_login: r.user_login, models: {}, total: 0 };
      const bucket = row.models[lm.model] ?? { codeGenerations: 0, locAdded: 0 };
      bucket.codeGenerations += lm.code_generation_activity_count;
      bucket.locAdded += lm.loc_added_sum;
      row.models[lm.model] = bucket;
      map.set(r.user_login, row);
    }
  }

  const allModels = Array.from(modelSet).sort();
  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    total: Object.values(r.models).reduce((s, m) => s + m.codeGenerations, 0),
  })).sort((a, b) => b.total - a.total);

  return { rows, allModels };
}

export interface IdeVersionEntry {
  user_login: string;
  ide: string;
  plugin: string;
  pluginVersion: string;
  ideVersion: string;
  sampledAt: string;
}

export function computeIdeVersions(records: CopilotRecord[]): IdeVersionEntry[] {
  const seen = new Set<string>();
  const entries: IdeVersionEntry[] = [];

  for (const r of records) {
    for (const ide of r.totals_by_ide) {
      const key = `${r.user_login}:${ide.ide}`;
      if (!seen.has(key)) {
        seen.add(key);
        entries.push({
          user_login: r.user_login,
          ide: ide.ide,
          plugin: ide.last_known_plugin_version?.plugin ?? '',
          pluginVersion: ide.last_known_plugin_version?.plugin_version ?? '',
          ideVersion: ide.last_known_ide_version?.ide_version ?? '',
          sampledAt: ide.last_known_plugin_version?.sampled_at ?? '',
        });
      }
    }
  }

  return entries;
}

export interface TokenSummary {
  totalOutputTokens: number;
  totalPromptTokens: number;
  totalRequests: number;
  totalSessions: number;
  totalPrompts: number;
  avgTokensPerRequest: number;
  cliUsers: number;
}

export interface UserTokenStat {
  user_login: string;
  sessions: number;
  requests: number;
  promptCount: number;
  outputTokens: number;
  promptTokens: number;
  totalTokens: number;
  avgPerRequest: number;
  cliVersion: string;
}

export interface DailyTokenStat {
  day: string;
  outputTokens: number;
  promptTokens: number;
  requests: number;
}

export interface TokenStats {
  summary: TokenSummary;
  byUser: UserTokenStat[];
  byDay: DailyTokenStat[];
}

export function computeTokenStats(records: CopilotRecord[]): TokenStats {
  const userMap = new Map<string, UserTokenStat>();
  const dayMap = new Map<string, DailyTokenStat>();

  for (const r of records) {
    const cli = r.totals_by_cli;
    if (!cli || !cli.token_usage) continue;

    const { output_tokens_sum, prompt_tokens_sum } = cli.token_usage;

    // per-user
    const existing = userMap.get(r.user_login) ?? {
      user_login: r.user_login,
      sessions: 0,
      requests: 0,
      promptCount: 0,
      outputTokens: 0,
      promptTokens: 0,
      totalTokens: 0,
      avgPerRequest: 0,
      cliVersion: '',
    };
    existing.sessions += cli.session_count;
    existing.requests += cli.request_count;
    existing.promptCount += cli.prompt_count;
    existing.outputTokens += output_tokens_sum;
    existing.promptTokens += prompt_tokens_sum;
    existing.totalTokens += output_tokens_sum + prompt_tokens_sum;
    if (cli.last_known_cli_version?.cli_version) {
      existing.cliVersion = cli.last_known_cli_version.cli_version;
    }
    userMap.set(r.user_login, existing);

    // per-day
    const dayEntry = dayMap.get(r.day) ?? { day: r.day, outputTokens: 0, promptTokens: 0, requests: 0 };
    dayEntry.outputTokens += output_tokens_sum;
    dayEntry.promptTokens += prompt_tokens_sum;
    dayEntry.requests += cli.request_count;
    dayMap.set(r.day, dayEntry);
  }

  // compute avg per request for each user
  const byUser = Array.from(userMap.values()).map((u) => ({
    ...u,
    avgPerRequest: u.requests > 0 ? Math.round(u.totalTokens / u.requests) : 0,
  })).sort((a, b) => b.totalTokens - a.totalTokens);

  const byDay = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));

  const totalOutputTokens = byUser.reduce((s, u) => s + u.outputTokens, 0);
  const totalPromptTokens = byUser.reduce((s, u) => s + u.promptTokens, 0);
  const totalRequests = byUser.reduce((s, u) => s + u.requests, 0);

  return {
    summary: {
      totalOutputTokens,
      totalPromptTokens,
      totalRequests,
      totalSessions: byUser.reduce((s, u) => s + u.sessions, 0),
      totalPrompts: byUser.reduce((s, u) => s + u.promptCount, 0),
      avgTokensPerRequest: totalRequests > 0 ? Math.round((totalOutputTokens + totalPromptTokens) / totalRequests) : 0,
      cliUsers: byUser.length,
    },
    byUser,
    byDay,
  };
}
