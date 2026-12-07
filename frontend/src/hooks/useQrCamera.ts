import { useCallback, useEffect, useRef, useState } from "react";
import { decodeQrImageData } from "../services/qrCode";
import { getUserFacingError } from "../services/errors";

export function useQrCamera(onDecoded: (payload: string) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDecodedRef = useRef(onDecoded);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onDecodedRef.current = onDecoded;
  }, [onDecoded]);

  useEffect(() => {
    const video = videoRef.current;
    if (!stream || !video) {
      return;
    }

    let active = true;
    let animationFrame = 0;
    let lastScan = 0;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    video.srcObject = stream;
    void video.play().catch((playError: unknown) => {
      if (active) {
        setError(getUserFacingError(playError));
      }
    });

    const scanFrame = (now: number) => {
      if (!active) {
        return;
      }
      if (
        context &&
        now - lastScan >= 180 &&
        video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        lastScan = now;
        const scale = Math.min(1, 1_280 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.max(1, Math.floor(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.floor(video.videoHeight * scale));
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = decodeQrImageData(imageData);
        if (decoded) {
          onDecodedRef.current(decoded);
          setStream(null);
          return;
        }
      }
      animationFrame = requestAnimationFrame(scanFrame);
    };

    animationFrame = requestAnimationFrame(scanFrame);
    return () => {
      active = false;
      cancelAnimationFrame(animationFrame);
      video.pause();
      video.srcObject = null;
      stream.getTracks().forEach((track) => track.stop());
    };
  }, [stream]);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("La caméra n’est pas disponible dans ce navigateur ou contexte.");
      return;
    }
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      setStream(nextStream);
    } catch (cameraError) {
      setError(getUserFacingError(cameraError));
    }
  }, []);

  const stop = useCallback(() => setStream(null), []);

  return { videoRef, active: stream !== null, error, start, stop };
}
