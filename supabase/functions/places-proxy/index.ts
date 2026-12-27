// Supabase Edge Function: places-proxy
// Proxies Google Places API (New) autocomplete & details server-side so API keys
// never ship inside the mobile client bundle.
//
// Deploy with:
//   supabase secrets set GOOGLE_PLACES_API_KEY=<your-key>
//   supabase functions deploy places-proxy

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PlaceSuggestion {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  lat: number | null;
  lng: number | null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const apiKey = Deno.env.get('GOOGLE_PLACES_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'Google Places API key is not configured.', suggestions: [] }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = await req.json().catch(() => ({}));
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : '';

    if (query.length < 2) {
      return new Response(JSON.stringify({ suggestions: [] }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const inputText = city && !query.toLowerCase().includes(city.toLowerCase())
      ? `${query}, ${city}`
      : query;

    const googleRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents',
      },
      body: JSON.stringify({
        textQuery: inputText,
        maxResultCount: 6,
      }),
    });

    if (!googleRes.ok) {
      const errText = await googleRes.text();
      return new Response(
        JSON.stringify({ error: `Places lookup failed: ${googleRes.status}`, details: errText }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const data = await googleRes.json();
    const places = Array.isArray(data.places) ? data.places : [];

    const suggestions: PlaceSuggestion[] = places.map((place: Record<string, unknown>) => {
      const displayName = place.displayName as { text?: string } | undefined;
      const loc = place.location as { latitude?: number; longitude?: number } | undefined;
      const components = Array.isArray(place.addressComponents)
        ? (place.addressComponents as { types?: string[]; longText?: string }[])
        : [];
      const locality = components.find((c) => c.types?.includes('locality'))?.longText ?? null;

      return {
        placeId: String(place.id ?? ''),
        name: displayName?.text ?? query,
        address: String(place.formattedAddress ?? ''),
        city: locality || (city || null),
        lat: typeof loc?.latitude === 'number' ? loc.latitude : null,
        lng: typeof loc?.longitude === 'number' ? loc.longitude : null,
      };
    });

    return new Response(JSON.stringify({ suggestions }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Unexpected places proxy error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
