
/**
 * Utility for Google Gemini API completion (text only).
 * Returns .candidates[0].content.parts[0].text
 */
export async function geminiTextCompletion({
  apiKey,
  prompt,
  systemInstruction,
  modelOverride
}: { apiKey: string, prompt: string, systemInstruction?: string, modelOverride?: string }) {
  const apiVersion = (import.meta as any).env?.VITE_GEMINI_API_VERSION || 'v1beta';
  const primaryModel = (import.meta as any).env?.VITE_GEMINI_MODEL || 'gemini-1.5-flash';
  const fallbackModel = (import.meta as any).env?.VITE_GEMINI_FALLBACK_MODEL || 'gemini-1.5-flash-8b';
  const model = modelOverride || primaryModel;
  const buildUrl = (m: string) => `https://generativelanguage.googleapis.com/${apiVersion}/models/${m}:generateContent?key=${apiKey}`;
  let apiUrl = buildUrl(model);
  const messages = [];
  
  if (systemInstruction) {
    messages.push({ role: "user", parts: [{ text: systemInstruction }] });
  }
  messages.push({ role: "user", parts: [{ text: prompt }] });

  const body = { contents: messages };
  
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  
  if (!res.ok) {
    // Try to parse a more descriptive error and throw it
    let errMsg = "Gemini API error";
    let quotaError = false;
    let notFoundOrUnsupported = false;
    let errorData: any = null;
    try {
      errorData = await res.json();
      if (errorData?.error?.message) {
        errMsg = `Gemini API error: ${errorData.error.message}`;
        const m = String(errorData.error.message).toLowerCase();
        if (m.includes('quota') || m.includes('free_tier') || m.includes('rate limit')) {
          quotaError = true;
        }
        if (m.includes('not found') || m.includes('not supported') || m.includes('unsupported') || m.includes('listmodels')) {
          notFoundOrUnsupported = true;
        }
      }
    } catch {}

    // On quota/rate limit errors, attempt fallback model once
    if (quotaError && fallbackModel && model !== fallbackModel) {
      try {
        apiUrl = buildUrl(fallbackModel);
        const res2 = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });

        if (!res2.ok) {
          let errMsg2 = errMsg;
          try {
            const errorData2 = await res2.json();
            if (errorData2?.error?.message) {
              errMsg2 = `Gemini API error (fallback): ${errorData2.error.message}`;
            }
          } catch {}
          throw new Error(errMsg2);
        }

        const data2 = await res2.json();
        const text2 = data2?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text2) throw new Error("Gemini produced no output (fallback)");
        return text2;
      } catch (e) {
        throw new Error(typeof e === 'string' ? e : (e as Error).message || errMsg);
      }
    }

    // If model is not found/unsupported for this API version, discover available models and try one
    if (notFoundOrUnsupported) {
      try {
        const listUrl = `https://generativelanguage.googleapis.com/${apiVersion}/models?key=${apiKey}`;
        const listRes = await fetch(listUrl);
        if (listRes.ok) {
          const listData = await listRes.json();
          const names: string[] = Array.isArray(listData?.models)
            ? listData.models.map((m: any) => String(m?.name || '')).filter(Boolean)
            : [];

          // Prefer flash variants
          const preferredOrder = [
            'gemini-1.5-flash',
            'gemini-1.5-flash-8b',
            'gemini-1.5-pro',
          ];
          const pick = preferredOrder.find(p => names.some(n => n.includes(p))) || names.find(n => /gemini/i.test(n));

          if (pick) {
            // model names from ListModels are full names like "models/gemini-1.5-flash"
            const id = pick.replace(/^models\//, '');
            apiUrl = buildUrl(id);
            const res3 = await fetch(apiUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body)
            });
            if (res3.ok) {
              const data3 = await res3.json();
              const text3 = data3?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (!text3) throw new Error("Gemini produced no output (discovered model)");
              return text3;
            }
          }
        }
      } catch {}
    }

    throw new Error(errMsg);
  }
  
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini produced no output");
  return text;
}

// Add the callGeminiAPI function that QABot expects
export async function callGeminiAPI(prompt: string, apiKey: string, systemInstruction?: string, modelOverride?: string) {
  return await geminiTextCompletion({ apiKey, prompt, systemInstruction, modelOverride });
}
