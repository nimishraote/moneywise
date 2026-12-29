'use client';

import { useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { audienceAllowed } from '@/lib/audience';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function AudienceAnalytics() {
  const [ready, setReady] = useState(false);
  const currentPermission = useRef(false);

  useEffect(() => {
    if (!audienceAllowed()) return;
    const supabase = getSupabaseBrowserClient();
    let request: AbortController | undefined;
    let checkedToken: string | null | undefined;
    const permit = (allowed: boolean) => {
      currentPermission.current = allowed && audienceAllowed();
      if (currentPermission.current) setReady(true);
    };
    if (!supabase) {
      permit(true);
      return;
    }

    const {data:{subscription}} = supabase.auth.onAuthStateChange((event, session) => {
      const token = session?.access_token ?? null;
      if (token === checkedToken && event !== 'USER_UPDATED') return;
      checkedToken = token;
      request?.abort();
      permit(false);
      if (!token) {
        permit(true);
        return;
      }
      const controller = new AbortController();
      request = controller;
      void fetch('/api/audience', {
        method:'POST',
        headers:{Authorization:'Bearer ' + token},
        cache:'no-store',
        signal:controller.signal,
      })
        .then(async response => response.ok && (await response.json()).allowed === true)
        .then(allowed => { if (!controller.signal.aborted) permit(allowed); })
        .catch(() => {});
    });

    return () => {
      currentPermission.current = false;
      request?.abort();
      subscription.unsubscribe();
    };
  }, []);

  return ready ? <Analytics beforeSend={event => currentPermission.current && audienceAllowed() ? event : null} /> : null;
}
