"use client";
import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export default function LenisProvider({ children }) {
  useEffect(() => {
    // Register GSAP ScrollTrigger for ultra-fast, native hardware-accelerated animations
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.refresh();
  }, []);

  return <>{children}</>;
}
