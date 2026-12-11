import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(
  ScrollTrigger,
  ScrollToPlugin,
  ScrambleTextPlugin,
  SplitText,
  CustomEase,
  useGSAP,
);

ScrollTrigger.config({
  limitCallbacks: true,
  ignoreMobileResize: true,
});

export const CYBER_EASE = CustomEase.create('cyberSnap', '0.16, 1, 0.3, 1');

export {
  CustomEase,
  gsap,
  ScrambleTextPlugin,
  ScrollToPlugin,
  ScrollTrigger,
  SplitText,
  useGSAP,
};
