"use client";

import { useEffect, useState } from "react";
import { requestJson } from "@/lib/client-api";

export function useApi<T>(url: string | null, revision = 0, keepPreviousData = false) {
  const [state, setState] = useState<{ url: string; key: string; data?: T; error?: string }>();
  const key = url + "@" + revision;
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    requestJson<T>(url, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState({ url, key, data }); })
      .catch((error: Error) => { if (!controller.signal.aborted) setState({ url, key, error: error.message }); });
    return () => controller.abort();
  }, [url, key]);
  const matching = state && (state.key === key || (keepPreviousData && state.url === url));
  return { data: matching ? state.data : undefined, error: state?.key === key ? state.error : undefined,
    loading: Boolean(url && state?.key !== key) };
}
