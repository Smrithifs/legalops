
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useGeminiKey } from "@/hooks/useGeminiKey";
import { Loader2, ExternalLink, Building, Calendar, FileText, Brain, Search } from "lucide-react";
import { searchIndianKanoonCases, fetchIndianKanoonCaseText, summarizeCase } from "@/utils/indianKanoonApi";

interface SearchCaseProps {
  searchFilters: {
    keyword: string;
    citation: string;
    act?: string;
    section?: string;
    jurisdiction: string;
    yearFrom: string;
    yearTo: string;
    judge: string;
    provision: string;
    caseType: string;
    documentType?: string;
  };
}

interface CaseResult {
  tid: string;
  title: string;
  link: string;
  aiSummary?: string;
  aiDetailedExplainer?: string;
  ratioDecidendi?: string;
  citation?: string;
  court?: string;
  date?: string;
}

const SearchCase: React.FC<SearchCaseProps> = ({ searchFilters }) => {
  const { toast } = useToast();
  const { data: geminiKey } = useGeminiKey();
  
  const [searchResults, setSearchResults] = useState<CaseResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [totalFound, setTotalFound] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [lastQuery, setLastQuery] = useState("");
  const [inlineTextByTid, setInlineTextByTid] = useState<Record<string, string>>({});
  const [summaryByTid, setSummaryByTid] = useState<Record<string, { summary: string; ratioDecidendi: string; keywords: string[] }>>({});
  const [summaryLoadingTid, setSummaryLoadingTid] = useState<string | null>(null);

  // Remove markdown heading hashes and emphasis markers for clean display
  const cleanMarkdown = (text: string) => {
    if (!text) return text;
    return text
      .replace(/^#{1,6}\s*/gm, "") // remove leading # hashes
      .replace(/\*\*([^*]+)\*\*/g, "$1") // remove bold markers
      .replace(/\*([^*]+)\*/g, "$1") // remove italic markers
      .trim();
  };

  const handleDirectSearch = async () => {
    setIsLoading(true);
    try {
      const response = await searchIndianKanoonCases({
        keyword: searchFilters.keyword,
        citation: searchFilters.citation,
        act: searchFilters.act,
        section: searchFilters.section,
        jurisdiction: searchFilters.jurisdiction,
        judge: searchFilters.judge,
        provision: searchFilters.provision,
        yearFrom: searchFilters.yearFrom,
        yearTo: searchFilters.yearTo,
        caseType: searchFilters.caseType,
        documentType: searchFilters.documentType,
        maxResults: 10,
      });

      const mapped: CaseResult[] = response.results.map((r) => ({
        tid: r.tid,
        title: r.title,
        link: r.link,
        court: r.court,
        date: r.date,
        citation: r.citation,
      }));

      setSearchResults(mapped);
      setTotalFound(response.totalFound);
      setLastQuery(response.query || "");

      // Improve titles that show as "Full Document" by fetching real page titles
      const needsTitle = mapped.filter(r => !r.title || r.title.toLowerCase().includes("full document"));
      if (needsTitle.length > 0) {
        const updates = await Promise.all(needsTitle.map(async (r) => {
          try {
            const res = await fetchIndianKanoonCaseText(r.tid);
            const t = (res.title || "").trim();
            return t && t.length > 5 ? { tid: r.tid, title: t } : null;
          } catch {
            return null;
          }
        }));
        const titleMap: Record<string, string> = {};
        updates.forEach(u => { if (u) titleMap[u.tid] = u.title; });
        if (Object.keys(titleMap).length > 0) {
          setSearchResults(prev => prev.map(p => titleMap[p.tid] ? { ...p, title: titleMap[p.tid] } : p));
        }
      }

      toast({
        title: "Search Complete",
        description: `Showing ${response.totalFound} genuine cases from Indian Kanoon.`,
      });
    } catch (error) {
      console.error('Direct search error:', error);
      let errorMessage = "Failed to fetch cases directly. Indian Kanoon may block cross-origin requests.";
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      toast({
        title: "Search Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const openIndianKanoonSearch = () => {
    // Build a query client-side if we don't have one yet
    const q = lastQuery || [
      searchFilters.keyword,
      searchFilters.citation,
      searchFilters.act,
      searchFilters.section
        ? (searchFilters.documentType === 'law' ? `section:${searchFilters.section}` : `"${searchFilters.section}"`)
        : "",
      searchFilters.provision,
      searchFilters.judge,
      searchFilters.jurisdiction,
      searchFilters.yearFrom ? `fromdate:${searchFilters.yearFrom}-01-01` : "",
      searchFilters.yearTo ? `todate:${searchFilters.yearTo}-12-31` : "",
      searchFilters.caseType,
    ].filter(Boolean).join(" ");
    const typeParam = searchFilters.documentType || 'judgment';
    const url = `https://indiankanoon.org/search/?formInput=${encodeURIComponent(q)}&type=${encodeURIComponent(typeParam)}&pagenum=0&num=10`;
    window.open(url, '_blank');
  };

  const openCase = (tid: string) => {
    const url = `https://indiankanoon.org/doc/${tid}/`;
    window.open(url, '_blank');
  };

  const summarizeDirectCase = async (result: CaseResult) => {
    if (!geminiKey) {
      toast({
        title: "API Key Required",
        description: "Please set your Gemini API key to summarize cases.",
        variant: "destructive",
      });
      return;
    }
    try {
      setSummaryLoadingTid(result.tid);
      // Ensure we have the case text
      let text = inlineTextByTid[result.tid];
      if (!text) {
        const res = await fetchIndianKanoonCaseText(result.tid);
        text = res.text;
        setInlineTextByTid((prev) => ({ ...prev, [result.tid]: text }));
      }
      const summary = await summarizeCase(text, geminiKey, result.title, result.citation);
      setSummaryByTid((prev) => ({ ...prev, [result.tid]: summary }));
      toast({
        title: "Summary Ready",
        description: "AI summary and key points have been generated.",
      });
    } catch (error) {
      console.error('Summarize error:', error);
      toast({
        title: "Summarization Error",
        description: error instanceof Error ? error.message : 'Failed to summarize case.',
        variant: "destructive",
      });
    } finally {
      setSummaryLoadingTid(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Button 
            onClick={handleDirectSearch} 
            disabled={isLoading}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Finding Genuine Cases...
              </>
            ) : (
              <>
                <Search className="w-4 h-4 mr-2" />
                Find Genuine Cases (Direct)
              </>
            )}
          </Button>

          <Button
            onClick={openIndianKanoonSearch}
            variant="outline"
            disabled={isLoading}
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Open Indian Kanoon Results
          </Button>
        </div>
        
        {totalFound > 0 && (
          <div className="text-sm text-gray-600">
            <>Found {totalFound} genuine cases from Indian Kanoon</>
          </div>
        )}
      </div>

      {searchResults.length > 0 && (
        <div className="space-y-4">
          <div className="grid gap-4">
            {searchResults.map((result) => (
              <Card key={result.tid} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-semibold text-blue-900 text-lg leading-tight">
                      {result.title}
                    </h3>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openCase(result.tid)}
                        className="ml-4 flex-shrink-0"
                      >
                        <ExternalLink className="w-4 h-4 mr-1" />
                        View Full Case
                      </Button>
                      {
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => summarizeDirectCase(result)}
                          className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          {summaryLoadingTid === result.tid ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                              Summarizing...
                            </>
                          ) : (
                            <>
                              <Brain className="w-4 h-4 mr-1" />
                              Summarize
                            </>
                          )}
                        </Button>
                      }
                    </div>
                  </div>
                  
                  {result.court && (
                    <div className="text-sm text-gray-600 mb-2">
                      <Building className="w-3 h-3 inline mr-1" />
                      {result.court}
                    </div>
                  )}
                  
                  {result.date && (
                    <div className="text-sm text-gray-600 mb-2">
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {result.date}
                    </div>
                  )}
                  
                  {result.citation && (
                    <div className="text-sm text-gray-600 mb-3">
                      <FileText className="w-3 h-3 inline mr-1" />
                      {result.citation}
                    </div>
                  )}
                      {summaryByTid[result.tid] && (
                        <div className="prose max-w-none text-sm mt-3 p-3 bg-blue-50 rounded">
                          <h4 className="font-semibold mb-2 flex items-center"><Brain className="w-4 h-4 mr-1" /> AI Summary</h4>
                      <p className="whitespace-pre-wrap mb-3">{cleanMarkdown(summaryByTid[result.tid].summary)}</p>
                          {summaryByTid[result.tid].ratioDecidendi && (
                            <>
                              <h5 className="font-semibold mb-1">Ratio Decidendi</h5>
                          <p className="whitespace-pre-wrap mb-3">{cleanMarkdown(summaryByTid[result.tid].ratioDecidendi)}</p>
                            </>
                          )}
                      {summaryByTid[result.tid].keywords?.length > 0 && (
                        <>
                          <h5 className="font-semibold mb-1">Important Points</h5>
                          <ul className="list-disc pl-5">
                            {summaryByTid[result.tid].keywords.slice(0, 15).map((kw, i) => (
                              <li key={i} className="mb-1">{kw}</li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchCase;
