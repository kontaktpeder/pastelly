import { supabase } from '@/lib/supabase';

export async function handleAuthCallbackUrl(url: string): Promise<'recovery' | 'session' | 'none'> {
  const parsed = new URL(url);
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const code = parsed.searchParams.get('code');
  const tokenHash = parsed.searchParams.get('token_hash') ?? hash.get('token_hash');
  const type = parsed.searchParams.get('type') ?? hash.get('type');
  const intent = parsed.searchParams.get('intent');
  const accessToken = hash.get('access_token');
  const refreshToken = hash.get('refresh_token');

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as 'signup' | 'recovery' | 'email' | 'invite' | 'magiclink' | 'email_change',
    });
    if (error) throw error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  } else if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
  } else {
    return 'none';
  }

  if (intent === 'recovery' || type === 'recovery') return 'recovery';
  return 'session';
}
