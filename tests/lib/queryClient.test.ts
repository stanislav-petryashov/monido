import { MutationObserver, onlineManager } from '@tanstack/react-query'
import { queryClient } from '../../src/lib/queryClient'

afterEach(() => { onlineManager.setOnline(true); queryClient.clear() })

it('offline a write fails at once instead of waiting for the connection without a word', async () => {
  onlineManager.setOnline(false)
  const write = new MutationObserver(queryClient, { mutationFn: () => Promise.reject(new Error('unreachable')) })
  await expect(write.mutate()).rejects.toThrow('unreachable')
})
