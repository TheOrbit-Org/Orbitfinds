import type { AppConfig } from "../../config/env.js";
import type { HostingModel, PricingModel, ProjectType } from "../../database/schemas.js";
import { deterministicIntentParse, isNaturalLanguageQuery, type ParsedSearchIntent } from "../../integrations/llm-search.js";
import { sanitizeUntrustedText } from "../core/security-guard.js";
import { ModelProviderService } from "../providers/model-provider.service.js";

export interface UnderstoodQuery extends ParsedSearchIntent {
  predictedCategories: Array<{ name: string; confidence: number }>;
  predictedType?: ProjectType;
  modelProvider: string;
}

/**
 * Query Understanding Service
 * Unifies rule-based constraint parsing, our custom-trained Discovery SLM weights
 * (`orbit-discovery-slm-v1`), and optional external LLM enrichment for complex
 * natural-language queries. Ordinary queries execute deterministically in < 1ms.
 */
export class QueryUnderstandingService {
  static async understand(rawQuery: string, config: AppConfig): Promise<UnderstoodQuery> {
    const cleanQuery = sanitizeUntrustedText(rawQuery, 512).text;
    const base = deterministicIntentParse(cleanQuery);
    const nativePred = ModelProviderService.classifyWithNativeModel(cleanQuery);

    // Enrich category hint from custom-trained Discovery model when deterministic rules didn't pin one
    const topNative = nativePred.categories[0];
    const resolvedCategory =
      base.category || (topNative && topNative.confidence >= 0.42 ? topNative.name : undefined);

    const enrichedBase: UnderstoodQuery = {
      ...base,
      category: resolvedCategory,
      predictedCategories: nativePred.categories,
      predictedType: nativePred.typeConfidence >= 0.5 ? nativePred.predictedType : base.type,
      modelProvider: "discovery-native",
    };

    if (!isNaturalLanguageQuery(cleanQuery)) {
      return enrichedBase;
    }

    const llmRes = await ModelProviderService.extractStructuredJson<{
      keywords?: string[];
      category?: string | null;
      pricing?: PricingModel | null;
      hosting?: HostingModel | null;
      type?: ProjectType | null;
      alternativeTo?: string | null;
      technologies?: string[];
    }>(
      "Extract software discovery search criteria as strict JSON with keys: keywords (string[]), category (string|null), pricing ('Free'|'Freemium'|'Paid'|null), hosting ('Cloud'|'Self-hosted'|'Local'|null), type ('OSS'|'AI'|'API'|'Tool'|'Service'|'Extension'|null), alternativeTo (string|null), technologies (string[]).",
      "search_query",
      cleanQuery,
      config
    );

    if (!llmRes?.data) {
      return enrichedBase;
    }

    const parsed = llmRes.data;
    return {
      keywords: Array.isArray(parsed.keywords) && parsed.keywords.length > 0 ? parsed.keywords.slice(0, 12) : enrichedBase.keywords,
      category: parsed.category || enrichedBase.category,
      pricing: parsed.pricing || enrichedBase.pricing,
      hosting: parsed.hosting || enrichedBase.hosting,
      type: parsed.type || enrichedBase.type,
      alternativeTo: parsed.alternativeTo || enrichedBase.alternativeTo,
      technologies: Array.isArray(parsed.technologies) && parsed.technologies.length > 0 ? parsed.technologies.slice(0, 10) : enrichedBase.technologies,
      predictedCategories: nativePred.categories,
      predictedType: parsed.type || enrichedBase.predictedType,
      usedLlm: true,
      modelProvider: llmRes.provider,
    };
  }
}
