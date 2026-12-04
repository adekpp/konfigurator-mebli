import { useState } from 'react';
import type { StepKey, ViewModeKey } from '@/i18n/pl';
import { InspectorPanel } from '@/ui/shell/InspectorPanel';
import { StatusBar } from '@/ui/shell/StatusBar';
import { StepNav } from '@/ui/shell/StepNav';
import { TopBar } from '@/ui/shell/TopBar';
import { Viewport } from '@/ui/shell/Viewport';

/**
 * Powłoka aplikacji (plan, „Układ ekranu”): górny pasek, kroki, obszar roboczy, inspektor, pasek stanu.
 * Stan projektu i silnik dochodzą w M1 — na razie tylko nawigacja.
 */
export function App() {
  const [step, setStep] = useState<StepKey>('dimensions');
  const [viewMode, setViewMode] = useState<ViewModeKey>('view3d');

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto]">
      <TopBar />
      <div className="grid min-h-0 grid-cols-[15rem_minmax(0,1fr)_18rem]">
        <StepNav current={step} onSelect={setStep} />
        <Viewport mode={viewMode} onModeChange={setViewMode} />
        <InspectorPanel />
      </div>
      <StatusBar />
    </div>
  );
}
