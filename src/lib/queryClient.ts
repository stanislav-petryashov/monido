import { QueryClient } from '@tanstack/react-query'

/** The app's query cache (App.tsx). */
export const queryClient = new QueryClient({
  // networkMode: offline a request fails and says so; by default it would wait without a word, and a server at home answers without the internet
  defaultOptions: { queries: { staleTime: 5 * 60 * 1000, retry: 1, networkMode: 'always', refetchOnReconnect: true }, mutations: { networkMode: 'always' } },
})
