import confetti from 'canvas-confetti';

let cachedSnowflakeShape: confetti.Shape | null = null;

const getSnowflakeShape = (): confetti.Shape => {
  if (cachedSnowflakeShape) return cachedSnowflakeShape;
  try {
    cachedSnowflakeShape = confetti.shapeFromPath({
      path: 'M 10 0 L 11.8 6.8 L 18.6 5 L 13.2 10 L 18.6 15 L 11.8 13.2 L 10 20 L 8.2 13.2 L 1.4 15 L 6.8 10 L 1.4 5 L 8.2 6.8 Z',
    });
    return cachedSnowflakeShape;
  } catch {
    return 'circle';
  }
};

/**
 * Triggers a joyful, premium multi-stage confetti celebration
 * used when uncovering secret words, completing mystery words, or achieving game records.
 */
export const triggerMysteryWordConfetti = () => {
  try {
    // 1. Initial burst right from center
    confetti({
      particleCount: 90,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#A855F7', '#EC4899', '#10B981', '#F59E0B', '#6366F1', '#F43F5E']
    });

    // 2. Left side cheer
    setTimeout(() => {
      confetti({
        particleCount: 50,
        angle: 60,
        spread: 55,
        origin: { x: 0.15, y: 0.65 },
        colors: ['#A855F7', '#EC4899', '#F59E0B', '#10B981']
      });
    }, 200);

    // 3. Right side cheer
    setTimeout(() => {
      confetti({
        particleCount: 50,
        angle: 120,
        spread: 55,
        origin: { x: 0.85, y: 0.65 },
        colors: ['#A855F7', '#EC4899', '#F59E0B', '#10B981']
      });
    }, 400);

    // 4. Sparkling stars shower
    setTimeout(() => {
      confetti({
        particleCount: 45,
        spread: 100,
        origin: { y: 0.45 },
        scalar: 1.15,
        colors: ['#FDE047', '#F472B6', '#C084FC', '#34D399']
      });
    }, 650);
  } catch (err) {
    console.error('Confetti animation error:', err);
  }
};

/**
 * Triggers a crisp winter snow explosion (crystals + powdery snow puffs)
 * when opening an Advent calendar door or bauble.
 */
export const triggerAdventSnowBurst = () => {
  try {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const snowCrystal = getSnowflakeShape();

    // Primary burst of ice crystals & snowballs
    confetti({
      particleCount: 56,
      spread: 95,
      startVelocity: 40,
      origin: { y: 0.58 },
      gravity: 0.62,
      drift: 0.2,
      scalar: 1.2,
      flat: true,
      ticks: 190,
      zIndex: 60,
      colors: ['#FFFFFF', '#F0F9FF', '#E0F2FE', '#BAE6FD'],
      shapes: [snowCrystal, 'circle'],
    });

    // Lighter powder snow halo
    setTimeout(() => {
      confetti({
        particleCount: 42,
        spread: 120,
        startVelocity: 26,
        origin: { y: 0.54 },
        gravity: 0.45,
        drift: -0.2,
        scalar: 0.85,
        flat: true,
        ticks: 210,
        zIndex: 60,
        colors: ['#FFFFFF', '#F8FAFC', '#E0F2FE'],
        shapes: ['circle'],
      });
    }, 90);
  } catch (err) {
    console.error('Snow burst animation error:', err);
  }
};
