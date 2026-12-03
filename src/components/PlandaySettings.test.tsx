import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PlandaySettings from '@/components/PlandaySettings';

const invoke = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => invoke(...args),
    },
  },
}));

function renderSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlandaySettings fieldStyle={{}} primaryStyle={{ backgroundColor: '#111' }} rule="#ddd" />
    </QueryClientProvider>,
  );
}

describe('PlandaySettings', () => {
  beforeEach(() => {
    invoke.mockReset();
    localStorage.setItem('pastelly_app_locale', 'nb');
    let connected = false;
    invoke.mockImplementation(async (_name: string, options: { body?: { op?: string } }) => {
      if (options.body?.op === 'save') connected = true;
      if (options.body?.op === 'remove') connected = false;
      return { data: { connected }, error: null };
    });
  });

  it('keeps the feed link out of the screen and rejects other hosts', async () => {
    renderSettings();
    expect(await screen.findByText('Planday')).toBeInTheDocument();
    expect(screen.getByText('Lim inn lenken til vaktene dine. De vises i kalenderen, og endres i Planday.')).toBeInTheDocument();

    const input = screen.getByPlaceholderText('https://ical….planday.cloud/…');
    fireEvent.change(input, { target: { value: 'https://example.com/not-planday' } });
    fireEvent.click(screen.getByRole('button', { name: 'Koble til' }));
    expect(await screen.findByText('Lenken må være en Planday-kalender.')).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalledWith('planday-shifts', expect.objectContaining({ body: expect.objectContaining({ op: 'save' }) }));
  });

  it('shows that Planday is connected without the link', async () => {
    const feed = 'https://ical.prod-westeurope.planday.cloud/Abcdefghij1234567890_token';
    renderSettings();
    const input = await screen.findByPlaceholderText('https://ical….planday.cloud/…');
    fireEvent.change(input, { target: { value: feed } });
    fireEvent.click(screen.getByRole('button', { name: 'Koble til' }));

    expect(await screen.findByText('Planday er koblet til')).toBeInTheDocument();
    expect(screen.queryByDisplayValue(feed)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Koble fra' })).toBeInTheDocument();
    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith('planday-shifts', { body: { op: 'save', feed_url: feed } });
    });
  });
});
