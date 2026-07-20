// Edge Function: analyze-food
// Recebe uma imagem em base64 e retorna estimativa nutricional via Claude.
// A chave Anthropic fica armazenada como secret no Supabase (ANTHROPIC_API_KEY).
// Para configurar: supabase secrets set ANTHROPIC_API_KEY=sk-ant-...

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { image, mimeType } = await req.json()

    if (!image || !mimeType) {
      return new Response(
        JSON.stringify({ error: 'Parâmetros image e mimeType são obrigatórios.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'ANTHROPIC_API_KEY não configurada. Execute: supabase secrets set ANTHROPIC_API_KEY=...' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mimeType, data: image },
            },
            {
              type: 'text',
              text: `Você é um assistente de nutrição. Analise a foto do prato.
Identifique cada alimento visível e estime: porção em gramas, proteína em gramas e calorias.
Responda APENAS JSON válido sem markdown no formato:
{"items":[{"food":"nome em português","grams":0,"protein":0,"kcal":0}],"note":"observação curta se necessário"}
São estimativas visuais — seja realista com as porções.`,
            },
          ],
        }],
      }),
    })

    const anthropicData = await resp.json()

    if (!resp.ok) {
      throw new Error(anthropicData.error?.message || 'Erro na API Anthropic')
    }

    const text = (anthropicData.content || [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('')

    const result = JSON.parse(text.replace(/```json|```/g, '').trim())

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('analyze-food error:', err)
    return new Response(
      JSON.stringify({ error: 'Erro ao analisar imagem. Tente novamente.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
