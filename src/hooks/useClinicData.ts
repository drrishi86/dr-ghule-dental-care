import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getLocalPatients, syncPatientsFromCloud, Patient } from "@/lib/clinicStore";

// १. सर्व पेशंट्स विनामूल्य ऑटो-कॅश करण्यासाठी हुक
export function usePatients() {
  return useQuery<Patient[]>({
    queryKey: ["patients"],
    queryFn: async () => {
      try {
        const cloudData = await syncPatientsFromCloud();
        if (Array.isArray(cloudData) && cloudData.length > 0) {
          return cloudData;
        }
      } catch (e) {
        console.error("Cloud fetch failed, using local fallback", e);
      }
      return getLocalPatients();
    },
    initialData: () => getLocalPatients(), // आधी क्षणात लोकल डेटा दिसेल
  });
}