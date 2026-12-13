"use client";

import { useEffect } from "react";

export default function BookingReceipt() {
  useEffect(() => {
    try { sessionStorage.removeItem("one-day-booking-request"); } catch {}
  }, []);
  return null;
}
