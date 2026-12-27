// Supabase Edge Function: admin-reset-password
// Memungkinkan Admin / Super Admin mereset password pengurus tanpa email.
// SUPABASE_SERVICE_ROLE_KEY hanya berada di server Supabase, TIDAK PERNAH di frontend.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      return new Response(
        JSON.stringify({ error: 'Konfigurasi server Supabase belum lengkap.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Tidak terautentikasi.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verifikasi caller menggunakan JWT pengguna
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await callerClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(
        JSON.stringify({ error: 'Sesi login tidak valid.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: isCallerAdmin } = await callerClient.rpc('is_admin', {
      p_user_id: userData.user.id,
    });
    if (!isCallerAdmin) {
      return new Response(
        JSON.stringify({ error: 'Hanya Admin atau Super Admin yang boleh mereset password.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { targetUserId, newPassword, reason } = await req.json();
    if (!targetUserId || !newPassword || String(newPassword).length < 8) {
      return new Response(
        JSON.stringify({ error: 'Password baru minimal 8 karakter dan target wajib dipilih.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!reason || String(reason).trim().length === 0) {
      return new Response(
        JSON.stringify({ error: 'Alasan reset password wajib diisi.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Admin biasa dilarang mereset password Super Admin
    const { data: isCallerSuper } = await adminClient.rpc('is_super_admin', {
      p_user_id: userData.user.id,
    });
    const { data: isTargetSuper } = await adminClient.rpc('is_super_admin', {
      p_user_id: targetUserId,
    });
    if (isTargetSuper && !isCallerSuper) {
      return new Response(
        JSON.stringify({ error: 'Hanya Super Admin yang dapat mereset password Super Admin.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { error: updateErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
      password: String(newPassword),
    });
    if (updateErr) {
      return new Response(
        JSON.stringify({ error: updateErr.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: roleSnapshot } = await adminClient.rpc('get_role_snapshot', {
      p_user_id: userData.user.id,
    });

    await adminClient.from('audit_logs').insert({
      actor_id: userData.user.id,
      actor_role_snapshot: roleSnapshot ?? 'admin',
      action_type: 'RESET_PASSWORD',
      module_name: 'profiles',
      record_id: String(targetUserId),
      reason: String(reason).trim(),
      after_data: { password_reset: true },
    });

    return new Response(
      JSON.stringify({ ok: true, message: 'Password berhasil direset.' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Terjadi kesalahan server.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
