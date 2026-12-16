import { useQuery } from '@tanstack/react-query'
import { notifications } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'

/**
 * Unread notifications and conversations. The live event stream (RealtimeProvider) pushes new counts
 * as they change; this slow poll is only a safety net if the stream is down.
 */
export function useCounts() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['counts'],
    queryFn: notifications.counts,
    enabled: !!user,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  })
}
