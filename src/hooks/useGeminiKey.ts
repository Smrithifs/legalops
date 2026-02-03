import { useEffect, useState } from 'react';

interface GeminiKeyState {
  data: string | null;
  isLoading: boolean;
  error: string | null;
}

export function useGeminiKey() {
  const [state, setState] = useState<GeminiKeyState>({
    data: null,
    isLoading: true,
    error: null
  });

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;

    if (!apiKey) {
      setState({
        data: null,
        isLoading: false,
        error: 'GEMINI_API_KEY not found in environment variables.'
      });
      return;
    }

    setState({
      data: apiKey,
      isLoading: false,
      error: null
    });
  }, []);

  return state;
}
