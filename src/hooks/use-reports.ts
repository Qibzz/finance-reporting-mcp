import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { FinancialReport } from '@/types';

// ─── Reports ─────────────────────────────────────────────────────────────────

export function useReports(params?: {
  type?: string;
  status?: string;
  category?: string;
  search?: string;
}) {
  return useQuery<FinancialReport[]>({
    queryKey: ['reports', params],
    queryFn: async () => {
      const query = new URLSearchParams();
      if (params?.type) query.set('type', params.type);
      if (params?.status) query.set('status', params.status);
      if (params?.category) query.set('category', params.category);
      if (params?.search) query.set('search', params.search);
      const res = await apiClient.get(`/reports?${query.toString()}`);
      return res.data;
    },
  });
}

export function useReport(id: string) {
  return useQuery<FinancialReport>({
    queryKey: ['reports', id],
    queryFn: async () => {
      const res = await apiClient.get(`/reports/${id}`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useCreateReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<FinancialReport>) => {
      const res = await apiClient.post('/reports', data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<FinancialReport> }) => {
      const res = await apiClient.put(`/reports/${id}`, data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useDeleteReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.delete(`/reports/${id}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

// ─── Stats ────────────────────────────────────────────────────────────────────

export function useStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const res = await apiClient.get('/stats');
      return res.data;
    },
  });
}
