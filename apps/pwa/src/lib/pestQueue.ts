import { useEffect } from 'react';
import { create } from 'zustand';
import { aiDetectPests, assessPests, isUsablePestResult, pestRecord } from '@/lib/aiPests';
import { ScanError } from '@/lib/aiScan';
import { aiStatus } from '@/features/assistant/brain';
import { useAppStore } from '@/store/useAppStore';
import { useToast } from '@/components/Toast';
import type { PestResult } from '@/lib/analysis';

/** The latest saved photo that was checked, so the Pest screen can show it if it's open. */
export const usePestQueueEvents = create<{ last: { id: string; image: string; result: PestResult } | null }>(() => ({ last: null }));

const RETRY_MS = 30_000;

/**
 * Checks pest photos that were saved while the AI couldn't be reached.
 * Runs on every screen (mounted in AppShell): when the AI server is back, each saved photo is checked,
 * the result is added to the pest history, and the farmer gets a short message.
 */
export function usePestQueueRunner() {
  const pendingCount = useAppStore((s) => s.pendingPests.length);

  useEffect(() => {
    if (!pendingCount) return;
    let stopped = false;
    let running = false;

    const run = async () => {
      if (running || stopped) return;
      running = true;
      try {
        if ((await aiStatus()) !== 'online') return;
        const toast = useToast.getState().show;
        for (const p of useAppStore.getState().pendingPests) {
          if (stopped) return;
          try {
            const r = await aiDetectPests(p.image, p.crop, useAppStore.getState().lang);
            useAppStore.getState().removePendingPest(p.id);
            if (isUsablePestResult(r)) useAppStore.getState().addPestScan(pestRecord(r, p.id, p.date, p.crop));
            usePestQueueEvents.setState({ last: { id: p.id, image: p.image, result: r } });
            const { top, level } = assessPests(r);
            toast(
              !r.ai?.isPlant
                ? 'A saved pest photo was not a crop photo – please take a new one.'
                : top
                  ? `Saved photo checked: ${top.c.estimate ? '~' : ''}${top.c.count} ${top.c.label.toLowerCase()} (${level} level).`
                  : 'Saved photo checked: no pests found.',
            );
          } catch (e) {
            if (e instanceof ScanError && e.retake) {
              useAppStore.getState().removePendingPest(p.id);
              toast('A saved pest photo was too unclear to check – please take a new one.');
            } else return; // server or network problem: try again later
          }
        }
      } finally {
        running = false;
      }
    };

    run();
    const timer = window.setInterval(run, RETRY_MS);
    window.addEventListener('online', run);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('online', run);
    };
  }, [pendingCount]);
}
