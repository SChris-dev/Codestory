import { useEffect, useRef, useState } from 'react';
import { ACT_SPECS } from '../engine/narrativeData';
import {
  resetOrbitAndUniforms,
  sceneState,
  subscribeSettings,
  uiSettings,
  updateUiSettings,
} from '../engine/sceneState';
import { useMagnetic3D } from '../hooks/useMagnetic3D';
import { gsap } from '../lib/gsap';
import styles from './BottomLualine.module.css';

interface HardwareSwitchProps {
  label: string;
  active: boolean;
  cursorTag: string;
  onClick: () => void;
}

function HardwareSwitch({ label, active, cursorTag, onClick }: HardwareSwitchProps) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const { ref, magneticProps } = useMagnetic3D<HTMLButtonElement>({
    tiltDeg: 10,
    pullPx: 3,
    liftZ: 10,
    cursorTag,
    scrambleText: label,
  });

  useEffect(() => {
    const el = labelRef.current;
    if (!el) return;
    gsap.killTweensOf(el);
    el.textContent = label;
  }, [label]);

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      aria-pressed={active}
      className={`${styles.switchBtn} ${active ? styles.switchBtnOn : ''}`}
      onClick={onClick}
      {...magneticProps}
    >
      <span ref={labelRef} data-scramble aria-hidden="true" />
    </button>
  );
}

interface BottomLualineProps {
  activeAct: 0 | 1 | 2 | 3 | 4;
}

export function BottomLualine({ activeAct }: BottomLualineProps) {
  const spec = ACT_SPECS[activeAct];
  const cmdRef = useRef<HTMLSpanElement>(null);
  const budgetFillRef = useRef<HTMLDivElement>(null);
  const [tiltOn, setTiltOn] = useState(uiSettings.tiltEnabled);
  const [postFxOn, setPostFxOn] = useState(uiSettings.postFxEnabled);

  useEffect(() => {
    return subscribeSettings(() => {
      setTiltOn(uiSettings.tiltEnabled);
      setPostFxOn(uiSettings.postFxEnabled);
    });
  }, []);

  // Scramble the Neovim :command echo cleanly on every Act transition (zero React children inside cmdRef)
  useEffect(() => {
    const el = cmdRef.current;
    if (!el) return;
    gsap.killTweensOf(el);
    if (uiSettings.reducedMotion) {
      el.textContent = spec.commandPrompt;
      return;
    }
    if (!el.textContent) {
      el.textContent = spec.commandPrompt;
    }
    const tween = gsap.to(el, {
      duration: 0.42,
      scrambleText: {
        text: spec.commandPrompt,
        chars: '01x:_-/>#',
        speed: 0.7,
      },
      overwrite: true,
    });
    return () => {
      tween.kill();
    };
  }, [spec.commandPrompt]);

  // Continuous 16.67ms budget bar synced directly in ticker (zero React rerenders)
  useEffect(() => {
    const syncBar = () => {
      if (budgetFillRef.current) {
        budgetFillRef.current.style.transform = `scaleX(${sceneState.progress.toFixed(4)})`;
      }
    };
    gsap.ticker.add(syncBar);
    syncBar();
    return () => {
      gsap.ticker.remove(syncBar);
    };
  }, []);

  return (
    <footer className={styles.lualine} aria-label="Neovim Pipeline Statusline">
      <div className={styles.leftGroup}>
        <span
          className={styles.modePill}
          style={{ background: spec.accentVar }}
        >
          {spec.vimMode}
        </span>
        <span className={styles.branchBadge}>main* // GLSL_300_ES</span>
        <div className={styles.commandEcho} aria-label={spec.commandPrompt}>
          <span ref={cmdRef} className={styles.commandText} aria-hidden="true" />
          <span className="nvim-block-cursor" aria-hidden="true" />
        </div>
      </div>

      <div className={styles.rightGroup}>
        <div
          className={styles.budgetTrack}
          role="progressbar"
          aria-label="16.67ms frame budget progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(sceneState.progress * 100)}
        >
          <div ref={budgetFillRef} className={styles.budgetFill} />
        </div>

        <HardwareSwitch
          label={`TILT:${tiltOn ? 'ON' : 'OFF'}`}
          active={tiltOn}
          cursorTag="[TOGGLE_3D_TILT]"
          onClick={() => updateUiSettings({ tiltEnabled: !uiSettings.tiltEnabled })}
        />

        <HardwareSwitch
          label={`FX:${postFxOn ? 'ON' : 'OFF'}`}
          active={postFxOn}
          cursorTag="[TOGGLE_POST_FX]"
          onClick={() => updateUiSettings({ postFxEnabled: !uiSettings.postFxEnabled })}
        />

        {activeAct === 4 && (
          <HardwareSwitch
            label="RESET_3D"
            active={false}
            cursorTag="[RESET_ORBIT]"
            onClick={resetOrbitAndUniforms}
          />
        )}
      </div>
    </footer>
  );
}
