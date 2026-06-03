export interface IdeTotal {
  ide: string;
  user_initiated_interaction_count: number;
  code_generation_activity_count: number;
  code_acceptance_activity_count: number;
  loc_suggested_to_add_sum: number;
  loc_suggested_to_delete_sum: number;
  loc_added_sum: number;
  loc_deleted_sum: number;
  last_known_plugin_version?: {
    sampled_at: string;
    plugin: string;
    plugin_version: string;
  };
  last_known_ide_version?: {
    sampled_at: string;
    ide_version: string;
  };
}

export interface FeatureTotal {
  feature: string;
  user_initiated_interaction_count: number;
  code_generation_activity_count: number;
  code_acceptance_activity_count: number;
  loc_suggested_to_add_sum: number;
  loc_suggested_to_delete_sum: number;
  loc_added_sum: number;
  loc_deleted_sum: number;
}

export interface LanguageFeatureTotal {
  language: string;
  feature: string;
  code_generation_activity_count: number;
  code_acceptance_activity_count: number;
  loc_suggested_to_add_sum: number;
  loc_suggested_to_delete_sum: number;
  loc_added_sum: number;
  loc_deleted_sum: number;
}

export interface LanguageModelTotal {
  language: string;
  model: string;
  code_generation_activity_count: number;
  code_acceptance_activity_count: number;
  loc_suggested_to_add_sum: number;
  loc_suggested_to_delete_sum: number;
  loc_added_sum: number;
  loc_deleted_sum: number;
}

export interface ModelFeatureTotal {
  model: string;
  feature: string;
  user_initiated_interaction_count: number;
  code_generation_activity_count: number;
  code_acceptance_activity_count: number;
  loc_suggested_to_add_sum: number;
  loc_suggested_to_delete_sum: number;
  loc_added_sum: number;
  loc_deleted_sum: number;
}

export interface CliTotals {
  session_count: number;
  request_count: number;
  prompt_count: number;
  token_usage: {
    output_tokens_sum: number;
    prompt_tokens_sum: number;
    avg_tokens_per_request: number;
  };
  last_known_cli_version?: {
    sampled_at: string;
    cli_version: string;
  };
}

export interface CopilotRecord {
  report_start_day: string;
  report_end_day: string;
  day: string;
  organization_id: string;
  enterprise_id: string;
  user_id: number;
  user_login: string;
  user_initiated_interaction_count: number;
  code_generation_activity_count: number;
  code_acceptance_activity_count: number;
  totals_by_ide: IdeTotal[];
  totals_by_feature: FeatureTotal[];
  totals_by_language_feature: LanguageFeatureTotal[];
  totals_by_language_model: LanguageModelTotal[];
  totals_by_model_feature: ModelFeatureTotal[];
  used_agent: boolean;
  used_chat: boolean;
  used_cli: boolean;
  used_copilot_coding_agent: boolean;
  used_copilot_cloud_agent: boolean;
  used_copilot_code_review_active: boolean;
  used_copilot_code_review_passive: boolean;
  totals_by_cli?: CliTotals;
  loc_suggested_to_add_sum: number;
  loc_suggested_to_delete_sum: number;
  loc_added_sum: number;
  loc_deleted_sum: number;
}
