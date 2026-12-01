/**
 * Normalizes scores for styling colors
 */
export function getScoreColorClass(score: number): 'green' | 'yellow' | 'red' {
  if (score >= 90) return 'green';
  if (score >= 50) return 'yellow';
  return 'red';
}

/**
 * Normalizes scores for main health badge
 */
export function getHealthStatusClass(score: number): 'healthy' | 'warning' | 'danger' {
  if (score >= 80) return 'healthy';
  if (score >= 50) return 'warning';
  return 'danger';
}
