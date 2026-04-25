import { KeyOptions } from './index.js';

export interface CompareResult {
  arraySize:       number;
  iterations:      number;
  indexTotal_ms:   number;
  stableTotal_ms:  number;
  indexPer_ms:     number;
  stablePer_ms:    number;
  overheadFactor:  string;
  note:            string;
}

export interface BenchmarkRow {
  size:        number;
  strategy:    string;
  ms_per_call: number;
  ops_per_sec: string;
  total_ms:    number;
}

export interface RenderSavingsResult {
  operation:               string;
  listSize:                number;
  changeCount:             number;
  withIndexKeys_rerenders:  number;
  withStableKeys_rerenders: number;
  rerendersSaved:          number;
  improvementPercent:      string;
}

export function compareIndexVsStable(
  arr: unknown[],
  options?: KeyOptions & { iterations?: number }
): CompareResult;

export function benchmarkMap(
  sizes?: number[],
  options?: KeyOptions & { iterations?: number }
): BenchmarkRow[];

export function withKeysBenchmark(
  sizes?: number[],
  options?: KeyOptions & { iterations?: number }
): Omit<BenchmarkRow, 'total_ms'>[];

export function estimateRenderSavings(scenario: {
  listSize:   number;
  operation:  'prepend' | 'append' | 'remove_middle' | 'reorder' | 'replace';
  changeCount?: number;
}): RenderSavingsResult;
