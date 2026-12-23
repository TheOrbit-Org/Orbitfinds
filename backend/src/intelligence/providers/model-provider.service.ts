import type { AppConfig } from "../../config/env.js";
import { isolateUntrustedPromptData, sanitizeUntrustedText } from "../core/security-guard.js";
import { getDiscoveryModel, type DiscoveryPrediction } from "../models/discovery-model.js";

export type ProviderId =
  | "discovery-native"
  | "openai-compatible"
  | "google-gemini"
  | "anthropic-claude"
  | "ollama-local";

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  mode: "native" | "cloud" | "local";
  available: boolean;
  reason?: string;
}

/**
 * Multi-Model Intelligence Provider Service
 * Adapted from Orbit Guardian `LlmGateway`, stripped of heavy PyTorch/HuggingFace dependencies.
 * Always prioritizes the ultra-light custom-trained `discovery-native` engine (<1ms, $0),
 * optionally delegating complex multi-clause queries to external providers with injection isolation.
 */
export class ModelProviderService {
  static listProviders(config: AppConfig): ProviderStatus[] {
    return [
      {
        id: "discovery-native",
        name: "Orbit Discovery SLM (Custom Trained)",
        mode: "native",
        available: true,
      },
      {
        id: "openai-compatible",
        name: `OpenAI-Compatible (${config.llmModel})`,
        mode: "cloud",
        available: Boolean(config.llmProviderUrl && config.llmApiKey),
        reason: !config.llmProviderUrl || !config.llmApiKey ? "Requires LLM_PROVIDER_URL & LLM_API_KEY" : undefined,
      },
      {
        id: "google-gemini",
        name: "Google Gemini (Optional)",
        mode: "cloud",
        available: Boolean(process.env.GEMINI_API_KEY),
        reason: !process.env.GEMINI_API_KEY ? "Requires GEMINI_API_KEY" : undefined,
      },
      {
        id: "anthropic-claude",
        name: "Anthropic Claude (Optional)",
        mode: "cloud",
        available: Boolean(process.env.ANTHROPIC_API_KEY),
        reason: !process.env.ANTHROPIC_API_KEY ? "Requires ANTHROPIC_API_KEY" : undefined,
      },
      {
        id: "ollama-local",
        name: "Ollama Local Endpoint (Optional)",
        mode: "local",
        available: Boolean(process.env.OLLAMA_BASE_URL),
        reason: !process.env.OLLAMA_BASE_URL ? "Requires OLLAMA_BASE_URL" : undefined,
      },
    ];
  }

  static classifyWithNativeModel(text: string): DiscoveryPrediction {
    const clean = sanitizeUntrustedText(text, 8192).text;
    return getDiscoveryModel().predict(clean);
  }

  /**
   * Calls configured optional LLM with strict system/data isolation and JSON validation.
   * Returns null immediately if no provider is configured or on any timeout/failure.
   */
  static async extractStructuredJson<T>(
    systemInstruction: string,
    untrustedLabel: string,
    untrustedInput: string,
    config: AppConfig
  ): Promise<{ provider: ProviderId; data: T } | null> {
    const isolated = isolateUntrustedPromptData(untrustedLabel, untrustedInput);

    // 1. OpenAI-compatible provider (primary configured option)
    if (config.llmProviderUrl && config.llmApiKey) {
      try {
        const res = await fetch(config.llmProviderUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.llmApiKey}`,
          },
          body: JSON.stringify({
            model: config.llmModel,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: isolated },
            ],
          }),
          signal: AbortSignal.timeout(3500),
        });
        if (res.ok) {
          const payload = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const raw = payload.choices?.[0]?.message?.content;
          if (raw) {
            return { provider: "openai-compatible", data: JSON.parse(raw) as T };
          }
        }
      } catch {
        // Fall through cleanly to next configured provider or native model
      }
    }

    // 2. Google Gemini REST API (if configured)
    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: isolated }] }],
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
          }),
          signal: AbortSignal.timeout(3500),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            return { provider: "google-gemini", data: JSON.parse(raw) as T };
          }
        }
      } catch {
        // Fall back safely
      }
    }

    // 3. Optional Ollama local inference
    const ollamaBase = process.env.OLLAMA_BASE_URL;
    if (ollamaBase) {
      try {
        const res = await fetch(`${ollamaBase.replace(/\/+$/, "")}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: process.env.OLLAMA_MODEL || "llama3.2:3b",
            stream: false,
            format: "json",
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: isolated },
            ],
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const payload = (await res.json()) as { message?: { content?: string } };
          if (payload.message?.content) {
            return { provider: "ollama-local", data: JSON.parse(payload.message.content) as T };
          }
        }
      } catch {
        // Fall back safely
      }
    }

    return null;
  }
}
