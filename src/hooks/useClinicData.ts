import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getLocalPatients, syncPatientsFromCloud, Patient } from "@/lib/clinicStore";

// १. सर्व पेशंट्स विनामूल्य ऑटो-कॅश आणि बॅकग्राउंड सिंक करणारा हुक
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
        console.error("Cloud fetch failed, using local cache fallback", e);
      }
      return getLocalPatients();
    },
    initialData: () => getLocalPatients(), // शून्य लोडर: स्थानिक डेटा क्षणात स्क्रीनवर दिसेल
    staleTime: 1000 * 60 * 5, // ५ मिनिटे वारंवार नेटवर्क कॉल जाणार नाही
  });
}

// २. पेशंट अपडेट / ॲड केल्यावर लगेच सर्व स्क्रीनवर डेटा रिफ्रेश करणारा हुक
export function useInvalidatePatients() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["patients"] });
  };
}