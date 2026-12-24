import {
  AdventureBranchChoice,
  AdventureEnding,
  AdventureItem,
  AdventureMapTheme,
  AdventureProgressEntry,
  AdventureStep,
  GameItem,
  MapBackgroundDisplayMode,
  MapDestinationStyle,
  MapHeaderIllustrationStyle,
  MapMedallionSize,
  MapVerticalSpacing,
} from '../../types';
import { getAdventureStartStepId, StepUnlockResult } from '../../utils/adventureEngine';

export interface ResolvedMapAppearance {
  primaryColor: string; // vert sapin (#234232)
  secondaryColor: string; // bordeaux (#8B232B)
  pathColor: string; // or ancien (#C49A45)
  borderColor: string; // double bordure dorée (#C49A45)
  medallionColor: string; // crème nuancé (#F6EFDC)
  paperColor: string; // papier ivoire (#FAF3E6)
  backgroundImageUrl: string;
  mobileBackgroundImageUrl: string;
  backgroundOpacity: number; // 0..100
  backgroundPosX: number; // 0..100
  backgroundPosY: number; // 0..100
  backgroundScale: number; // 50..200
  backgroundMode: MapBackgroundDisplayMode;
  headerIllustration: MapHeaderIllustrationStyle;
  headerStampText: string;
  destinationStyle: MapDestinationStyle;
  animationsEnabled: boolean;
  medallionSize: MapMedallionSize;
  verticalSpacing: MapVerticalSpacing;
}

export const DEFAULT_MAP_APPEARANCE: ResolvedMapAppearance = {
  primaryColor: '#234232',
  secondaryColor: '#8B232B',
  pathColor: '#C49A45',
  borderColor: '#C49A45',
  medallionColor: '#F6EFDC',
  paperColor: '#FAF3E6',
  backgroundImageUrl: '',
  mobileBackgroundImageUrl: '',
  backgroundOpacity: 100,
  backgroundPosX: 50,
  backgroundPosY: 50,
  backgroundScale: 100,
  backgroundMode: 'cover',
  headerIllustration: 'postal_valbrume',
  headerStampText: 'VALBRUME',
  destinationStyle: 'wax_envelope_holly',
  animationsEnabled: true,
  medallionSize: 'large',
  verticalSpacing: 'normal',
};

export function resolveMapAppearance(adventure?: AdventureItem | null): ResolvedMapAppearance {
  const t: AdventureMapTheme = adventure?.mapTheme || {};
  const clamp = (val: number | undefined, min: number, max: number, fallback: number) => {
    if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
    return Math.min(max, Math.max(min, val));
  };

  return {
    primaryColor: t.primaryColor || DEFAULT_MAP_APPEARANCE.primaryColor,
    secondaryColor: t.secondaryColor || DEFAULT_MAP_APPEARANCE.secondaryColor,
    pathColor: t.pathColor || t.accentColor || DEFAULT_MAP_APPEARANCE.pathColor,
    borderColor: t.borderColor || t.accentColor || DEFAULT_MAP_APPEARANCE.borderColor,
    medallionColor: t.medallionColor || DEFAULT_MAP_APPEARANCE.medallionColor,
    paperColor:
      t.paperColor ||
      t.backgroundColor ||
      adventure?.mapBackgroundColor ||
      DEFAULT_MAP_APPEARANCE.paperColor,
    backgroundImageUrl:
      t.mapBackgroundImageUrl ?? adventure?.mapBackgroundImageUrl ?? '',
    mobileBackgroundImageUrl: t.mobileBackgroundImageUrl ?? '',
    backgroundOpacity: clamp(t.backgroundOpacity, 0, 100, DEFAULT_MAP_APPEARANCE.backgroundOpacity),
    backgroundPosX: clamp(t.backgroundPosX, 0, 100, DEFAULT_MAP_APPEARANCE.backgroundPosX),
    backgroundPosY: clamp(t.backgroundPosY, 0, 100, DEFAULT_MAP_APPEARANCE.backgroundPosY),
    backgroundScale: clamp(t.backgroundScale, 50, 200, DEFAULT_MAP_APPEARANCE.backgroundScale),
    backgroundMode: t.backgroundMode || DEFAULT_MAP_APPEARANCE.backgroundMode,
    headerIllustration: t.headerIllustration || DEFAULT_MAP_APPEARANCE.headerIllustration,
    headerStampText:
      typeof t.headerStampText === 'string' && t.headerStampText.trim().length > 0
        ? t.headerStampText.trim().toUpperCase().slice(0, 16)
        : DEFAULT_MAP_APPEARANCE.headerStampText,
    destinationStyle: t.destinationStyle || DEFAULT_MAP_APPEARANCE.destinationStyle,
    animationsEnabled: t.animationsEnabled !== false,
    medallionSize: t.medallionSize || DEFAULT_MAP_APPEARANCE.medallionSize,
    verticalSpacing: t.verticalSpacing || DEFAULT_MAP_APPEARANCE.verticalSpacing,
  };
}

export interface AdventureStepStatusEntry {
  step: AdventureStep;
  game: GameItem | null;
  completed: boolean;
  unlock: StepUnlockResult;
}

export type MapNodeKind = 'step' | 'ending';

export type MapNodeVisualState =
  | 'completed'
  | 'current'
  | 'available'
  | 'locked';

export type MapEdgeState =
  | 'taken'
  | 'active'
  | 'available'
  | 'alternative'
  | 'future';

export interface AdventureMapNode {
  key: string; // step.id or `ending:${ending.id}`
  kind: MapNodeKind;
  stepIndex: number; // 0-based index in adventure.steps (-1 for ending node)
  step?: AdventureStep;
  ending?: AdventureEnding;
  endingIndex?: number;
  status?: AdventureStepStatusEntry;
  visualState: MapNodeVisualState;
  isBranchPoint: boolean;
  isFinalStep: boolean;
  isAlternativePath: boolean;
  isOnPlayerRoute: boolean;
  layer: number;
}

export interface AdventureMapEdge {
  id: string;
  fromKey: string;
  toKey: string;
  state: MapEdgeState;
  isBranchEdge: boolean;
  branchId?: string;
  branchLabel?: string;
  isConvergence: boolean;
}

export interface AdventureMapRow {
  rowIndex: number;
  direction: 'ltr' | 'rtl' | 'centered';
  isBranchRow: boolean;
  isEndingRow: boolean;
  nodes: AdventureMapNode[];
}

export interface AdventureProgressMetrics {
  completedCount: number;
  totalSteps: number;
  percent: number;
  hasBranches: boolean;
  hasMultipleEndings: boolean;
  isCompleted: boolean;
}

export interface AdventureMapGraphResult {
  nodes: AdventureMapNode[];
  nodeMap: Map<string, AdventureMapNode>;
  edges: AdventureMapEdge[];
  hasBranches: boolean;
  hasMultipleEndings: boolean;
  activeStepId: string | null;
  lastCompletedStepId: string | null;
  leadingActiveEdgeId: string | null;
  metrics: AdventureProgressMetrics;
}

export interface MeasuredNodePoint {
  cx: number;
  cy: number;
  radius: number;
  topY: number;
  bottomY: number;
  kind: MapNodeKind;
}

export interface GeneratedSvgEdgePath {
  edge: AdventureMapEdge;
  d: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
  control1: { x: number; y: number };
  control2: { x: number; y: number };
}

/**
 * Extracts all outgoing connections from a single step strictly from the real scenario graph:
 * 1. Explicit `branches` (targetStepId / targetEndingId)
 * 2. Explicit `nextStepId`
 * 3. Explicit `endingId`
 * 4. Linear fallback to `steps[index + 1]` when no explicit branches/nextStepId/endingId exist.
 */
function getOutgoingTargetsForStep(
  adventure: AdventureItem,
  step: AdventureStep,
  stepIndex: number,
  stepIdSet: Set<string>,
  endingIdSet: Set<string>
): Array<{
  toKey: string;
  isBranchEdge: boolean;
  branch?: AdventureBranchChoice;
}> {
  const targets: Array<{
    toKey: string;
    isBranchEdge: boolean;
    branch?: AdventureBranchChoice;
  }> = [];
  const seen = new Set<string>();

  const pushTarget = (toKey: string, isBranchEdge: boolean, branch?: AdventureBranchChoice) => {
    const dedup = `${toKey}::${branch?.id || ''}`;
    if (seen.has(dedup)) return;
    seen.add(dedup);
    targets.push({ toKey, isBranchEdge, branch });
  };

  const branches = Array.isArray(step.branches) ? step.branches : [];
  if (branches.length > 0) {
    for (const branch of branches) {
      if (branch.targetStepId && stepIdSet.has(branch.targetStepId) && branch.targetStepId !== step.id) {
        pushTarget(branch.targetStepId, true, branch);
      } else if (branch.targetEndingId && endingIdSet.has(branch.targetEndingId)) {
        pushTarget(`ending:${branch.targetEndingId}`, true, branch);
      }
    }
    return targets;
  }

  if (step.nextStepId && stepIdSet.has(step.nextStepId) && step.nextStepId !== step.id) {
    pushTarget(step.nextStepId, false);
    return targets;
  }

  if (step.endingId && endingIdSet.has(step.endingId)) {
    pushTarget(`ending:${step.endingId}`, false);
    return targets;
  }

  const nextLinear = adventure.steps[stepIndex + 1];
  if (nextLinear && nextLinear.id !== step.id) {
    // Only auto-link to nextLinear if nextLinear isn't exclusively targeted by a branch from an earlier step
    // and this step isn't already an explicit terminal branch leaf.
    const nextIsTargetedByBranch = adventure.steps.some(
      (other) =>
        other.id !== step.id &&
        (other.branches || []).some((b) => b.targetStepId === nextLinear.id)
    );
    const currentIsBranchLeaf = adventure.steps.some((other) =>
      (other.branches || []).some((b) => b.targetStepId === step.id)
    );

    if (!(currentIsBranchLeaf && nextIsTargetedByBranch)) {
      pushTarget(nextLinear.id, false);
    }
  }

  return targets;
}

/**
 * Computes accurate progression metrics for both linear and branching adventures.
 * Alternative unchosen branches are NEVER counted as mandatory missing steps.
 */
export function computeAdventureProgressMetrics(
  adventure: AdventureItem,
  completedStepIds: Set<string>,
  progress?: AdventureProgressEntry | null
): AdventureProgressMetrics {
  const steps = adventure.steps || [];
  const endings = adventure.endings || [];
  const stepIdSet = new Set(steps.map((s) => s.id));
  const endingIdSet = new Set(endings.map((e) => e.id));

  const hasBranches = steps.some((s) => Array.isArray(s.branches) && s.branches.length > 1);
  const hasMultipleEndings =
    endings.length > 1 ||
    steps.reduce((count, s) => {
      const branchEnds = (s.branches || []).filter((b) => Boolean(b.targetEndingId)).length;
      return count + branchEnds + (s.endingId ? 1 : 0);
    }, 0) > 1;

  const totalRawSteps = steps.length;
  const completedCount = steps.filter((s) => completedStepIds.has(s.id)).length;
  const isCompleted = Boolean(progress?.reachedEndingId || progress?.completedAt);

  if (totalRawSteps === 0) {
    return {
      completedCount: 0,
      totalSteps: 0,
      percent: 0,
      hasBranches,
      hasMultipleEndings,
      isCompleted,
    };
  }

  if (!hasBranches) {
    const percent = isCompleted
      ? 100
      : Math.min(100, Math.round((completedCount / totalRawSteps) * 100));
    return {
      completedCount,
      totalSteps: totalRawSteps,
      percent,
      hasBranches: false,
      hasMultipleEndings,
      isCompleted: isCompleted || completedCount >= totalRawSteps,
    };
  }

  // Branching adventure: build adjacency list and estimate route length along player's real path
  const adjacency = new Map<string, string[]>();
  steps.forEach((step, idx) => {
    const out = getOutgoingTargetsForStep(adventure, step, idx, stepIdSet, endingIdSet)
      .map((t) => t.toKey)
      .filter((k) => !k.startsWith('ending:'));
    adjacency.set(step.id, out);
  });

  // Shortest remaining step count from any stepId to a terminal step (cycle-safe memoized DFS)
  const memoRemaining = new Map<string, number>();
  const visiting = new Set<string>();
  const minStepsFrom = (stepId: string): number => {
    if (memoRemaining.has(stepId)) return memoRemaining.get(stepId)!;
    if (visiting.has(stepId)) return 1;
    visiting.add(stepId);
    const nexts = adjacency.get(stepId) || [];
    let best = 1;
    if (nexts.length > 0) {
      let minChild = Infinity;
      for (const nxt of nexts) {
        const val = minStepsFrom(nxt);
        if (val < minChild) minChild = val;
      }
      best = 1 + (Number.isFinite(minChild) ? minChild : 0);
    }
    visiting.delete(stepId);
    memoRemaining.set(stepId, best);
    return best;
  };

  if (isCompleted) {
    const finalTotal = Math.max(1, completedCount);
    return {
      completedCount: finalTotal,
      totalSteps: finalTotal,
      percent: 100,
      hasBranches: true,
      hasMultipleEndings,
      isCompleted: true,
    };
  }

  // Trace from start following chosenBranches / completed steps to find frontier
  const startId = getAdventureStartStepId(adventure);
  const chosenBranches = progress?.chosenBranches || {};
  const visitedRoute = new Set<string>();
  let cursor: string | undefined = startId;
  let frontierStepId: string | undefined = startId;

  while (cursor && !visitedRoute.has(cursor)) {
    visitedRoute.add(cursor);
    const step = steps.find((s) => s.id === cursor);
    if (!step) break;

    if (!completedStepIds.has(step.id)) {
      frontierStepId = step.id;
      break;
    }

    // Advance along chosen branch or completed child
    if (step.branches && step.branches.length > 0) {
      const chosenId = chosenBranches[step.id];
      const chosenObj = chosenId ? step.branches.find((b) => b.id === chosenId) : undefined;
      if (chosenObj?.targetStepId && stepIdSet.has(chosenObj.targetStepId)) {
        cursor = chosenObj.targetStepId;
        frontierStepId = cursor;
        continue;
      }
      if (chosenObj?.targetEndingId) {
        frontierStepId = undefined;
        break;
      }
      const completedChild = step.branches.find(
        (b) => b.targetStepId && completedStepIds.has(b.targetStepId)
      );
      if (completedChild?.targetStepId) {
        cursor = completedChild.targetStepId;
        frontierStepId = cursor;
        continue;
      }
      const firstValidBranch = step.branches.find(
        (b) => b.targetStepId && stepIdSet.has(b.targetStepId)
      );
      frontierStepId = firstValidBranch?.targetStepId;
      break;
    }

    const nexts = adjacency.get(step.id) || [];
    if (nexts.length === 0) {
      frontierStepId = undefined;
      break;
    }
    cursor = nexts[0];
    frontierStepId = cursor;
  }

  const remainingFromFrontier =
    frontierStepId && !completedStepIds.has(frontierStepId)
      ? minStepsFrom(frontierStepId)
      : 0;

  const estimatedTotal = Math.max(
    completedCount,
    Math.min(totalRawSteps, completedCount + remainingFromFrontier)
  );

  const safeTotal = Math.max(1, estimatedTotal);
  const percent = Math.min(100, Math.round((completedCount / safeTotal) * 100));

  return {
    completedCount,
    totalSteps: safeTotal,
    percent,
    hasBranches: true,
    hasMultipleEndings,
    isCompleted: false,
  };
}

/**
 * Builds the complete real-scenario graph (steps + mysterious ending destinations + real edges +
 * topological layers + player route classification).
 */
export function buildAdventureMapGraph(
  adventure: AdventureItem,
  stepStatuses: AdventureStepStatusEntry[],
  progress?: AdventureProgressEntry | null,
  currentStepId?: string
): AdventureMapGraphResult {
  const steps = adventure.steps || [];
  const endings = adventure.endings || [];
  const stepStatusMap = new Map<string, AdventureStepStatusEntry>();
  stepStatuses.forEach((s) => stepStatusMap.set(s.step.id, s));

  const stepIdSet = new Set(steps.map((s) => s.id));
  const endingIdSet = new Set(endings.map((e) => e.id));
  const completedStepIds = new Set(
    stepStatuses.filter((s) => s.completed).map((s) => s.step.id)
  );
  const chosenBranches = progress?.chosenBranches || {};

  // Determine active step (strictly null once the adventure has been completed so alternative branches are never marked as active)
  const isAdventureFinished = Boolean(progress?.reachedEndingId || progress?.completedAt);
  let resolvedActiveStepId: string | null = null;
  if (!isAdventureFinished) {
    if (currentStepId && stepStatusMap.has(currentStepId)) {
      const match = stepStatusMap.get(currentStepId)!;
      if (!match.completed) {
        resolvedActiveStepId = match.step.id;
      }
    }
    if (!resolvedActiveStepId) {
      const firstUnlockedUnfinished = stepStatuses.find(
        (s) => s.unlock.unlocked && !s.completed
      );
      resolvedActiveStepId = firstUnlockedUnfinished?.step.id || null;
    }
  }

  // Decide whether to show explicit mysterious ending destination nodes:
  // Show them whenever there are 2+ endings OR any branch explicitly targets an endingId.
  const referencedEndingIds = new Set<string>();
  steps.forEach((step) => {
    if (step.endingId && endingIdSet.has(step.endingId)) {
      referencedEndingIds.add(step.endingId);
    }
    (step.branches || []).forEach((b) => {
      if (b.targetEndingId && endingIdSet.has(b.targetEndingId)) {
        referencedEndingIds.add(b.targetEndingId);
      }
    });
  });

  const hasExplicitBranchToEnding = steps.some((s) =>
    (s.branches || []).some((b) => Boolean(b.targetEndingId))
  );
  const showEndingDestinationNodes =
    endings.length >= 2 || (hasExplicitBranchToEnding && referencedEndingIds.size > 0);

  const visibleEndings: AdventureEnding[] = showEndingDestinationNodes
    ? endings.filter((e) => referencedEndingIds.size === 0 || referencedEndingIds.has(e.id))
    : [];
  const visibleEndingIdSet = new Set(visibleEndings.map((e) => e.id));

  // Build raw directed edges
  interface RawEdge {
    fromKey: string;
    toKey: string;
    isBranchEdge: boolean;
    branch?: AdventureBranchChoice;
  }
  const rawEdges: RawEdge[] = [];
  const outgoingByKey = new Map<string, RawEdge[]>();
  const incomingCountByKey = new Map<string, number>();

  steps.forEach((step, idx) => {
    const out = getOutgoingTargetsForStep(
      adventure,
      step,
      idx,
      stepIdSet,
      visibleEndingIdSet
    );
    out.forEach((t) => {
      const edge: RawEdge = {
        fromKey: step.id,
        toKey: t.toKey,
        isBranchEdge: t.isBranchEdge,
        branch: t.branch,
      };
      rawEdges.push(edge);
      const list = outgoingByKey.get(step.id) || [];
      list.push(edge);
      outgoingByKey.set(step.id, list);
      incomingCountByKey.set(t.toKey, (incomingCountByKey.get(t.toKey) || 0) + 1);
    });
  });

  // If endings exist and aren't linked by any explicit step edge (rare legacy data), link terminal steps to them
  if (showEndingDestinationNodes && visibleEndings.length > 0) {
    const unlinkedEndings = visibleEndings.filter(
      (e) => !incomingCountByKey.get(`ending:${e.id}`)
    );
    if (unlinkedEndings.length > 0 && steps.length > 0) {
      const terminalSteps = steps.filter((s) => (outgoingByKey.get(s.id) || []).length === 0);
      const sourceStep = terminalSteps[terminalSteps.length - 1] || steps[steps.length - 1];
      unlinkedEndings.forEach((ending) => {
        const edge: RawEdge = {
          fromKey: sourceStep.id,
          toKey: `ending:${ending.id}`,
          isBranchEdge: unlinkedEndings.length > 1,
        };
        rawEdges.push(edge);
        const list = outgoingByKey.get(sourceStep.id) || [];
        list.push(edge);
        outgoingByKey.set(sourceStep.id, list);
        incomingCountByKey.set(edge.toKey, (incomingCountByKey.get(edge.toKey) || 0) + 1);
      });
    }
  }

  // Compute topological layers (longest-path DAG layering from startStepId, cycle-safe)
  const startStepId = getAdventureStartStepId(adventure);
  const layerByKey = new Map<string, number>();
  const allNodeKeys: string[] = [
    ...steps.map((s) => s.id),
    ...visibleEndings.map((e) => `ending:${e.id}`),
  ];

  if (startStepId) {
    layerByKey.set(startStepId, 0);
    // Bellman-Ford style longest path relaxation (capped at N iterations for cycle safety)
    const maxIters = allNodeKeys.length + 2;
    for (let iter = 0; iter < maxIters; iter++) {
      let changed = false;
      for (const edge of rawEdges) {
        const fromLayer = layerByKey.get(edge.fromKey);
        if (fromLayer === undefined) continue;
        const candidate = fromLayer + 1;
        const current = layerByKey.get(edge.toKey);
        if (current === undefined || candidate > current) {
          // Guard against cycles
          if (candidate <= allNodeKeys.length + 1) {
            layerByKey.set(edge.toKey, candidate);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
  }

  // Assign fallback layers for any unreachable step (keeps map 100% complete even on unusual JSONs)
  let maxStepLayer = 0;
  steps.forEach((step, idx) => {
    if (!layerByKey.has(step.id)) {
      layerByKey.set(step.id, idx);
    }
    const l = layerByKey.get(step.id)!;
    if (l > maxStepLayer) maxStepLayer = l;
  });

  // Always align ending destination nodes on the final layer below all steps
  const endingLayer = maxStepLayer + 1;
  visibleEndings.forEach((e) => {
    layerByKey.set(`ending:${e.id}`, endingLayer);
  });

  // Determine which nodes/branches belong to the player's actual chosen route vs bypassed alternatives
  const playerRouteNodes = new Set<string>();
  const bypassedAlternativeNodes = new Set<string>();

  if (startStepId) {
    const queue: string[] = [startStepId];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr)) continue;
      visited.add(curr);
      playerRouteNodes.add(curr);

      const out = outgoingByKey.get(curr) || [];
      if (out.length === 0) continue;

      const chosenBranchId = chosenBranches[curr];
      const hasBranchSplit = out.some((e) => e.isBranchEdge);

      if (hasBranchSplit && chosenBranchId) {
        for (const e of out) {
          if (e.branch?.id === chosenBranchId) {
            queue.push(e.toKey);
          } else {
            bypassedAlternativeNodes.add(e.toKey);
          }
        }
      } else if (hasBranchSplit && completedStepIds.has(curr)) {
        // Player completed the branch step; check if they entered one specific child
        const enteredChildren = out.filter(
          (e) =>
            completedStepIds.has(e.toKey) ||
            e.toKey === resolvedActiveStepId ||
            e.toKey === `ending:${progress?.reachedEndingId || ''}`
        );
        if (enteredChildren.length > 0) {
          for (const e of out) {
            if (enteredChildren.includes(e)) {
              queue.push(e.toKey);
            } else {
              bypassedAlternativeNodes.add(e.toKey);
            }
          }
        } else {
          // Choice not picked yet — both branches remain open on route
          out.forEach((e) => queue.push(e.toKey));
        }
      } else {
        out.forEach((e) => queue.push(e.toKey));
      }
    }
  }

  // Propagate bypassed status to descendants that are NOT on the player's route
  const altQueue = Array.from(bypassedAlternativeNodes);
  while (altQueue.length > 0) {
    const k = altQueue.shift()!;
    if (playerRouteNodes.has(k)) {
      bypassedAlternativeNodes.delete(k);
      continue;
    }
    const out = outgoingByKey.get(k) || [];
    for (const e of out) {
      if (!playerRouteNodes.has(e.toKey) && !bypassedAlternativeNodes.has(e.toKey)) {
        bypassedAlternativeNodes.add(e.toKey);
        altQueue.push(e.toKey);
      }
    }
  }

  // Identify the last completed step (in scenario order / layer order) for the gliding envelope animation
  let lastCompletedStepId: string | null = null;
  let bestCompletedLayer = -1;
  steps.forEach((step) => {
    if (completedStepIds.has(step.id)) {
      const l = layerByKey.get(step.id) ?? 0;
      if (l >= bestCompletedLayer) {
        bestCompletedLayer = l;
        lastCompletedStepId = step.id;
      }
    }
  });

  // Build final AdventureMapNode list
  const nodes: AdventureMapNode[] = [];
  const nodeMap = new Map<string, AdventureMapNode>();

  steps.forEach((step, idx) => {
    const status = stepStatusMap.get(step.id);
    const out = outgoingByKey.get(step.id) || [];
    const isCompleted = Boolean(status?.completed);
    const isCurrent = step.id === resolvedActiveStepId && !isCompleted;
    const isAvailable = Boolean(status?.unlock.unlocked) && !isCompleted && !isCurrent;
    const isBranchPoint =
      (Array.isArray(step.branches) && step.branches.length > 1) ||
      out.filter((e) => e.isBranchEdge).length > 1;
    const isFinalStep =
      Boolean(step.endingId) ||
      (out.length === 0 && !showEndingDestinationNodes) ||
      (!showEndingDestinationNodes && idx === steps.length - 1 && !isBranchPoint);

    let visualState: MapNodeVisualState = 'locked';
    if (isCompleted) visualState = 'completed';
    else if (isCurrent) visualState = 'current';
    else if (isAvailable) visualState = 'available';

    const node: AdventureMapNode = {
      key: step.id,
      kind: 'step',
      stepIndex: idx,
      step,
      status,
      visualState,
      isBranchPoint,
      isFinalStep,
      isAlternativePath: bypassedAlternativeNodes.has(step.id) && !isCompleted && !isCurrent,
      isOnPlayerRoute: playerRouteNodes.has(step.id) || isCompleted || isCurrent,
      layer: layerByKey.get(step.id) ?? idx,
    };
    nodes.push(node);
    nodeMap.set(node.key, node);
  });

  visibleEndings.forEach((ending, idx) => {
    const key = `ending:${ending.id}`;
    const isReached = progress?.reachedEndingId === ending.id;
    const isOtherEndingReached =
      Boolean(progress?.reachedEndingId) && progress?.reachedEndingId !== ending.id;
    const incomingCompleted = rawEdges.some(
      (e) => e.toKey === key && completedStepIds.has(e.fromKey)
    );
    const visualState: MapNodeVisualState = isReached
      ? 'completed'
      : incomingCompleted && !isOtherEndingReached
        ? 'available'
        : 'locked';

    const node: AdventureMapNode = {
      key,
      kind: 'ending',
      stepIndex: -1,
      ending,
      endingIndex: idx,
      visualState,
      isBranchPoint: false,
      isFinalStep: true,
      isAlternativePath:
        (bypassedAlternativeNodes.has(key) || isOtherEndingReached) && !isReached,
      isOnPlayerRoute: playerRouteNodes.has(key) || isReached,
      layer: layerByKey.get(key) ?? endingLayer,
    };
    nodes.push(node);
    nodeMap.set(node.key, node);
  });

  // Classify edges
  let leadingActiveEdgeId: string | null = null;
  const edges: AdventureMapEdge[] = rawEdges.map((raw, idx) => {
    const id = `edge:${raw.fromKey}->${raw.toKey}:${raw.branch?.id || idx}`;
    const fromCompleted = completedStepIds.has(raw.fromKey);
    const fromNode = nodeMap.get(raw.fromKey);
    const toNode = nodeMap.get(raw.toKey);
    const toCompleted = toNode?.visualState === 'completed';
    const toIsCurrent = raw.toKey === resolvedActiveStepId;
    const chosenId = chosenBranches[raw.fromKey];
    const isChosenBranch =
      !raw.isBranchEdge ||
      !chosenId ||
      raw.branch?.id === chosenId;
    const isExplicitlyRejectedBranch =
      raw.isBranchEdge && Boolean(chosenId) && raw.branch?.id !== chosenId;

    let state: MapEdgeState = 'future';
    if (
      isExplicitlyRejectedBranch ||
      fromNode?.isAlternativePath ||
      toNode?.isAlternativePath
    ) {
      state = 'alternative';
    } else if (fromCompleted && toCompleted && isChosenBranch) {
      state = 'taken';
    } else if (fromCompleted && toIsCurrent && isChosenBranch) {
      state = 'active';
      leadingActiveEdgeId = id;
    } else if (
      fromCompleted &&
      toNode &&
      (toNode.visualState === 'available' || toNode.visualState === 'current') &&
      isChosenBranch
    ) {
      state = 'available';
      if (!leadingActiveEdgeId && toNode.visualState === 'current') {
        leadingActiveEdgeId = id;
      }
    }

    return {
      id,
      fromKey: raw.fromKey,
      toKey: raw.toKey,
      state,
      isBranchEdge: raw.isBranchEdge,
      branchId: raw.branch?.id,
      branchLabel: raw.branch?.label,
      isConvergence: (incomingCountByKey.get(raw.toKey) || 0) > 1,
    };
  });

  const metrics = computeAdventureProgressMetrics(adventure, completedStepIds, progress);

  return {
    nodes,
    nodeMap,
    edges,
    hasBranches: metrics.hasBranches,
    hasMultipleEndings: metrics.hasMultipleEndings,
    activeStepId: resolvedActiveStepId,
    lastCompletedStepId,
    leadingActiveEdgeId,
    metrics,
  };
}

/**
 * Splits a linear run of nodes into balanced rows (avoiding lonely 1-node orphans whenever possible)
 * with alternating L->R / R->L serpentine direction.
 */
function chunkLinearRunIntoSerpentineRows(
  run: AdventureMapNode[],
  maxCols: number,
  startRowIndex: number,
  startReversed: boolean
): AdventureMapRow[] {
  const n = run.length;
  if (n === 0) return [];
  if (maxCols <= 1) {
    return run.map((node, i) => ({
      rowIndex: startRowIndex + i,
      direction: 'centered' as const,
      isBranchRow: false,
      isEndingRow: node.kind === 'ending',
      nodes: [node],
    }));
  }

  // Compute balanced row sizes so we never have awkward empty voids
  const rowSizes: number[] = [];
  if (n <= maxCols) {
    rowSizes.push(n);
  } else if (maxCols === 3) {
    if (n === 4) {
      rowSizes.push(2, 2);
    } else if (n === 7) {
      rowSizes.push(3, 2, 2);
    } else {
      let rem = n;
      while (rem > 0) {
        if (rem === 4) {
          rowSizes.push(2, 2);
          rem = 0;
        } else {
          const take = Math.min(3, rem);
          rowSizes.push(take);
          rem -= take;
        }
      }
    }
  } else if (maxCols === 2) {
    let rem = n;
    while (rem > 0) {
      const take = Math.min(2, rem);
      rowSizes.push(take);
      rem -= take;
    }
  } else {
    let rem = n;
    while (rem > 0) {
      const take = Math.min(maxCols, rem);
      rowSizes.push(take);
      rem -= take;
    }
  }

  const rows: AdventureMapRow[] = [];
  let offset = 0;
  rowSizes.forEach((size, rIdx) => {
    const slice = run.slice(offset, offset + size);
    offset += size;
    const reversed = (rIdx % 2 === 1) !== startReversed;
    rows.push({
      rowIndex: startRowIndex + rIdx,
      direction: reversed ? 'rtl' : 'ltr',
      isBranchRow: false,
      isEndingRow: slice.every((node) => node.kind === 'ending'),
      nodes: reversed ? [...slice].reverse() : slice,
    });
  });

  return rows;
}

/**
 * Organizes graph nodes into organic visual rows that adapt automatically to:
 * - Mobile (vertical sinuous path, with compact side-by-side split rows for true branches/endings)
 * - Tablet (2-col serpentine for linear runs + symmetric multi-node layers for branches/convergences)
 * - Desktop (3-col organic serpentine for linear runs + symmetric multi-node layers for branches/convergences)
 */
export function buildAdventureMapRows(
  graph: AdventureMapGraphResult,
  viewport: 'mobile' | 'tablet' | 'desktop'
): AdventureMapRow[] {
  const { nodes } = graph;
  if (nodes.length === 0) return [];

  // Group nodes by topological layer
  const layersMap = new Map<number, AdventureMapNode[]>();
  nodes.forEach((node) => {
    const arr = layersMap.get(node.layer) || [];
    arr.push(node);
    layersMap.set(node.layer, arr);
  });

  const sortedLayerIndices = Array.from(layersMap.keys()).sort((a, b) => a - b);
  // Preserve the vintage illustrated vertical composition (rows of up to 3) across desktop, tablet & mobile!
  const maxLinearCols = 3;

  // Track which single nodes are convergence targets (multiple incoming edges) so they stay centered symmetrically
  const incomingCounts = new Map<string, number>();
  graph.edges.forEach((e) => {
    incomingCounts.set(e.toKey, (incomingCounts.get(e.toKey) || 0) + 1);
  });

  const rows: AdventureMapRow[] = [];
  let linearBuffer: AdventureMapNode[] = [];
  let nextRowIndex = 0;
  let serpentineFlipped = false;

  const flushLinearBuffer = () => {
    if (linearBuffer.length === 0) return;
    const chunked = chunkLinearRunIntoSerpentineRows(
      linearBuffer,
      maxLinearCols,
      nextRowIndex,
      serpentineFlipped
    );
    rows.push(...chunked);
    nextRowIndex += chunked.length;
    if (chunked.length % 2 === 1) {
      serpentineFlipped = !serpentineFlipped;
    }
    linearBuffer = [];
  };

  for (const layerIdx of sortedLayerIndices) {
    const layerNodes = layersMap.get(layerIdx) || [];
    const isEndingLayer = layerNodes.every((n) => n.kind === 'ending');

    if (layerNodes.length === 1 && !isEndingLayer) {
      const onlyNode = layerNodes[0];
      const isConvergenceNode = (incomingCounts.get(onlyNode.key) || 0) > 1;
      if (isConvergenceNode) {
        // Place convergence node centered on its own row so merging paths form a graceful diamond
        flushLinearBuffer();
        rows.push({
          rowIndex: nextRowIndex++,
          direction: 'centered',
          isBranchRow: false,
          isEndingRow: false,
          nodes: [onlyNode],
        });
        serpentineFlipped = false;
      } else {
        linearBuffer.push(onlyNode);
        if (onlyNode.isBranchPoint) {
          flushLinearBuffer();
        }
      }
    } else {
      // Multi-node branch layer or ending destination layer: flush any preceding linear run first
      flushLinearBuffer();
      rows.push({
        rowIndex: nextRowIndex++,
        direction: 'centered',
        isBranchRow: layerNodes.length > 1 && !isEndingLayer,
        isEndingRow: isEndingLayer,
        nodes: layerNodes,
      });
      // Reset serpentine direction cleanly after a symmetric branch/merge block
      serpentineFlipped = false;
    }
  }

  flushLinearBuffer();
  return rows;
}

/**
 * Generates graceful, rim-trimmed cubic Bézier SVG paths strictly in real CSS pixel coordinates.
 * - Starts and ends cleanly at the outer rim of medallions (and top center of final envelopes).
 * - Never draws degenerate zero-height horizontal paths.
 * - Curves naturally around number badges and titles just like the illustrated mockup.
 */
export function buildMeasuredSvgEdgePaths(
  edges: AdventureMapEdge[],
  points: Map<string, MeasuredNodePoint>,
  stageWidth: number,
  viewport: 'mobile' | 'tablet' | 'desktop'
): GeneratedSvgEdgePath[] {
  const results: GeneratedSvgEdgePath[] = [];
  const rimGap = viewport === 'mobile' ? 6 : 8;

  const trimPointAlongVector = (
    originX: number,
    originY: number,
    targetX: number,
    targetY: number,
    dist: number
  ) => {
    const vx = targetX - originX;
    const vy = targetY - originY;
    const len = Math.hypot(vx, vy) || 1;
    const clampedDist = Math.min(dist, len * 0.42);
    return {
      x: originX + (vx / len) * clampedDist,
      y: originY + (vy / len) * clampedDist,
    };
  };

  edges.forEach((edge, idx) => {
    const from = points.get(edge.fromKey);
    const to = points.get(edge.toKey);
    if (!from || !to) return;

    const x1 = from.cx;
    const y1 = from.cy;
    const x2 = to.cx;
    const y2 = to.kind === 'ending' ? to.topY - 6 : to.cy;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    let c1x: number;
    let c1y: number;
    let c2x: number;
    let c2y: number;
    let startPt: { x: number; y: number };
    let endPt: { x: number; y: number };

    if (absDy < 48 && absDx > 36) {
      // Same-row horizontal connection (e.g. 1 -> 2, 2 -> 3, 7 -> 8, 8 -> 9):
      // Gentle vintage sinusoidal wave starting right at the medallion's side rim!
      const dir = dx >= 0 ? 1 : -1;
      startPt = { x: x1 + dir * (from.radius + rimGap), y: y1 };
      endPt = { x: x2 - dir * (to.radius + rimGap), y: y2 };
      const spanX = endPt.x - startPt.x;
      const waveAmp = Math.min(20, Math.max(10, Math.abs(spanX) * 0.16));
      const sign = idx % 2 === 0 ? 1 : -1;
      c1x = startPt.x + spanX * 0.34;
      c1y = startPt.y + sign * waveAmp;
      c2x = startPt.x + spanX * 0.66;
      c2y = endPt.y - sign * waveAmp;
    } else if (to.kind === 'ending') {
      // Fanning curves from final step down to the top center of each vintage wax-sealed envelope!
      const targetX = to.cx;
      const targetY = to.topY - (viewport === 'mobile' ? 7 : 10);

      // Continuous angle along the lower rim so multiple endings fan out without overlapping
      // and avoid colliding with the centered bottom bordeaux number badge (~90 deg).
      const rawDeg = (Math.atan2((targetY - y1) * 1.9, targetX - x1) * 180) / Math.PI;
      let clampedDeg = Math.max(46, Math.min(158, rawDeg));
      if (clampedDeg > 76 && clampedDeg < 106) {
        // Gently shift past the bordeaux number badge while preserving left/right flow
        clampedDeg = dx < -18 ? 114 : 62;
      }
      const exitAngle = (clampedDeg * Math.PI) / 180;
      const startDist = from.radius + rimGap + 3;
      startPt = {
        x: x1 + Math.cos(exitAngle) * startDist,
        y: y1 + Math.sin(exitAngle) * startDist,
      };
      endPt = { x: targetX, y: targetY };

      const fdx = endPt.x - startPt.x;
      const fdy = endPt.y - startPt.y;
      // Add subtle outward bow when curving nearly vertically below the medallion (like 9 -> Destination III)
      const nearVerticalBow = Math.abs(fdx) < 38 ? (clampedDeg < 90 ? 22 : -22) : 0;
      c1x = startPt.x + fdx * 0.36 + nearVerticalBow;
      c1y = startPt.y + Math.max(24, fdy * 0.44);
      c2x = endPt.x - fdx * 0.22 + nearVerticalBow * 0.65;
      c2y = endPt.y - Math.max(24, fdy * 0.48);
    } else if (absDx < 52 && dy > 45) {
      // Serpentine U-turn between end of one row and start of next row:
      // Curves smoothly around the outer side so it never crosses a number badge or title
      const isRightSide = x1 > stageWidth * 0.54;
      const isLeftSide = x1 < stageWidth * 0.46;
      const bow = isRightSide
        ? Math.min(54, Math.max(28, (stageWidth - x1) * 0.48))
        : isLeftSide
          ? -Math.min(54, Math.max(28, x1 * 0.48))
          : idx % 2 === 0
            ? 32
            : -32;

      const rawC1x = x1 + bow;
      const rawC1y = y1 + dy * 0.34;
      const rawC2x = x2 + bow;
      const rawC2y = y2 - dy * 0.34;

      startPt = trimPointAlongVector(x1, y1, rawC1x, rawC1y, from.radius + rimGap);
      endPt = trimPointAlongVector(x2, y2, rawC2x, rawC2y, to.radius + rimGap);
      c1x = rawC1x;
      c1y = rawC1y;
      c2x = rawC2x;
      c2y = rawC2y;
    } else {
      // Sweeping diagonal branch splits, convergences, or post-convergence transitions
      // (e.g. 3 -> 4, 3 -> 5, 4 -> 6, 5 -> 6, 6 -> 7):
      // Use a natural sweeping S-arc that enters/exits cleanly from the side/lower rim
      // (avoiding the bottom bordeaux number badge!).
      const horizontalReach = absDx / Math.max(1, absDy);
      const rawC1x =
        horizontalReach > 1.2
          ? x1 + dx * 0.32
          : x1 + dx * 0.12;
      const rawC1y =
        horizontalReach > 1.2
          ? y1 + dy * 0.42
          : y1 + dy * 0.56;
      const rawC2x =
        horizontalReach > 1.2
          ? x2 - dx * 0.24
          : x2 - dx * 0.12;
      const rawC2y =
        horizontalReach > 1.2
          ? y2 - dy * 0.48
          : y2 - dy * 0.44;

      // Slightly larger clearance if leaving nearly straight downward (past the bottom number badge)
      const exitDownward = Math.abs(rawC1x - x1) < from.radius * 0.42 && rawC1y > y1;
      const startClearance = from.radius + rimGap + (exitDownward ? 11 : 2);

      startPt = trimPointAlongVector(x1, y1, rawC1x, rawC1y, startClearance);
      endPt = trimPointAlongVector(x2, y2, rawC2x, rawC2y, to.radius + rimGap);
      c1x = rawC1x;
      c1y = rawC1y;
      c2x = rawC2x;
      c2y = rawC2y;
    }

    const r = (v: number) => Math.round(v * 10) / 10;
    const d = `M ${r(startPt.x)} ${r(startPt.y)} C ${r(c1x)} ${r(c1y)}, ${r(c2x)} ${r(c2y)}, ${r(endPt.x)} ${r(endPt.y)}`;

    results.push({
      edge,
      d,
      start: startPt,
      end: endPt,
      control1: { x: c1x, y: c1y },
      control2: { x: c2x, y: c2y },
    });
  });

  return results;
}

/**
 * Evaluates a point & tangent angle (degrees) on a cubic Bézier curve at t in [0, 1].
 * Used for animating the gliding postal envelope reliably across all browsers.
 */
export function evaluateCubicBezierPoint(
  path: GeneratedSvgEdgePath,
  t: number
): { x: number; y: number; angleDeg: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  const { start: p0, control1: p1, control2: p2, end: p3 } = path;

  const x = uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x;
  const y = uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y;

  // Derivative for subtle tilt (clamped so envelope never turns upside down!)
  const dx =
    3 * uu * (p1.x - p0.x) +
    6 * u * t * (p2.x - p1.x) +
    3 * tt * (p3.x - p2.x);
  const dy =
    3 * uu * (p1.y - p0.y) +
    6 * u * t * (p2.y - p1.y) +
    3 * tt * (p3.y - p2.y);

  const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Keep tilt subtle (-16..+16 deg) so the tiny envelope always feels charming & upright
  const clampedDeg = Math.max(-16, Math.min(16, rawDeg * 0.22));

  return { x, y, angleDeg: clampedDeg };
}
