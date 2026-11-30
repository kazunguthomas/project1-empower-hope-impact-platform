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
      return new Response(JSON.stringify({ reply: 'AI assistant is configured but requires server setup. Your message has been noted.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const body = await req.json();
    const message = (body.message || '').toLowerCase();
    const action = body.action || 'chat';

    let reply = '';

    if (message.includes('schedule') || message.includes('today')) {
      const today = new Date().toISOString().split('T')[0];
      const { data: sessions } = await supabase.from('mentorship_sessions')
        .select('*, mentor:mentors(full_name), beneficiary:beneficiaries(full_name)')
        .gte('session_date', today)
        .order('session_date', { ascending: true }).limit(5);
      if (sessions && sessions.length > 0) {
        const lines = sessions.map((s: Record<string, unknown>) => {
          const mentor = (s.mentor as Record<string, unknown>)?.full_name || 'TBD';
          const beneficiary = (s.beneficiary as Record<string, unknown>)?.full_name || 'TBD';
          return `- ${mentor} with ${beneficiary} on ${s.session_date}`;
        });
        reply = "Today's schedule:\n" + lines.join("\n");
      } else {
        reply = 'No sessions scheduled for today.';
      }
    } else if (message.includes('pending') || message.includes('application')) {
      const { count } = await supabase.from('cohort_applications')
        .select('*', { count: 'exact', head: true }).eq('status', 'pending');
      reply = `There are ${count || 0} pending applications awaiting review.`;
    } else if (message.includes('donation') || message.includes('donor')) {
      const { data: donations } = await supabase.from('donations')
        .select('amount, donation_date, donor:donors(organization_name)')
        .order('donation_date', { ascending: false }).limit(5);
      const { data: allDonations } = await supabase.from('donations').select('amount');
      const total = (allDonations || []).reduce((sum: number, d: Record<string, unknown>) => sum + Number(d.amount), 0);
      if (donations && donations.length > 0) {
        const lines = donations.map((d: Record<string, unknown>) => {
          const org = (d.donor as Record<string, unknown>)?.organization_name || 'Anonymous';
          return `- KSh ${d.amount} from ${org}`;
        });
        reply = `Total donations: KSh ${total.toLocaleString()}. Recent donations:\n` + lines.join("\n");
      } else {
        reply = 'No recent donations found.';
      }
    } else if (message.includes('program') || message.includes('active')) {
      const { data: programs } = await supabase.from('programs')
        .select('name, status, program_type').eq('status', 'active').limit(10);
      if (programs && programs.length > 0) {
        const lines = programs.map((p: Record<string, unknown>) => `- ${p.name} (${p.program_type})`);
        reply = `Active programs (${programs.length}):\n` + lines.join("\n");
      } else {
        reply = 'No active programs.';
      }
    } else if (message.includes('beneficiary') || message.includes('recent')) {
      const { data: beneficiaries } = await supabase.from('beneficiaries')
        .select('full_name, status, enrollment_date')
        .order('created_at', { ascending: false }).limit(5);
      if (beneficiaries && beneficiaries.length > 0) {
        const lines = beneficiaries.map((b: Record<string, unknown>) => `- ${b.full_name} (${b.status})`);
        reply = "Recent beneficiaries:\n" + lines.join("\n");
      } else {
        reply = 'No beneficiaries found.';
      }
    } else if (message.includes('meeting') || message.includes('upcoming')) {
      const now = new Date().toISOString();
      const { data: meetings } = await supabase.from('reflection_meetings')
        .select('title, meeting_date, meeting_type')
        .gte('meeting_date', now)
        .order('meeting_date', { ascending: true }).limit(5);
      if (meetings && meetings.length > 0) {
        const lines = meetings.map((m: Record<string, unknown>) => `- ${m.title} on ${m.meeting_date}`);
        reply = "Upcoming meetings:\n" + lines.join("\n");
      } else {
        reply = 'No upcoming meetings.';
      }
    } else {
      reply = "I can help you with information about programs, beneficiaries, donations, schedules, and applications. Try asking: \"Show today's schedule\", \"List pending applications\", or \"Get donation summary\".";
    }

    return new Response(JSON.stringify({ reply, action }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Internal server error';
    return new Response(JSON.stringify({ reply: 'Sorry, I encountered an error. Please try again.', error: errorMsg }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
