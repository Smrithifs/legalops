
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useGeminiKey } from "@/hooks/useGeminiKey";
import { Loader2, ExternalLink, Building, Calendar, FileText, Brain } from "lucide-react";
import { getAIRecommendedCases } from "@/utils/indianKanoonApi";

interface SearchCaseProps {
  searchFilters: {
    keyword: string;
    citation: string;
    jurisdiction: string;
    yearFrom: string;
    yearTo: string;
    judge: string;
    provision: string;
    caseType: string;
  };
}

interface CaseResult {
  tid: string;
  title: string;
  link: string;
  aiSummary: string;
  aiDetailedExplainer: string;
  ratioDecidendi: string;
  citation: string;
  court: string;
  date: string;
}

const SearchCase: React.FC<SearchCaseProps> = ({ searchFilters }) => {
  const { toast } = useToast();
  const { data: geminiKey } = useGeminiKey();
  
  const [searchResults, setSearchResults] = useState<CaseResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [totalFound, setTotalFound] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);

  const handleSearch = async (pageNum = 0) => {
    if (!geminiKey) {
      toast({
        title: "API Key Required",
        description: "Please set your Gemini API key to use this feature.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      console.log('Starting AI-recommended case search...');
      
      const response = await getAIRecommendedCases(searchFilters, geminiKey);
      
      setSearchResults(response.results);
      setTotalFound(response.totalFound);
      setCurrentPage(pageNum);
      
      toast({
        title: "Search Complete",
        description: `Found ${response.totalFound} AI-recommended cases with detailed analysis.`,
      });
      
    } catch (error) {
      console.error('Search error:', error);
      
      let errorMessage = "An error occurred while searching. Please try again.";
      if (error instanceof Error) {
        if (error.message.includes('backend server')) {
          errorMessage = "Backend server is not available. Please ensure the backend is running.";
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({
        title: "Search Error",
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const openCase = (tid: string) => {
    const url = `https://indiankanoon.org/doc/${tid}/`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <Button 
          onClick={() => handleSearch(0)} 
          disabled={isLoading}
          className="bg-blue-600 hover:bg-blue-700 text-white"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating AI Recommendations...
            </>
          ) : (
            <>
              <Brain className="w-4 h-4 mr-2" />
              Get AI-Recommended Cases
            </>
          )}
        </Button>
        
        {totalFound > 0 && (
          <div className="text-sm text-gray-600">
            Found {totalFound} AI-recommended cases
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openCase(result.tid)}
                      className="ml-4 flex-shrink-0"
                    >
                      <ExternalLink className="w-4 h-4 mr-1" />
                      View Full Case
                    </Button>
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
                  
                  {result.aiSummary && (
                    <div className="prose max-w-none text-sm mb-3">
                      <h4 className="font-semibold mb-1 flex items-center">
                        <Brain className="w-4 h-4 mr-1" />
                        AI Summary
                      </h4>
                      <p className="whitespace-pre-wrap">{result.aiSummary}</p>
                    </div>
                  )}
                  
                  {result.ratioDecidendi && (
                    <div className="prose max-w-none text-sm mb-3">
                      <h4 className="font-semibold mb-1">Ratio Decidendi</h4>
                      <p className="whitespace-pre-wrap">{result.ratioDecidendi}</p>
                    </div>
                  )}
                  
                  {result.aiDetailedExplainer && (
                    <div className="prose max-w-none text-sm">
                      <h4 className="font-semibold mb-1">Detailed Analysis</h4>
                      <p className="whitespace-pre-wrap">{result.aiDetailedExplainer}</p>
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
