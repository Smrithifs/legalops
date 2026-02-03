interface GrokMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function callGrokAPI(messages: GrokMessage[], apiKey: string) {
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama3-70b-8192',
        messages,
        temperature: 0.7,
        max_tokens: 2000,
        top_p: 1,
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to get response from Grok API');
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || 'No response from Grok API';
  } catch (error) {
    console.error('Grok API error:', error);
    throw new Error(`Failed to generate response. Grok API error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function callGrokWithPrompt(prompt: string, apiKey: string, systemInstruction?: string) {
  const messages: GrokMessage[] = [];
  
  if (systemInstruction) {
    messages.push({
      role: 'system',
      content: systemInstruction
    });
  }
  
  messages.push({
    role: 'user',
    content: prompt
  });

  return callGrokAPI(messages, apiKey);
}
