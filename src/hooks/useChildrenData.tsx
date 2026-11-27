import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listChildren } from '@/services/familyData';

export function useChildrenData(user: { id?: string } | null, initialId = '') {
  const [id, setSelectedChildId] = useState(initialId);
  const query = useQuery({
    queryKey: ['children', user?.id], enabled: !!user?.id, queryFn: () => listChildren(user.id),
  });
  const children = query.data ?? [];
  const selectedChild = children.find(child => child.id === id) ?? children[0];
  return { children, selectedChild, selectedChildId: selectedChild?.id ?? '', setSelectedChildId,
    loading: query.isLoading, error: query.error?.message, refetch: query.refetch };
}
