import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCcw, X } from 'lucide-react';
import { Button } from '@/components/ui';

/** Live camera capture via getUserMedia (needs HTTPS or localhost). */
export function CameraModal({ onCapture, onClose }: { onCapture: (dataUrl: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setError('');
      } catch (e) {
        setError(e instanceof Error && e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings, or upload a photo instead.' : 'No camera available. Upload a photo instead.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [facing]);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    onCapture(c.toDataURL('image/jpeg', 0.9));
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Camera">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-forest-950">
        <div className="flex items-center justify-between px-4 py-3 text-white">
          <span className="font-semibold">Capture crop photo</span>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Close camera">
            <X size={17} />
          </button>
        </div>
        <div className="relative aspect-[4/3] bg-black">
          {error ? (
            <p className="grid h-full place-items-center p-6 text-center text-sm text-white/80">{error}</p>
          ) : (
            <>
              <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-[15%] rounded-2xl border-2 border-dashed border-white/60" />
              <p className="absolute inset-x-0 bottom-3 text-center text-xs text-white/80">Fill the frame with one leaf, stem or fruit</p>
            </>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 p-4">
          <Button variant="outline" onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}>
            <RefreshCcw size={15} /> Flip
          </Button>
          <Button onClick={capture} disabled={!!error} className="flex-1">
            <Camera size={15} /> Capture
          </Button>
        </div>
      </div>
    </div>
  );
}
