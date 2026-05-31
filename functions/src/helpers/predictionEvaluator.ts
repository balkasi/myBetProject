import { PredictionType, MatchResult } from '../types';

// Tahmin türüne ve maç sonucuna göre kazanıp kazanmadığını döner
export function evaluatePrediction(
  predictionType: PredictionType,
  result: MatchResult
): boolean {
  const { ms, kg, total } = result;

  switch (predictionType) {
    case 'ms1':  return ms === '1';
    case 'msX':  return ms === 'X';
    case 'ms2':  return ms === '2';
    case 'kgVar': return kg === true;
    case 'kgYok': return kg === false;
    case 'alt25': return total !== null && total < 2.5;
    case 'ust25': return total !== null && total > 2.5;
    default:      return false;
  }
}

// API skoru → MatchResult dönüştürücü
export function buildMatchResult(
  homeGoals: number | null,
  awayGoals: number | null
): MatchResult | null {
  if (homeGoals === null || awayGoals === null) return null;

  const total = homeGoals + awayGoals;
  const ms = homeGoals > awayGoals ? '1' : homeGoals < awayGoals ? '2' : 'X';
  const kg = homeGoals > 0 && awayGoals > 0;

  return { ms, kg, total };
}
