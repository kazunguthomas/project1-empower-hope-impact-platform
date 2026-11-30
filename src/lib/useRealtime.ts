import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from './supabase';

/**
 * Subscribe to real-time changes on a Supabase table.
 * Returns the latest rows and a refresh function.
 */
export function useRealtimeTable<T extends { id: string }>(
  table: string,
  options?: {
    filter?: string;
    select?: string;
    orderBy?: string;
    ascending?: boolean;
    limit?: number;
    enabled?: boolean;
  }
): { data: T[]; loading: boolean; refresh: () => void } {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const enabled = options?.enabled ?? true;
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const load = useCallback(async () => {
    let query = supabase.from(table).select(options?.select || '*');
    if (options?.filter) {
      const [col, op, val] = options.filter.split('=').length === 1
        ? [options.filter, '', '']
        : (() => {
            const parts = options.filter.split('.');
            if (parts.length === 3) return parts;
            const eqParts = options.filter.split('=');
            return [eqParts[0], 'eq', eqParts[1]];
          })();
      if (op === 'eq') query = query.eq(col, val);
    }
    if (options?.orderBy) query = query.order(options.orderBy, { ascending: options.ascending ?? false });
    if (options?.limit) query = query.limit(options.limit);
    const { data: result } = await query;
    setData((result || []) as unknown as T[]);
    setLoading(false);
  }, [table, options?.filter, options?.select, options?.orderBy, options?.ascending, options?.limit]);

  useEffect(() => {
    if (!enabled) return;
    load();

    const channel = supabase
      .channel(`realtime-${table}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        load();
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [enabled, table, load]);

  return { data, loading, refresh: load };
}

/**
 * Subscribe to a single count that updates in real-time.
 */
export function useRealtimeCount(
  table: string,
  filterColumn?: string,
  filterValue?: string
): { count: number; loading: boolean } {
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    let query = supabase.from(table).select('*', { count: 'exact', head: true });
    if (filterColumn && filterValue) query = query.eq(filterColumn, filterValue);
    const { count: c } = await query;
    setCount(c || 0);
    setLoading(false);
  }, [table, filterColumn, filterValue]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel(`count-${table}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        load();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [load]);

  return { count, loading };
}

/**
 * Subscribe to multiple counts at once for dashboard stats.
 */
export function useRealtimeStats(queries: Array<{ table: string; key: string; filterColumn?: string; filterValue?: string }>) {
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    const results = await Promise.allSettled(
      queries.map(async (q) => {
        let query = supabase.from(q.table).select('*', { count: 'exact', head: true });
        if (q.filterColumn && q.filterValue) query = query.eq(q.filterColumn, q.filterValue);
        const { count } = await query;
        return { key: q.key, count: count || 0 };
      })
    );
    const newStats: Record<string, number> = {};
    results.forEach((r) => {
      if (r.status === 'fulfilled') newStats[r.value.key] = r.value.count;
    });
    setStats(newStats);
    setLoading(false);
  }, [queries]);

  useEffect(() => {
    loadAll();
    const tables = [...new Set(queries.map((q) => q.table))];
    const channel = supabase
      .channel(`stats-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
        if (tables.includes(payload.table)) loadAll();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [loadAll, queries]);

  return { stats, loading };
}
