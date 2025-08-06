import { callGeminiAPI } from "./geminiApi";

export interface SearchFilters {
  query?: string;
  keyword?: string;
  citation?: string;
  jurisdiction?: string;
  act?: string;
  section?: string;
  provision?: string;
  judge?: string;
  yearFrom?: string;
  yearTo?: string;
  caseType?: string;
  maxResults?: number;
}

export interface IndianKanoonCase {
  tid: string;
  title: string;
  link: string;
  court?: string;
  date?: string;
  citation?: string;
  aiSummary?: string;
  ratioDecidendi?: string;
  keywords?: string[];
}

export interface SearchResponse {
  query: string;
  results: IndianKanoonCase[];
  totalFound: number;
  authenticated?: boolean;
  fallback?: boolean;
}

export interface CaseResponse {
  tid: string;
  text: string;
  citation?: string;
  court?: string;
  date?: string;
  authenticated?: boolean;
  fallback?: boolean;
}

// Real scraping of Indian Kanoon cases
async function scrapeIndianKanoonCases(filters: SearchFilters): Promise<SearchResponse> {
  try {
    // Build search query
    let query = "";
    if (filters.query) query += filters.query + " ";
    if (filters.act) query += `${filters.act} `;
    if (filters.section) query += `section:${filters.section} `;
    if (filters.yearFrom) query += `fromdate:${filters.yearFrom}-01-01 `;
    if (filters.yearTo) query += `todate:${filters.yearTo}-12-31 `;
    if (filters.caseType) query += `${filters.caseType} `;
    query = query.trim();

    // Scrape from Indian Kanoon website
    const searchUrl = `https://indiankanoon.org/search/?formInput=${encodeURIComponent(query)}&pagenum=0&num=${filters.maxResults || 10}`;
    console.log('Scraping Indian Kanoon:', searchUrl);
    
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Scraping failed: ${response.status}`);
    }
    
    const html = await response.text();
    
    // Parse results from HTML - look for case links
    const regex = /<a href="\/doc\/([0-9]+)\/">([\s\S]*?)<\/a>/g;
    const results: IndianKanoonCase[] = [];
    let match: RegExpExecArray | null;
    
    while ((match = regex.exec(html)) !== null) {
      const tid = match[1];
      const rawTitle = match[2];
      const title = rawTitle.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
      const link = `https://indiankanoon.org/doc/${tid}/`;
      
      // Only add if it's a real case (not just sections)
      if (title && !title.includes("Section") && title.length > 10) {
        results.push({ tid, title, link });
        if (results.length >= (filters.maxResults || 10)) break;
      }
    }

    console.log(`Found ${results.length} real cases`);

    return {
      query,
      results,
      totalFound: results.length,
      authenticated: false,
      fallback: false
    };

  } catch (error) {
    console.error("Scraping error:", error);
    throw error;
  }
}

// Scrape individual case text from Indian Kanoon
async function scrapeCaseText(tid: string): Promise<CaseResponse> {
  try {
    const url = `https://indiankanoon.org/doc/${tid}/`;
    console.log('Scraping case from:', url);
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error("Failed to fetch case page");
    }
    
    const html = await response.text();
    
    // Extract the main judgement text
    let text = "";
    const preMatch = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
    if (preMatch) {
      text = preMatch[1];
    } else {
      // Try to extract from div content
      const contentMatch = html.match(/<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
      if (contentMatch) {
        text = contentMatch[1];
      } else {
        // fallback: strip tags from body
        text = html.replace(/<[^>]*>/g, " ");
      }
    }
    text = text.replace(/\s+/g, " ").trim();

    // Try to extract citation and court info
    let citation = "";
    let court = "";
    let date = "";
    
    const citationMatch = html.match(/citation[^>]*>([^<]+)</i);
    if (citationMatch) citation = citationMatch[1].trim();
    
    const courtMatch = html.match(/court[^>]*>([^<]+)</i);
    if (courtMatch) court = courtMatch[1].trim();

    // Extract date from publishdate or other patterns
    const dateMatch = html.match(/publishdate[^>]*>([^<]+)</i);
    if (dateMatch) date = dateMatch[1].trim();

    return {
      tid,
      text,
      citation,
      court,
      date,
      authenticated: false,
      fallback: false
    };

  } catch (error) {
    console.error("Case scraping error:", error);
    throw error;
  }
}

// Search Indian Kanoon cases - real scraping only
export async function searchIndianKanoonCases(filters: SearchFilters): Promise<SearchResponse> {
  try {
    console.log('Searching real Indian Kanoon cases with filters:', filters);
    return await scrapeIndianKanoonCases(filters);
  } catch (error) {
    console.error("Indian Kanoon search error:", error);
    throw new Error("Failed to search Indian Kanoon - please try again");
  }
}

// Fetch individual case text - real scraping only
export async function fetchIndianKanoonCaseText(tid: string): Promise<CaseResponse> {
  try {
    console.log('Fetching real case text for:', tid);
    return await scrapeCaseText(tid);
  } catch (error) {
    console.error("Indian Kanoon case fetch error:", error);
    throw new Error("Failed to fetch case text - please try again");
  }
}

// Summarize a case using Gemini, ensuring >1000 words and ratio decidendi
export async function summarizeCase(
  caseText: string,
  geminiKey: string,
  caseTitle: string,
  citation?: string
): Promise<{ summary: string; ratioDecidendi: string; keywords: string[] }> {
  const prompt = `You are a senior law clerk. Study the following Indian judgment and prepare a comprehensive case note of at least 1000 words. Your output must contain:

1. Citation (if provided): ${citation || 'Not provided'}
2. Detailed procedural and factual background
3. The court's reasoning broken down thematically
4. RATIO DECIDENDI (mark this section clearly)
5. Key precedents relied upon
6. Impact and relevance
7. 15 important KEYWORDS drawn verbatim from the judgment (bullet list)

Judgment to analyse:

=====
${caseText.slice(0, 12000)}
=====`;
  
  const full = await callGeminiAPI(prompt, geminiKey);
  
  // Parse ratio decidendi and keywords
  const ratioMatch = full.match(/RATIO DECIDENDI[\s:\-]*([\s\S]*?)(?:\n\n|$)/i);
  const ratio = ratioMatch ? ratioMatch[1].trim() : "";
  
  const keywordsMatch = full.match(/KEYWORDS[\s:\-]*([\s\S]*?)(?:\n\n|$)/i);
  let keywords: string[] = [];
  if (keywordsMatch) {
    keywords = keywordsMatch[1]
      .split(/[,\n\-•]+/)
      .map((k) => k.trim())
      .filter(Boolean);
  }
  
  return { summary: full, ratioDecidendi: ratio, keywords };
}

// Generate relevant case links using AI
export async function generateRelevantCaseLinks(
  searchFilters: SearchFilters, 
  geminiKey: string
): Promise<string[]> {
  try {
    const prompt = `You are an expert legal researcher. Based on the following search criteria, generate 5-10 relevant Indian case law links from Indian Kanoon.

Search Criteria:
- Keyword: ${searchFilters.keyword || 'Not specified'}
- Citation: ${searchFilters.citation || 'Not specified'}
- Jurisdiction: ${searchFilters.jurisdiction || 'Not specified'}
- Case Type: ${searchFilters.caseType || 'Not specified'}
- Legal Provision: ${searchFilters.provision || 'Not specified'}
- Judge: ${searchFilters.judge || 'Not specified'}
- Year Range: ${searchFilters.yearFrom ? `${searchFilters.yearFrom}-${searchFilters.yearTo || 'present'}` : 'All years'}

Please provide ONLY the case IDs (numbers) from Indian Kanoon URLs like "https://indiankanoon.org/doc/123456/".
Return ONLY the numbers, one per line, like:
123456
789012
345678

Focus on the most relevant and landmark cases that match the search criteria.`;

    const response = await callGeminiAPI(prompt, geminiKey);

    // Parse the response to extract case IDs
    const lines = response.split('\n').filter(line => line.trim().match(/^\d+$/));
    return lines.slice(0, 10); // Return up to 10 case IDs
  } catch (error) {
    console.error("Error generating case links:", error);
    throw new Error("Failed to generate relevant case links");
  }
}

// Scrape and summarize a specific case
export async function scrapeAndSummarizeCase(
  tid: string, 
  geminiKey: string
): Promise<{
  tid: string;
  title: string;
  link: string;
  aiSummary: string;
  aiDetailedExplainer: string;
  ratioDecidendi: string;
  citation: string;
  court: string;
  date: string;
}> {
  try {
    // First scrape the case text
    const caseData = await scrapeCaseText(tid);
    
    // Generate AI summary
    const summaryPrompt = `Analyze this Indian case law judgment and provide:

1. A comprehensive summary (500-800 words)
2. The ratio decidendi (legal principle established)
3. Key citations and references
4. Court and date information

Case Text:
${caseData.text.substring(0, 8000)}${caseData.text.length > 8000 ? '...' : ''}

Please format your response as:
SUMMARY: [comprehensive summary]
RATIO DECIDENDI: [legal principle]
CITATION: [case citation]
COURT: [court name]
DATE: [date]`;

    const summaryResponse = await callGeminiAPI(summaryPrompt, geminiKey);

    // Generate detailed explainer
    const explainerPrompt = `Provide a detailed legal analysis of this Indian case law judgment (1000+ words):

Case Text:
${caseData.text.substring(0, 8000)}${caseData.text.length > 8000 ? '...' : ''}

Please include:
1. Background and facts of the case
2. Legal issues involved
3. Arguments presented by both parties
4. Court's reasoning and analysis
5. Legal principles established
6. Impact and significance of the judgment
7. Relevant precedents and citations

Format as a comprehensive legal analysis.`;

    const explainerResponse = await callGeminiAPI(explainerPrompt, geminiKey);

    // Parse the summary response
    const summaryMatch = summaryResponse.match(/SUMMARY:\s*([\s\S]*?)(?=RATIO DECIDENDI:|$)/i);
    const ratioMatch = summaryResponse.match(/RATIO DECIDENDI:\s*([\s\S]*?)(?=CITATION:|$)/i);
    const citationMatch = summaryResponse.match(/CITATION:\s*([\s\S]*?)(?=COURT:|$)/i);
    const courtMatch = summaryResponse.match(/COURT:\s*([\s\S]*?)(?=DATE:|$)/i);
    const dateMatch = summaryResponse.match(/DATE:\s*([\s\S]*?)$/i);

    return {
      tid,
      title: caseData.text.substring(0, 100).replace(/\s+/g, ' ').trim() + '...',
      link: `https://indiankanoon.org/doc/${tid}/`,
      aiSummary: summaryMatch ? summaryMatch[1].trim() : summaryResponse,
      aiDetailedExplainer: explainerResponse,
      ratioDecidendi: ratioMatch ? ratioMatch[1].trim() : 'Not specified',
      citation: citationMatch ? citationMatch[1].trim() : caseData.citation,
      court: courtMatch ? courtMatch[1].trim() : caseData.court,
      date: dateMatch ? dateMatch[1].trim() : caseData.date
    };
  } catch (error) {
    console.error("Error scraping and summarizing case:", error);
    throw new Error("Failed to process case");
  }
}

// Main function to get AI-generated case links and summarize them
export async function getAIRecommendedCases(
  searchFilters: SearchFilters,
  geminiKey: string
): Promise<{
  query: string;
  results: Array<{
    tid: string;
    title: string;
    link: string;
    aiSummary: string;
    aiDetailedExplainer: string;
    ratioDecidendi: string;
    citation: string;
    court: string;
    date: string;
  }>;
  totalFound: number;
  authenticated: boolean;
  fallback: boolean;
}> {
  try {
    // Generate relevant case links using AI
    const caseIds = await generateRelevantCaseLinks(searchFilters, geminiKey);
    
    if (caseIds.length === 0) {
      throw new Error("No relevant cases found");
    }

    // Scrape and summarize each case
    const results = await Promise.all(
      caseIds.map(tid => scrapeAndSummarizeCase(tid, geminiKey))
    );

    return {
      query: `AI Recommended Cases for: ${searchFilters.keyword || 'General Search'}`,
      results,
      totalFound: results.length,
      authenticated: false,
      fallback: false
    };
  } catch (error) {
    console.error("Error getting AI recommended cases:", error);
    throw error;
  }
}