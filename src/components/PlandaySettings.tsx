import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useLocale } from '@/hooks/useLocale';
import { isPlandayFeedUrl } from '../../supabase/functions/planday-shifts/parseIcal';

async function callPlanday(body: Record<string, string>): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.functions.invoke('planday-shifts', { body });
  if (!error) return (data ?? {}) as Record<string, unknown>;
  let code = 'failed';
  try {
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === 'function') {
      const payload = await response.json();
      if (typeof payload?.error === 'string') code = payload.error;
    }
  } catch {
    code = 'failed';
  }
  throw new Error(code);
}

export default function PlandaySettings({
  fieldStyle,
  primaryStyle,
  rule,
}: {
  fieldStyle: CSSProperties;
  primaryStyle: CSSProperties;
  rule: string;
}) {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const status = useQuery({
    queryKey: ['planday-status'],
    queryFn: async () => {
      const data = await callPlanday({ op: 'status' });
      return data.connected === true;
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['planday-status'] });
    queryClient.invalidateQueries({ queryKey: ['planday-shifts'] });
  };

  const save = useMutation({
    mutationFn: (feedUrl: string) => callPlanday({ op: 'save', feed_url: feedUrl }),
    onSuccess: () => {
      setUrl('');
      setError('');
      refresh();
    },
    onError: (err: Error) => {
      setError(err.message === 'invalid_url' ? t('planday.invalid') : t('planday.failed'));
    },
  });

  const remove = useMutation({
    mutationFn: () => callPlanday({ op: 'remove' }),
    onSuccess: () => {
      setError('');
      refresh();
    },
    onError: () => setError(t('planday.failed')),
  });

  const message = error === 'invalid_url' ? t('planday.invalid') : error;

  return (
    <section className="space-y-3 border-t pt-4" style={{ borderColor: rule }}>
      <p
        className="m-0 font-calendar text-[0.68rem] font-bold uppercase leading-none tracking-[0.2em]"
        style={{ color: primaryStyle.backgroundColor }}
      >
        {t('planday.title')}
      </p>
      <p className="text-sm text-muted-foreground">{t('planday.hint')}</p>
      {status.data && (
        <p className="text-base font-medium text-foreground">{t('planday.connected')}</p>
      )}
      <input
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          setError('');
        }}
        placeholder={t('planday.placeholder')}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        inputMode="url"
        className="w-full rounded-lg border bg-transparent px-4 py-3 text-base focus:outline-none"
        style={fieldStyle}
      />
      <button
        type="button"
        onClick={() => {
          const feedUrl = url.trim();
          if (!isPlandayFeedUrl(feedUrl)) {
            setError('invalid_url');
            return;
          }
          save.mutate(feedUrl);
        }}
        disabled={save.isPending || url.trim().length === 0}
        className="w-full rounded-lg py-3 text-base font-semibold disabled:opacity-50"
        style={primaryStyle}
      >
        {save.isPending ? t('planday.saving') : t('planday.save')}
      </button>
      {status.data && (
        <button
          type="button"
          onClick={() => remove.mutate()}
          disabled={remove.isPending}
          className="w-full text-sm font-medium text-destructive underline underline-offset-2 disabled:opacity-50"
        >
          {t('planday.remove')}
        </button>
      )}
      {message && <p className="text-center text-base text-destructive">{message}</p>}
    </section>
  );
}
