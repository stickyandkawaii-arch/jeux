import confetti from 'canvas-confetti';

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
