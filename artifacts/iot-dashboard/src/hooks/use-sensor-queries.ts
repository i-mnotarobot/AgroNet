import { useQueryClient } from "@tanstack/react-query";
import { 
  useListSensors, 
  useCreateSensor, 
  useUpdateSensor, 
  useDeleteSensor,
  getListSensorsQueryKey
} from "@workspace/api-client-react";

/**
 * Wrappers around the generated API hooks to automatically handle 
 * React Query cache invalidation for the dashboard.
 */

export function useSensors() {
  return useListSensors();
}

export function useAddSensor() {
  const queryClient = useQueryClient();
  const mutation = useCreateSensor();

  return {
    ...mutation,
    mutateAsync: async (data: { name: string; displayName?: string; channel: string }) => {
      const result = await mutation.mutateAsync({ data });
      queryClient.invalidateQueries({ queryKey: getListSensorsQueryKey() });
      return result;
    }
  };
}

export function useEditSensor() {
  const queryClient = useQueryClient();
  const mutation = useUpdateSensor();

  return {
    ...mutation,
    mutateAsync: async (id: number, displayName: string) => {
      const result = await mutation.mutateAsync({ id, data: { displayName } });
      queryClient.invalidateQueries({ queryKey: getListSensorsQueryKey() });
      return result;
    }
  };
}

export function useUpdateSensorSettings() {
  const queryClient = useQueryClient();
  const mutation = useUpdateSensor();

  return {
    ...mutation,
    mutateAsync: async (id: number, data: { displayName?: string; unit?: string; divider?: number }) => {
      const result = await mutation.mutateAsync({ id, data });
      queryClient.invalidateQueries({ queryKey: getListSensorsQueryKey() });
      return result;
    }
  };
}

export function useRemoveSensor() {
  const queryClient = useQueryClient();
  const mutation = useDeleteSensor();

  return {
    ...mutation,
    mutateAsync: async (id: number) => {
      const result = await mutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListSensorsQueryKey() });
      return result;
    }
  };
}
