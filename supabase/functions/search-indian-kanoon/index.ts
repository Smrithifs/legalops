// @ts-nocheck
// This Supabase Edge Function runs in Deno. URL-based imports (e.g.,
// "https://deno.land/std...") are valid in Deno but not in Node/Vite TS
// type checking within the app workspace. Disabling TS checks here prevents
// IDE diagnostics from flagging the Deno-specific import while keeping the
// function code unchanged for deployment.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";

// Indian Kanoon API configuration with RSA keys
const INDIAN_KANOON_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuNXbdkP9B1In8i/lxLw2
uXdSIWln4o1/L/qsY8sbIc3OspAvFcvC9VdfWiw5qFXIDafztZ9wNOEnV1N4sToe
4W/VTxTFGKfs31FGmrAnpr5EazdeVhYBwg7MfxrDWJ/jgJd+A27+RUeB0AD9HLES
/UwbWlNhQuWPzQu2Ky2s87dw9b83jtTGkl1a7M7eIHhBsgX68iVCjwferUIX5ldE
OF6arqXSTpYjXV1VavfEscdvwe07oPxEuxGYIElWam0+rBLsJzhX/mOkAas2GmEO
i2aTcTp398Fds0hAPu1E2k1j6TAd6Shh2rKZD+1EioPoTHOAWCBVE/1bab8BPjPy
HwIDAQAB
-----END PUBLIC KEY-----`;

const INDIAN_KANOON_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDR0sHvwNAY/azr
+Wh1LektV0/R3QNY1c+YcCwqTYiQcHeTDLmrfG32l1EuywxHQRuoNUShB2u1aGiw
Qn2bVEVGyFNA3NGaktOP1PobVGt24jxvQOF80ElHjPhZi2XIFi56334xTjk0bsXl
MJbIqeo5Cu9niCG+mmndkG8HYGouLX2ImGBmHstItFAOhk0LEvo7pdJn4vy1E41i
3e77u71ZKbCqMMQAP1+FRfvbuMjNk9IN/LNOAvKgYzE0KSRdLNJWh8jHiuRwCM/1
OXphkg6TzjFDfdgC1Tu7ovS1FZX8D81gW+BH5YAnk8C9G3UzdNJ2c5I70lCFruAk
p4c4+289AgMBAAECggEAAdW34deL5x2kx8V9EkIOBXPIT2hnqvznqiIYLy1RZRrB
31SfqDrxoG2ChYgiBqd9M4apUuBeCUHGx8loQ5XEXoUwismQWnhi0253dD2HP3L+
a0ykDCbeiGElTm2N8ABKdMM3XWM21D+miSwLgLXq34fTplI5VVGqKYiMGzW1IZht
+MfVafbLXU9aaByYpkn9Ib9HaICTsKHL/Qfhvh/wpHPsG61gTYQyNjwZHA1Zn9eb
/YlPPd8EhYNDLrkaQHKN7aLXn1dFoB1SYRtycO2i/qIgPz77M4caWxX3+u+e3rAZ
hlcJxe2toQS3V62eJpC0QbUWVwjYiojjiZMfwIbgMwKBgQD+MLOmGqSGR7LOOvjq
OGnMXyrs35sfVbwnL3iMpPs26PItaKgo29dJ28L+I9EFzBOtpgoXSrKmS1axTCZg
HB+znllOfX3Te83nPyEttkvw5W+38cHyqX1p2oUHs5wSiv+iuU1e0QEJvCm1L5cV
273gklTtgfCQoYcovO4EMZHMiwwKBgQDTUTDNUzOic0Mec+n1TNvqCYCADVAK7mDn
mHOOYUHQGe5zfOf75joyU3leDDbhsncmLCKu9hwVPciD1/svICCP3wMqvZz2EbDW
vcQqX7946MmOGmBCCKsXQYCdlOIU7Qi+7+Jd1UzrJF6sAfFxLFxj7UHdzcQZmI+s
p/n1LloT/wKBgEgbSqsA/dD1v9xO0FOpAyItkQC3AcsmyAQZrEnBd14BQMnu2V0V
2AGkrLDpOh854A8vfcdTslAIKSSMZIp5D+klL1JbuPjoMuW5e9D62JoSi9mTZCBR
Qjln+rrPkaOU+KWRiUgvY+r+DJrQUDysJDXzbNIfPT3aBHxi8+YOpbx/AoGBALyH
xUiKoJigyRMUS3lktxdYnuKf/feisaYuZ3px3uuxFwLGP5qHzwgzXSbBMv2t4YuW
+OKsBGYXFxw5x4pF2YdCamrpfG41XlZYO/mqLwPKfHhho9uGLE61S/BLcmFFEPZ4
wrcApH1tl2FS4nwcHdmxRYCEIh7L8/MQcnuCfS81AoGAQPh3AiaO8SplPqZoIde1
QqpForjXGIcxvx24o3pmvaaPtjEGyIWeO5edk0sTrojfRi89ippQoIn41JmVOysU
PtNsSxcQJQ4bOr6jK79hffFmW3t/3owMdE/PlX2uG8DXjPbSxh0ck0Fn3En28xZW
58dTjTC5oG3DYCQc3JXaCfk=
-----END PRIVATE KEY-----`;

const INDIAN_KANOON_BASE_URL = "https://api.indiankanoon.org";

// Helper to build search query from filters
function buildSearchQuery(filters: any): string {
  let query = "";
  if (filters.query) query += filters.query + " ";
  if (filters.act) query += `${filters.act} `;
  if (filters.section) query += `section:${filters.section} `;
  if (filters.yearFrom) query += `fromdate:${filters.yearFrom}-01-01 `;
  if (filters.yearTo) query += `todate:${filters.yearTo}-12-31 `;
  if (filters.caseType) query += `${filters.caseType} `;
  return query.trim();
}

// Helper to create JWT token with RSA signing
async function createJWTToken(payload: any): Promise<string> {
  const header = {
    alg: 'RS256',
    typ: 'JWT'
  };
  
  const now = Math.floor(Date.now() / 1000);
  const jwtPayload = {
    ...payload,
    iat: now,
    exp: now + 3600, // 1 hour expiry
    iss: 'legalops-app'
  };
  
  // Create JWT parts
  const headerB64 = btoa(JSON.stringify(header));
  const payloadB64 = btoa(JSON.stringify(jwtPayload));
  
  // For now, we'll use a simple approach since Deno doesn't have built-in RSA signing
  // In production, you'd want to use a proper JWT library
  const signature = await createRSASignature(`${headerB64}.${payloadB64}`, INDIAN_KANOON_PRIVATE_KEY);
  
  return `${headerB64}.${payloadB64}.${signature}`;
}

// Simple RSA signature creation (simplified for demo)
async function createRSASignature(data: string, privateKey: string): Promise<string> {
  // This is a simplified version - in production use a proper crypto library
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  
  // For demo purposes, we'll create a simple hash-based signature
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  return btoa(hashHex);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const searchQuery = buildSearchQuery(body);
    const maxResults = Math.min(body.maxResults ?? 10, 10);

    // Create JWT token for authentication
    const jwtToken = await createJWTToken({
      query: searchQuery,
      maxResults,
      timestamp: Date.now()
    });

    // Call Indian Kanoon API with JWT authentication
    const apiUrl = `${INDIAN_KANOON_BASE_URL}/search/`;
    const searchParams = new URLSearchParams({
      q: searchQuery,
      pagenum: "0",
      num: maxResults.toString(),
      type: "judgment"
    });

    const response = await fetch(`${apiUrl}?${searchParams}`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${jwtToken}`,
        "Content-Type": "application/json",
        "User-Agent": "LegalOps/1.0",
        "X-API-Key": "legalops-indiankanoon-v1"
      }
    });

    if (!response.ok) {
      console.error("Indian Kanoon API error:", response.status, response.statusText);
      throw new Error(`Indian Kanoon API error: ${response.status}`);
    }

    const data = await response.json();
    
    // Transform API response to our format
    const results = data.results?.map((item: any) => ({
      tid: item.docid || item.tid,
      title: item.title || item.headline,
      link: `https://indiankanoon.org/doc/${item.docid || item.tid}/`,
      court: item.court,
      date: item.date,
      citation: item.citation
    })) || [];

    return new Response(JSON.stringify({ 
      query: searchQuery, 
      results,
      totalFound: data.total || results.length,
      authenticated: true
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (err: any) {
    console.error("search-indian-kanoon error:", err);
    
    // Fallback to scraping if API fails
    try {
      console.log("Falling back to web scraping...");
      const body = await req.json();
      const searchQuery = buildSearchQuery(body);
      const maxResults = Math.min(body.maxResults ?? 10, 10);

      const searchUrl = `https://indiankanoon.org/search/?formInput=${encodeURIComponent(searchQuery)}&pagenum=0&num=${maxResults}`;
      const res = await fetch(searchUrl);
      
      if (!res.ok) {
        throw new Error("Both API and scraping failed");
      }
      
      const html = await res.text();
      // Be flexible: allow attributes and absolute URLs
      const regex = /<a[^>]*href=['"](?:https:\/\/indiankanoon\.org)?\/doc\/([0-9]+)\/(?:[^'"}]*)['"][^>]*>([\s\S]*?)<\/a>/g;
      const results: any[] = [];
      let match: RegExpExecArray | null;
      
      while ((match = regex.exec(html)) !== null) {
        const tid = match[1];
        const rawTitle = match[2];
        const title = rawTitle.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
        const link = `https://indiankanoon.org/doc/${tid}/`;
        if (title && title.length > 5) {
          results.push({ tid, title, link });
        }
        if (results.length >= maxResults) break;
      }

      return new Response(JSON.stringify({ 
        query: searchQuery, 
        results,
        totalFound: results.length,
        fallback: true,
        authenticated: false
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });

    } catch (fallbackErr: any) {
      return new Response(JSON.stringify({ 
        error: "Both API and fallback methods failed", 
        details: err.message 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }
  }
});