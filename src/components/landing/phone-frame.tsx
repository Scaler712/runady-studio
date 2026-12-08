"use client";

import { useRef, useEffect, useState } from "react";

interface PhoneFrameProps {
  videoSrc: string;
  className?: string;
  style?: React.CSSProperties;
}

export function PhoneFrame({ videoSrc, className = "", style }: PhoneFrameProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasBeenVisible, setHasBeenVisible] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Mark as visible so we mount the video element
          setHasBeenVisible(true);
        }
        // Play/pause based on visibility
        const video = videoRef.current;
        if (!video) return;
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.1, rootMargin: "200px 400px 200px 400px" }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [hasBeenVisible]);

  return (
    <div ref={containerRef} className={`relative ${className}`} style={style}>
      {/* Phone shell */}
      <div className="relative rounded-[2.5rem] border-[6px] border-[#1a1a1a] bg-[#1a1a1a] shadow-[0_8px_40px_rgba(0,0,0,0.12)] overflow-hidden">
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[120px] h-[28px] bg-[#1a1a1a] rounded-b-2xl z-10" />
        {/* Screen */}
        <div className="relative overflow-hidden rounded-[2rem] bg-black">
          {hasBeenVisible ? (
            <video
              ref={videoRef}
              loop
              muted
              playsInline
              preload="metadata"
              className="w-full aspect-[9/16] object-cover"
            >
              <source src={videoSrc} type="video/mp4" />
            </video>
          ) : (
            <div className="w-full aspect-[9/16]" />
          )}
        </div>
        {/* Home indicator */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[100px] h-[4px] bg-white/30 rounded-full" />
      </div>
    </div>
  );
}
