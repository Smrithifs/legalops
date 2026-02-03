import { useEffect, useState } from 'react';

interface GrokKeyState {
  data: string | null;
  isLoading: boolean;
  error: string | null;
}

export function useGrokKey() {
  const [state, setState] = useState<GrokKeyState>({
    data: null,
    isLoading: true,
    error: null
  });

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GROK_API_KEY;
    
    if (!apiKey) {
      setState({
        data: null,
        isLoading: false,
        error: 'GROK_API_KEY not found in environment variables.'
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
