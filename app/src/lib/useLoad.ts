"use client";

import { useEffect, useRef, useState } from "react";
import { errorText } from "./text";

// Loads data for a key. Data from a previous key is never shown for a new one,
// and a failed refresh keeps the last good data alongside the error.
export function useLoad<T>(key: string | null, fetcher: () => Promise<T>) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: string }>({ key: null });
  const [tick, setTick] = useState(0);
  const ref = useRef(fetcher);
  useEffect(() => {
    ref.current = fetcher;
  });
  useEffect(() => {
    if (key === null) return;
    let live = true;
    ref.current().then(
      (data) => live && setState({ key, data }),
      (e) => live && setState((s) => ({ key, data: s.key === key ? s.data : undefined, error: errorText(e) })),
    );
    return () => {
      live = false;
    };
  }, [key, tick]);
  const fresh = state.key === key;
  return {
    data: fresh ? (state.data ?? null) : null,
    error: fresh ? (state.error ?? "") : "",
    reload: () => setTick((t) => t + 1),
  };
}

// Throws the Supabase error so useLoad can show it.
type Res<T> = { data: T | null; error: { message: string } | null };
export async function must<T>(p: PromiseLike<Res<unknown>> | Res<unknown>): Promise<T> {
  const { data, error } = await p;
  if (error) throw error;
  return data as T;
}
