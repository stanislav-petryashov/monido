import { MutationObserver, onlineManager, QueryObserver } from '@tanstack/react-query'
import { queryClient } from '../../src/lib/queryClient'

afterEach(() => { onlineManager.setOnline(true); queryClient.clear() })

it('offline a write fails at once instead of waiting for the connection without a word', async () => {
  onlineManager.setOnline(false)
  const write = new MutationObserver(queryClient, { mutationFn: () => Promise.reject(new Error('unreachable')) })
  await expect(write.mutate()).rejects.toThrow('unreachable')
})

it('what failed to load without a connection loads once it is back', async () => {
  queryClient.mount()
  let offline = true
  const read = new QueryObserver(queryClient, { queryKey: ['x'], retry: false, queryFn: () => (offline ? Promise.reject(new Error('unreachable')) : Promise.resolve('data')) })
  const stop = read.subscribe(() => {})
  onlineManager.setOnline(false)
  await vi.waitFor(() => expect(read.getCurrentResult().status).toBe('error'))
  offline = false
  onlineManager.setOnline(true)
  await vi.waitFor(() => expect(read.getCurrentResult().data).toBe('data'))
  stop()
  queryClient.unmount()
})
