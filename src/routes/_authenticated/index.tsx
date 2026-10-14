import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/")({
  beforeLoad: () => {
    // मुख्य पोर्टल उघडल्यावर किंवा रिफ्रेश झाल्यावर थेट डॅशबोर्ड उघडणे
    throw redirect({
      to: "/dashboard",
    });
  },
});