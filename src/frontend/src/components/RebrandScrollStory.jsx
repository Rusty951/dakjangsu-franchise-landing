import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { assetPath } from '../assetPath';
import { trackEvent } from '../utils/tracking';
import JangsuMotion from './JangsuMotion';
import JangsuChapterMotion from './JangsuChapterMotion';
import { chapterMotions } from '../utils/chapterMotion.mjs';
import JangsuFeeMotion from './JangsuFeeMotion';
import './JangsuOpeningMotion.css';
import JangsuKitchenMotion from './JangsuKitchenMotion';
import './JangsuRoyaltyMotion.css';
import './JangsuInviteMotion.css';
import JangsuLiftMotion from './JangsuLiftMotion';
import SlotNumber from './SlotNumber';
import RebrandHeroOffer from './RebrandHeroOffer';
import BrandTextPoster from './BrandTextPoster';
import MobileSupportPanel from './MobileSupportPanel';
import DesktopRebrandStory from './DesktopRebrandStory';
import RebrandStoreLights from './RebrandStoreLights';
import './RebrandScrollStory.css';
import './JangsuBenefitScenes.css';

const desktopChapters = ['닭장수', '브랜드', '가맹비', '오픈', '주방', '로열티', '운영', '상담'];
// Chapter order can change without renumbering the existing character acts.
const desktopScenes = [0, 'brand', 1, 2, 3, 4, 5, 6];
const desktopFrames = [
  [51, 78, 4], [84, 67, -8], [17, 70, -8], [84, 67, -8], [18, 71, -8], [85, 65, -8], [81, 80, 8],
];
const mobileFrames = [
  [73, 44, 35], [85, 30, -2], [18, 26, -2], [85, 30, -2], [18, 26, -2], [85, 30, -2], [78, 46, 20],
];
const benefits = [
  { id: 'fee', label: ['가맹비와 교육비부터', '줄이고 시작하세요.'], amount: '440', unit: '만원', title: '전액 면제안', compactFacts: '가맹비 275 / 교육비 165만원', note: '부가세 포함, 조건 충족 시 적용' },
  { id: 'opening', label: ['문을 여는 준비부터', '첫 홍보까지.'], amount: '740', unit: '만원 상당', facts: [['가맹비와 교육비 면제', '440만원'], ['오픈행사 생닭 200수', '100만원 상당'], ['오픈 마케팅', '200만원 상당']] },
  { id: 'kitchen', label: ['냉장고와 튀김기,', '주방 준비에 보태세요.'], amount: '500', unit: '만원 상당', compactFacts: '65간냉식 냉장고 300 / 2구 린나이 최신형 튀김기 200만원 상당', note: '20평 이상 기준, 조건 충족 매장 중 선착순 5개점 지원' },
  { id: 'royalty', label: ['첫 2년,', '로열티 부담을 덜어보세요.'], amount: '0', unit: '원', prefix: '로열티', title: '면제안', note: '최초 계약 2년간, 조건 충족 시 면제' },
  { id: 'growth', label: ['매출 기준을 채우면,', '물류대금도 줄여보세요.'], amount: '100', unit: '만원 크레딧', prefix: '월 최대', tiers: [{ sales: '3,000만원', credit: '30만원' }, { sales: '4,000만원', credit: '100만원' }], note: '다음 달 물류대금 차감, 세부 조건은 상담 안내' },
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
// Use the readable, flowing composition for narrow portrait and short viewports.
const flowingStoryQuery = '(max-width: 1024px), (max-height: 640px)';
const mobileQuery = '(max-width: 1024px)';
const mobileChapters = ['닭장수', '입소문', '브랜드', '오픈', '주방', '물류'];
const mobileScenes = [0, 'lights', 'brand', 2, 3, 5];
const storyPanels = ':scope > .jangsu-panel, :scope > .store-lights';
const subscribeMobile = notify => {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

export default function RebrandScrollStory(props) {
  const mobile = useSyncExternalStore(subscribeMobile, () => window.matchMedia(mobileQuery).matches, () => false);
  return mobile ? <ExistingRebrandScrollStory {...props} /> : <DesktopRebrandStory {...props} />;
}

function ExistingRebrandScrollStory({ onConditionsClick }) {
  const compactMobile = useSyncExternalStore(subscribeMobile, () => window.matchMedia(mobileQuery).matches, () => false);
  const chapters = compactMobile ? mobileChapters : desktopChapters;
  const chapterScenes = compactMobile ? mobileScenes : desktopScenes;
  const brandIndex = compactMobile ? 2 : 1;
  const supportOffset = compactMobile ? 3 : 2;
  const previousScenes = useRef(chapterScenes);
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const characterRef = useRef(null);
  const lastReadingPosition = useRef({ index: 0, withinStory: true });
  const orientationRestore = useRef(null);
  const headingFocusTarget = useRef(null);
  const [active, setActive] = useState(0);
  const scene = chapterScenes[Math.min(active, chapters.length - 1)];
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.matchMedia(flowingStoryQuery).matches);
  const [guideVisible, setGuideVisible] = useState(false);

  useLayoutEffect(() => {
    const query = window.matchMedia(flowingStoryQuery);
    let initial = true;
    const update = () => {
      if (!initial) orientationRestore.current = { ...lastReadingPosition.current };
      initial = false;
      setPortrait(query.matches);
    };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [settled, setSettled] = useState(-1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [liftAssets, setLiftAssets] = useState('loading');
  const [liftReplay, setLiftReplay] = useState(0);
  const [heroReplay, setHeroReplay] = useState(0);
  const [brandReplay, setBrandReplay] = useState(0);
  const [lightsReplay, setLightsReplay] = useState(0);
  const [feeReplay, setFeeReplay] = useState(0);
  const [openingReplay, setOpeningReplay] = useState(0);
  const [kitchenReplay, setKitchenReplay] = useState(0);
  const [royaltyReplay, setRoyaltyReplay] = useState(0);
  const [inviteReplay, setInviteReplay] = useState(0);
  const [liftParked, setLiftParked] = useState(false);
  const liftReady = liftAssets === 'ready' && !reducedMotion;
  const liftStatus = reducedMotion ? 'static' : liftAssets === 'ready' ? (liftParked ? 'parked' : 'playing') : liftAssets;

  useEffect(() => {
    if (compactMobile) return;
    let disposed = false;
    // Decode all keys before starting the act so the raised hands never pop in late.
    const sources = [...['ready', 'mid', 'push'].map(pose => `/rebrand/character-lift-${pose}.webp`), '/rebrand/character-cutout.png'];
    const images = sources.map(source => {
      const image = new Image();
      image.src = assetPath(source);
      return image.decode();
    });
    Promise.all(images).then(() => {
      if (!disposed) setLiftAssets('ready');
    }).catch(() => {
      if (!disposed) setLiftAssets('error');
    });
    return () => { disposed = true; };
  }, [compactMobile]);

  useLayoutEffect(() => {
    if (previousScenes.current !== chapterScenes) {
      const position = orientationRestore.current ?? lastReadingPosition.current;
      const oldScene = previousScenes.current[position.index];
      const equivalent = chapterScenes.indexOf(oldScene);
      const fallbackScene = oldScene === 1 ? 2 : 4;
      orientationRestore.current = { ...position, index: equivalent >= 0 ? equivalent : Math.max(0, chapterScenes.indexOf(fallbackScene)) };
      previousScenes.current = chapterScenes;
    }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const panels = [...stageRef.current.querySelectorAll(storyPanels)];
    const track = trackRef.current;
    let onScreen = true;
    const syncMotion = () => {
      track.dataset.motionPaused = String(!onScreen || document.hidden || preference.matches);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      syncMotion();
    });
    visibility.observe(track);
    document.addEventListener('visibilitychange', syncMotion);
    preference.addEventListener('change', syncMotion);
    syncMotion();
    let frame = 0;
    let lastActive = -1;
    let lastViewport = { width: window.innerWidth, height: window.innerHeight };
    const paint = () => {
      frame = 0;
      const track = trackRef.current;
      const stage = stageRef.current;
      const character = characterRef.current;
      if (!track || !stage || !character) return;
      // Replaying a keyed chapter replaces its DOM node. Track the live panels.
      const panels = [...stage.querySelectorAll(storyPanels)];
      // A resize can arrive before React switches layouts. Preserve the last valid reading position.
      if (window.matchMedia(flowingStoryQuery).matches !== portrait) return;
      const reduced = preference.matches;
      setReducedMotion(reduced);
      const header = document.querySelector('.rebrand-header')?.offsetHeight ?? 80;
      const resized = lastViewport.width !== window.innerWidth || lastViewport.height !== window.innerHeight;
      lastViewport = { width: window.innerWidth, height: window.innerHeight };
      if (resized && !portrait && !reduced && lastReadingPosition.current.withinStory) {
        // Viewport-based track height must not advance the reader on resize.
        const top = window.scrollY + track.getBoundingClientRect().top - header;
        window.scrollTo({ top: top + (track.offsetHeight - stage.offsetHeight) * lastReadingPosition.current.index / (chapters.length - 1), behavior: 'instant' });
      }
      if (portrait || reduced) {
        // Flowing and reduced-motion chapters track their real document positions.
        const navHeight = stage.querySelector('.jangsu-stage-footer').offsetHeight;
        const readingLine = header + navHeight + Math.min(180, window.innerHeight * .24);
        const nextPanel = panels.findIndex(panel => panel.getBoundingClientRect().bottom > readingLine);
        const index = nextPanel === -1 ? panels.length - 1 : nextPanel;
        lastReadingPosition.current = { index, withinStory: track.getBoundingClientRect().top <= header + 52 && track.getBoundingClientRect().bottom > header + 52 };
        setGuideVisible(index > 0 && lastReadingPosition.current.withinStory && track.getBoundingClientRect().bottom > readingLine);
        if (lastActive !== index) {
          lastActive = index;
          setActive(index);
          setSettled(-1);
          setLiftParked(false);
        }
        // Native mobile flow has no interpolated panel opacity to update.
        const slot = panels[index].querySelector('.portrait-character-slot');
        if (slot && !reduced) {
          const box = slot.getBoundingClientRect();
          const stageBox = stage.getBoundingClientRect();
          stage.style.setProperty('--portrait-host-top', `${box.top - stageBox.top}px`);
          stage.style.setProperty('--portrait-host-height', `${box.height}px`);
          stage.style.setProperty('--portrait-host-width', `${box.width}px`);
          stage.style.setProperty('--portrait-host-left', `${box.left + box.width / 2 - stageBox.left}px`);
          stage.style.setProperty('--portrait-host-clip', `inset(${box.top - stageBox.top}px 0 ${stage.offsetHeight - (box.bottom - stageBox.top)}px 0)`);
        }
        return;
      }
      const travel = Math.max(1, track.offsetHeight - stage.offsetHeight);
      const progress = clamp((header - track.getBoundingClientRect().top) / travel, 0, 1) * (chapters.length - 1);
      const current = Math.round(progress);
      lastReadingPosition.current = { index: current, withinStory: track.getBoundingClientRect().top <= header && track.getBoundingClientRect().bottom > header };
      setGuideVisible(current > 0 && lastReadingPosition.current.withinStory);
      if (lastActive !== current) {
        lastActive = current;
        setActive(current);
        setSettled(-1);
        setLiftParked(false);
      }
      const frames = window.innerWidth <= 700 ? mobileFrames : desktopFrames;
      // Keep the host in the active chapter's reserved lane at every scroll offset.
      // The lift actor uses this same lane after its opening performance.
      const currentScene = chapterScenes[current];
      const values = [...(frames[currentScene] ?? frames[0])];
      if (currentScene >= 1 && currentScene <= 5) {
        values[0] = window.innerWidth <= 700 ? (currentScene === 1 ? 75 : frames[currentScene][0]) : ((currentScene === 1 || currentScene === 3) ? 82 : (currentScene === 2 || currentScene === 4) ? 18 : currentScene % 2 ? 85 : 16);
        values[2] = window.innerWidth <= 700 ? 9 : 2;
        values[1] = window.innerWidth <= 700 ? 19 : (currentScene >= 1 && currentScene <= 4 ? 78 : 68);
        if (window.innerWidth <= 700) {
          const copy = panels[current].querySelector('.benefit-scene-copy');
          const copyBottom = copy.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
          const available = Math.max(0, stage.offsetHeight * .91 - 12 - copyBottom);
          values[1] = Math.min(values[1], available / stage.offsetHeight * 100);
          if (currentScene === 1) {
            const footerTop = stage.querySelector('.jangsu-stage-footer').getBoundingClientRect().top - stage.getBoundingClientRect().top;
            const actorBottom = footerTop - 12;
            values[1] = Math.min(30, Math.max(0, actorBottom - copyBottom - 12) / stage.offsetHeight * 100);
            values[2] = (stage.offsetHeight - actorBottom) / stage.offsetHeight * 100;
            {
              const actorTop = copy.querySelector('h2').getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 16;
              const portraitHeight = Math.min(230, Math.max(0, actorBottom - actorTop));
              values[0] = 80;
              values[1] = portraitHeight / stage.offsetHeight * 100;
              values[2] = (stage.offsetHeight - actorTop - portraitHeight) / stage.offsetHeight * 100;
            }
          }
          if (currentScene === 2) {
            const actorTop = copy.querySelector('h2').getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 16;
            const footerTop = stage.querySelector('.jangsu-stage-footer').getBoundingClientRect().top - stage.getBoundingClientRect().top;
            const portraitHeight = Math.min(window.innerHeight <= 700 ? 180 : 230, Math.max(0, footerTop - 12 - actorTop));
            values[0] = 16;
            values[1] = portraitHeight / stage.offsetHeight * 100;
            values[2] = (stage.offsetHeight - actorTop - portraitHeight) / stage.offsetHeight * 100;
          }
          if (currentScene === 3) {
            const actorTop = copy.querySelector('h2').getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 16;
            const noteTop = copy.querySelector('.benefit-scene-note').getBoundingClientRect().top - stage.getBoundingClientRect().top;
            const portraitHeight = Math.min(230, Math.max(0, noteTop - 12 - actorTop));
            values[0] = 80;
            values[1] = portraitHeight / stage.offsetHeight * 100;
            values[2] = (stage.offsetHeight - actorTop - portraitHeight) / stage.offsetHeight * 100;
          }
          if (currentScene === 4) {
            const number = copy.querySelector('h2 > strong').getBoundingClientRect();
            const actorTop = number.top - stage.getBoundingClientRect().top + 8;
            const portraitHeight = Math.max(0, Math.min(250, number.height - 16));
            values[0] = 18;
            values[1] = portraitHeight / stage.offsetHeight * 100;
            values[2] = (stage.offsetHeight - actorTop - portraitHeight) / stage.offsetHeight * 100;
          }
        } else if (currentScene < 5) {
          if (currentScene === 4) values[0] = 17.5;
          const stageTop = stage.getBoundingClientRect().top;
          const copyBottom = panels[current].querySelector('.benefit-scene-copy').getBoundingClientRect().bottom - stageTop;
          const footerTop = stage.querySelector('.jangsu-stage-footer').getBoundingClientRect().top - stageTop;
          const visualHeight = Math.min(stage.offsetHeight * (currentScene >= 1 && currentScene <= 4 ? .78 : .68), window.innerWidth * (currentScene >= 1 && currentScene <= 4 ? .35 : .27) * 1402 / 1122);
          const number = currentScene === 4 ? panels[current].querySelector('h2 > strong') : null;
          let numberTop = 0;
          for (let node = number; node && node !== stage; node = node.offsetParent) numberTop += node.offsetTop;
          // The presenting palm sits about 42% down the image. Keep it beside the zero,
          // independent of the note/table height, with room above chapter navigation.
          const presentationBottom = number ? numberTop + number.offsetHeight * .65 + visualHeight * .58 : null;
          const characterBottom = Math.min(footerTop - 12, presentationBottom ?? Math.max(copyBottom + 24, visualHeight + 50));
          values[2] = (stage.offsetHeight - characterBottom) / stage.offsetHeight * 100;
        }
      }
      if (currentScene === 6) {
        const stageTop = stage.getBoundingClientRect().top;
        const invite = panels[current];
        if (window.innerWidth <= 700) {
          const headingBottom = invite.querySelector('h2').getBoundingClientRect().bottom - stageTop;
          const actionTop = invite.querySelector('.jangsu-invite-copy a').getBoundingClientRect().top - stageTop;
          values[1] = Math.min(280, Math.max(0, actionTop - headingBottom - 32)) / stage.offsetHeight * 100;
          values[2] = (stage.offsetHeight - actionTop + 12) / stage.offsetHeight * 100;
        } else {
          const copyBottom = invite.querySelector('.jangsu-invite-content').getBoundingClientRect().bottom - stageTop;
          const footerTop = stage.querySelector('.jangsu-stage-footer').getBoundingClientRect().top - stageTop;
          const visualHeight = Math.min(stage.offsetHeight * .8, Math.min(window.innerWidth * .4, 760) * 1402 / 1122);
          const characterBottom = Math.min(footerTop - 16, Math.max(copyBottom + 36, visualHeight + 60));
          values[2] = (stage.offsetHeight - characterBottom) / stage.offsetHeight * 100;
        }
      }
      character.style.left = `${values[0]}%`;
      character.style.height = `${values[1]}%`;
      character.style.bottom = `${values[2]}%`;
      // Keep the reading surface opaque even when scrolling stops between
      // chapter centers. Only the character interpolates continuously.
      panels.forEach((panel, i) => {
        panel.style.opacity = i === current ? '1' : '0';
      });
    };
    const requestPaint = () => {
      if (!frame) frame = window.requestAnimationFrame(paint);
    };
    window.addEventListener('scroll', requestPaint, { passive: true });
    window.addEventListener('resize', requestPaint);
    preference.addEventListener('change', requestPaint);
    const observer = new ResizeObserver(requestPaint);
    observer.observe(trackRef.current);
    panels.forEach(panel => {
      const copy = panel.querySelector('.benefit-scene-copy, .jangsu-invite-content, .brand-story-copy');
      if (copy) observer.observe(copy);
    });
    const restore = orientationRestore.current;
    orientationRestore.current = null;
    if (restore?.withinStory) {
      // A layout switch keeps the same chapter and its completed performance.
      // Resetting the lift here would hide its copy after an already-ended act.
      lastActive = restore.index;
      setActive(restore.index);
      const header = document.querySelector('.rebrand-header')?.offsetHeight ?? 80;
      const top = window.scrollY + track.getBoundingClientRect().top - header;
      const restoredPanel = panels[restore.index];
      const wholePanel = restoredPanel.querySelector('.brand-text-poster') || restoredPanel.matches('.mobile-support-panel, .store-lights');
      const portraitTarget = restore.index > 0 && !wholePanel ? restoredPanel.querySelector('h2') : restoredPanel;
      const destination = portrait
        ? window.scrollY + portraitTarget.getBoundingClientRect().top - header - (restore.index > 0 && !wholePanel ? 12 : 0)
        : top + (track.offsetHeight - stageRef.current.offsetHeight) * restore.index / (chapters.length - 1);
      window.scrollTo({ top: destination, behavior: 'instant' });
    }
    paint();
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', requestPaint);
      window.removeEventListener('resize', requestPaint);
      preference.removeEventListener('change', requestPaint);
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', syncMotion);
      preference.removeEventListener('change', syncMotion);
    };
  }, [portrait, chapterScenes, chapters]);

  useEffect(() => {
    if (headingFocusTarget.current === active) {
      stageRef.current.querySelectorAll(storyPanels)[active].querySelector('h1, h2')?.focus({ preventScroll: true });
      headingFocusTarget.current = null;
    }
  }, [active]);

  const goToChapter = (index, focusHeading = false) => {
    const destinationScene = chapterScenes[index];
    const track = trackRef.current;
    const stage = stageRef.current;
    const header = document.querySelector('.rebrand-header')?.offsetHeight ?? 80;
    if (focusHeading && active === index) {
      stage.querySelectorAll(storyPanels)[index].querySelector('h1, h2')?.focus({ preventScroll: true });
    }
    if (portrait) {
      if (active === index) {
        if (destinationScene === 'lights') setLightsReplay(replay => replay + 1);
        if (destinationScene === 'brand') setBrandReplay(replay => replay + 1);
        if (destinationScene === 0) setHeroReplay(replay => replay + 1);
        if (destinationScene === 1) setFeeReplay(replay => replay + 1);
        if (destinationScene === 2) setOpeningReplay(replay => replay + 1);
        if (destinationScene === 3) setKitchenReplay(replay => replay + 1);
        if (destinationScene === 4) setRoyaltyReplay(replay => replay + 1);
        if (destinationScene === 5) { setLiftReplay(replay => replay + 1); setLiftParked(false); }
        if (destinationScene === 6) setInviteReplay(replay => replay + 1);
      }
      const panel = stage.querySelectorAll(storyPanels)[index];
      if (focusHeading) panel.querySelector('h1, h2')?.focus({ preventScroll: true });
      const textPoster = panel.querySelector('.brand-text-poster');
      const wholePanel = textPoster || panel.matches('.mobile-support-panel, .store-lights');
      const target = wholePanel ? panel : index > 0 ? panel.querySelector('h2') : panel;
      window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - header - (index > 0 && !wholePanel ? 12 : 0), behavior: 'instant' });
      return;
    }
    if (reducedMotion) {
      const panel = stage.querySelectorAll(storyPanels)[index];
      if (focusHeading) panel.querySelector('h1, h2')?.focus({ preventScroll: true });
      window.scrollTo({ top: window.scrollY + panel.getBoundingClientRect().top - header, behavior: 'instant' });
      return;
    }
    if (destinationScene === 'brand' && active === index) {
      setBrandReplay(replay => replay + 1);
      return;
    }
    if (destinationScene === 0 && active === index) {
      setHeroReplay(replay => replay + 1);
      return;
    }
    if (destinationScene === 1 && active === index) {
      setSettled(-1);
      setFeeReplay(replay => replay + 1);
      return;
    }
    if (destinationScene === 2 && active === index) {
      setSettled(-1);
      setOpeningReplay(replay => replay + 1);
      return;
    }
    if (destinationScene === 3 && active === index) {
      setSettled(-1);
      setKitchenReplay(replay => replay + 1);
      return;
    }
    if (destinationScene === 4 && active === index) {
      setSettled(-1);
      setRoyaltyReplay(replay => replay + 1);
      return;
    }
    if (destinationScene === 6 && active === index) {
      setInviteReplay(replay => replay + 1);
    }
    if (destinationScene === 5 && active === index) {
      setSettled(-1);
      setLiftParked(false);
      setLiftReplay(replay => replay + 1);
      return;
    }
    const top = window.scrollY + track.getBoundingClientRect().top - header;
    if (focusHeading) headingFocusTarget.current = index;
    window.scrollTo({ top: top + (track.offsetHeight - stage.offsetHeight) * index / (chapters.length - 1), behavior: 'smooth' });
  };
  const panelProps = (index) => ({
    'aria-hidden': portrait || reducedMotion ? undefined : active !== index,
    inert: !portrait && !reducedMotion && active !== index,
    'data-portrait-active': portrait && !reducedMotion && active === index,
  });

  return (
    <section className={`jangsu-story jangsu-story--massive${portrait ? ' jangsu-story--portrait' : ''}${compactMobile ? ' compact-mobile-benefits' : ''}`} id="rebrand-story" ref={trackRef} aria-label="스크롤로 만나는 닭장수" data-reduced={reducedMotion} style={{ '--story-chapter-count': chapters.length }}>
      <div className="jangsu-stage" ref={stageRef} data-scene={scene} data-settled={reducedMotion || settled === active} data-lift-ready={liftReady} data-lift-status={liftStatus}>
        <img className="jangsu-story-logo hero-stage-logo" src={assetPath('/rebrand/bi-warm-ink.png')} alt="닭장수후라이드 和" width="1024" height="256" fetchPriority="high" />
        <article className="jangsu-panel jangsu-panel--welcome" {...panelProps(0)}>
          <RebrandHeroOffer replay={heroReplay} portrait={portrait} active={active === 0} reducedMotion={reducedMotion} />
        </article>
        {compactMobile && <RebrandStoreLights replayToken={lightsReplay} />}
        <article className="jangsu-panel jangsu-panel--benefit jangsu-panel--brand" {...panelProps(brandIndex)}>
          <BrandTextPoster key={`brand-text-${brandReplay}`} portrait={portrait} active={active === brandIndex} reducedMotion={reducedMotion}>
          <div className="benefit-scene-copy brand-story-copy">
            <span className="benefit-scene-index">0{brandIndex + 1} / 새로운 닭장수</span>
            <h2 tabIndex={-1}>
              <span className="brand-story-name">새롭게 시작하는 닭장수후라이드.</span>
              <b className="brand-story-headline"><span>함께 제대로 장사해 볼</span><span><em>사장님을 찾습니다.<span className="brand-story-underline" aria-hidden="true" /></em></span></b>
            </h2>
            <div className="brand-story-reason">
              <span className="brand-story-rail" aria-hidden="true" />
              <p>새 출발을 함께할 사장님을 위해</p>
              <h3>파격적인 창업 지원을 준비했습니다.</h3>
            </div>
            <p className="benefit-scene-note">매장 디자인과 지원안은 준비 중입니다.<br />적용 가능한 혜택은 점포 조건을 확인한 뒤 안내합니다.</p>
            {portrait && <PortraitCharacterSlot scene="brand" />}
          </div>
          <img className="brand-static-character" loading="lazy" src={assetPath(chapterMotions.brand.source)} alt="" width="1122" height="1402" />
          </BrandTextPoster>
        </article>
        {compactMobile ? ['opening', 'kitchen', 'growth'].map((kind, index) => (
          <MobileSupportPanel key={kind} replay={kind === 'opening' ? openingReplay : kind === 'kitchen' ? kitchenReplay : liftReplay} kind={kind} index={index + supportOffset} active={active === index + supportOffset} reducedMotion={reducedMotion} onConditionsClick={onConditionsClick} />
        )) : benefits.map((benefit, index) => (
          <article key={benefit.id} className={`jangsu-panel jangsu-panel--benefit benefit-scene--${benefit.id}`} {...panelProps(index + 2)}>
            {benefit.id === 'fee' && <img className="fee-static-character" loading="lazy" src={assetPath('/rebrand/poses/fee-waiver-v1/04-rest.png')} alt="닭장수 캐릭터" width="1122" height="1402" />}
            {benefit.id === 'opening' && <img className="opening-static-character" loading="lazy" src={assetPath(chapterMotions[2].source)} alt="닭장수 캐릭터" width="1122" height="1402" />}
            {benefit.id === 'kitchen' && <img className="kitchen-static-character" loading="lazy" src={assetPath('/rebrand/poses/kitchen-support-v1/04-rest.png')} alt="닭장수 캐릭터" width="1122" height="1402" />}
            {benefit.id === 'royalty' && <img className="royalty-static-character" loading="lazy" src={assetPath(chapterMotions[4].source)} alt="닭장수 캐릭터" width="1122" height="1402" />}
            <div className="benefit-scene-copy">
              <span className="benefit-scene-index">0{index + 3} / {chapters[index + 2]} 지원</span>
              <h2 tabIndex={-1}>
                <span className="benefit-compact-heading">{benefit.label.map(line => <span key={line} className="benefit-label-line">{line}</span>)}</span>
                {benefit.prefix && <span className="benefit-amount-prefix">{benefit.prefix}</span>}
                <strong>{benefit.id === 'growth' ? <span className="growth-lift-number" key={liftReplay}>
                  <SlotNumber value={benefit.amount} active={scene === 5 && liftAssets !== 'loading'} reducedMotion={reducedMotion} delay={liftReady ? .76 : 0} onComplete={() => setSettled(6)} /><small>{benefit.unit}</small>
                </span> : <><SlotNumber key={benefit.id === 'fee' ? feeReplay : benefit.id === 'opening' ? openingReplay : benefit.id === 'kitchen' ? kitchenReplay : benefit.id === 'royalty' ? royaltyReplay : undefined} value={benefit.amount} active={active === index + 2 && benefit.id !== 'royalty'} reducedMotion={reducedMotion} onComplete={() => setSettled(index + 2)} /><small>{benefit.unit}</small></>}</strong>
                {benefit.title && <b className={benefit.id === 'fee' ? 'fee-waiver-title' : 'royalty-waiver-title'}>{benefit.title}</b>}
              </h2>
              {benefit.id === 'growth' ? <div className="benefit-scene-detail growth-support">
                <dl aria-label="월매출별 물류 크레딧 지원 기준">
                  {benefit.tiers.map(tier => <div key={tier.sales}><dt>월매출 {tier.sales} 이상</dt><dd>→ {tier.credit}</dd></div>)}
                </dl>
              </div> : <div className="benefit-scene-detail benefit-facts">
                {benefit.compactFacts && <p className={benefit.id === 'kitchen' ? 'benefit-compact-facts kitchen-support-card' : 'benefit-compact-facts'}>{benefit.compactFacts}</p>}
                {benefit.facts && <dl aria-label="오픈 지원 구성">
                  {benefit.facts.map(([label, value]) => <div key={label} className="opening-package-card"><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>}
              </div>}
              <p className="benefit-scene-note">{benefit.note}</p>
              {portrait && <PortraitCharacterSlot scene={index + 1} />}
              <a className="story-cta" href="#rebrand-benefits" onClick={() => onConditionsClick?.(benefit.id)}>
                <span>지원 조건 확인하기 <span className="story-cta-icon" aria-hidden="true" /></span>
              </a>
            </div>
          </article>
        ))}
        {!compactMobile && <article className="jangsu-panel jangsu-panel--invite" {...panelProps(7)}>
          <div className="jangsu-invite-content">
            <span className="jangsu-scene-number">내 점포 지원 상담</span>
            <h2 tabIndex={-1}><span>우리 동네에서도</span><em>닭장수를 시작할 수 있을까요?</em></h2>
            <div className="jangsu-invite-copy">
              <p>희망 지역과 받을 수 있는 지원을 확인해보세요.</p>
              {portrait && <PortraitCharacterSlot scene={6} />}
              <a className="story-cta story-cta--primary" href="#lead-capture" onClick={() => trackEvent('click_consult_cta', { section: 'invite' })}>
                <span>창업 상담하기 <span className="story-cta-icon" aria-hidden="true" /></span>
              </a>
            </div>
          </div>
          <img className="jangsu-invite-static" src={assetPath(chapterMotions[6].source)} alt="" width="1122" height="1402" loading="lazy" />
        </article>}
        <div className="jangsu-traveler" ref={characterRef} aria-hidden="true">
          <div className="jangsu-character-canvas">{compactMobile ? null : scene === 'brand' ? <JangsuChapterMotion key={`brand-${brandReplay}`} scene="brand" /> : scene === 0 ? null : scene === 1 ? <JangsuFeeMotion key={feeReplay} /> : scene === 2 ? <JangsuChapterMotion key={`opening-${openingReplay}`} scene={2} /> : scene === 3 ? <JangsuKitchenMotion key={kitchenReplay} /> : scene === 4 ? <JangsuChapterMotion key={`royalty-${royaltyReplay}`} scene={4} onSettled={setSettled} /> : scene === 6 ? <JangsuChapterMotion key={`invite-${inviteReplay}`} scene={6} /> : (scene !== 5 || liftAssets === 'error') && <JangsuMotion scene={scene} greeting={scene === 6} />}</div>
        </div>
        {!compactMobile && scene === 5 && liftAssets !== 'error' && <JangsuLiftMotion key={liftReplay} stageRef={stageRef} characterRef={characterRef} ready={liftReady} onComplete={() => setLiftParked(true)} />}
        <div className="jangsu-stage-footer" aria-hidden="true" />
        <nav
          className="jangsu-progress-guide"
          aria-label="닭장수 이야기 진행"
          aria-hidden={!guideVisible}
          inert={!guideVisible}
          data-visible={guideVisible}
        >
          <ol>
            {chapters.map((label, index) => (
              <li key={label}>
                <button
                  type="button"
                  aria-label={`${index + 1}번 ${label} 장면`}
                  aria-current={active === index ? 'step' : undefined}
                  data-complete={index < active}
                  title={label}
                  onClick={event => goToChapter(index, event.detail === 0)}
                >
                  <span className="jangsu-progress-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="jangsu-progress-label" aria-hidden="true">{label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  );
}

const portraitPoses = [
  '/rebrand/poses/hero-presentation-v1/01-neutral.png',
  '/rebrand/poses/fee-waiver-v1/04-rest.png',
  '/rebrand/poses/hero-gesture-v2/05-present.webp',
  '/rebrand/poses/kitchen-support-v1/04-rest.png',
  '/rebrand/poses/hero-gesture-v2/05-present.webp',
  '/rebrand/character-cutout.png',
  '/rebrand/poses/hero-gesture-v2/05-present.webp',
];
function PortraitCharacterSlot({ scene }) {
  return <span className="portrait-character-slot" data-character-scene={scene} aria-hidden="true"><img src={assetPath(chapterMotions[scene]?.source || portraitPoses[scene])} loading="lazy" alt="" width="1122" height="1402" /></span>;
}
