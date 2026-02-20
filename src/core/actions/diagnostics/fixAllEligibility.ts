import { PatchPlan } from '../../patch/patchTypes';

export function isEligibleFixPlan(plan: PatchPlan): boolean {
  return plan.actions.some((action) => action.confidence >= 0.7 && (action.tier === 'A' || action.tier === 'B'));
}
