import { createClient } from '@supabase/supabase-js';
import { AUDIENCE_COOKIE, AUDIENCE_HOSTS } from '@/lib/audience';

export async function POST(request: Request) {
  const headers = new Headers({'Cache-Control':'private, no-store'});
  const result = (allowed: boolean) => Response.json({allowed}, {headers});
  const url = new URL(request.url);
  const token = request.headers.get('authorization')?.match(/^Bearer (\S{1,8192})$/)?.[1];
  const owner = process.env.AUDIENCE_OWNER_EMAIL?.trim().toLowerCase();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!AUDIENCE_HOSTS.has(url.hostname) || request.headers.get('origin') !== url.origin ||
      !token || !owner || !supabaseUrl || !key) return result(false);
  try {
    const supabase = createClient(supabaseUrl, key, {
      auth: {autoRefreshToken:false, persistSession:false, detectSessionInUrl:false}
    });
    const {data, error} = await supabase.auth.getUser(token);
    if (error || !data.user) return result(false);
    const user = data.user;
    const excluded = Boolean(user.email_confirmed_at && user.email?.trim().toLowerCase() === owner);
    if (excluded) {
      const domain = url.hostname.endsWith('.nimishraote.com') ? '; Domain=nimishraote.com' : '';
      headers.set('Set-Cookie', AUDIENCE_COOKIE + domain + '; Path=/; Max-Age=34560000; Secure; SameSite=Lax');
    }
    return result(!excluded);
  } catch {
    return result(false);
  }
}
