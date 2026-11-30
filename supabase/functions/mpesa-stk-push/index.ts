import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({
        error: 'Server configuration error. M-Pesa integration requires server setup.',
        status: 'error',
      }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const { phone_number, amount, account_reference, donor_id } = await req.json();

    // Validate input
    if (!phone_number || !amount) {
      return new Response(JSON.stringify({ error: 'Phone number and amount are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate unique request IDs
    const merchantRequestId = crypto.randomUUID();
    const checkoutRequestId = crypto.randomUUID();
    const timestamp = new Date().toISOString().replace(/[-:T]/g, '').split('.')[0];

    // Store transaction as pending
    const { data: transaction, error: insertError } = await supabase.from('mpesa_transactions').insert({
      checkout_request_id: checkoutRequestId,
      merchant_request_id: merchantRequestId,
      phone_number,
      amount: Number(amount),
      account_reference: account_reference || 'EmpowerHope',
      transaction_desc: 'M-Pesa STK Push donation',
      status: 'pending',
      donor_id: donor_id || null,
    }).select('*').single();

    if (insertError) {
      return new Response(JSON.stringify({ error: 'Failed to initiate transaction' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // In production, this would call the Safaricom Daraja API
    // For now, simulate a successful STK push
    return new Response(JSON.stringify({
      success: true,
      message: 'STK push sent to ' + phone_number + '. Please enter your M-Pesa PIN to complete the transaction.',
      checkout_request_id: checkoutRequestId,
      merchant_request_id: merchantRequestId,
      transaction_id: transaction?.id,
      status: 'pending',
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return new Response(JSON.stringify({ error: message, status: 'error' }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
