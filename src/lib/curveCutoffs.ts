// Per-course curve cutoffs. Users pick how strict the professor is from fixed presets
// (or enter a real past distribution); they never type cutoffs, so the letter can't be dialed in.
import type { Course, GradingProfile, PastGrades } from './types';
import { STANDARD_CURVE_CUTOFFS, inverseNormalCdf, normalCdf, type CurveCutoff } from './curveGrading.ts';

/** How far (in class standard deviations) lenient and strict move every cutoff */
export const PRESET_SHIFT_SD = 0.25;

/** Number of letters (A down to C) the "what do I need" views aim for */
const NEED_TARGETS = 5;

function shifted(sd: number): CurveCutoff[] {
    return STANDARD_CURVE_CUTOFFS.map(({ letter, percentile }) => ({
        letter,
        percentile: Math.round(normalCdf(inverseNormalCdf(percentile / 100) + sd) * 100),
    }));
}

export const LENIENT_CUTOFFS: readonly CurveCutoff[] = shifted(-PRESET_SHIFT_SD);
export const STRICT_CUTOFFS: readonly CurveCutoff[] = shifted(PRESET_SHIFT_SD);

export interface PastCutoffs {
    cutoffs: CurveCutoff[];
    /** Percentile each letter would start at before clamping */
    raw: number[];
    /** Whether each cutoff was pulled back into the lenient–strict range */
    clamped: boolean[];
}

/**
 * Cutoffs implied by a past distribution: if 12% got an A, A starts at P88. Each one is
 * clamped between the lenient and strict presets, so a typo or wishful entry can't go further.
 */
export function pastCutoffs(past: PastGrades): PastCutoffs {
    let above = 0;
    const raw: number[] = [];
    const clamped: boolean[] = [];
    const cutoffs = STANDARD_CURVE_CUTOFFS.map(({ letter }, i) => {
        above += past.shares[letter] ?? 0;
        const percentile = Math.round((100 - above) * 10) / 10;
        const value = Math.min(STRICT_CUTOFFS[i].percentile, Math.max(LENIENT_CUTOFFS[i].percentile, percentile));
        raw.push(percentile);
        clamped.push(value !== percentile);
        return { letter, percentile: value };
    });
    return { cutoffs, raw, clamped };
}

/** The profile actually in effect: 'past' without a distribution falls back to standard */
export function effectiveProfile(course: Pick<Course, 'gradingProfile' | 'pastGrades'>): GradingProfile {
    const profile = course.gradingProfile ?? 'standard';
    return profile === 'past' && !course.pastGrades ? 'standard' : profile;
}

export function cutoffsFor(profile: GradingProfile | null | undefined, past?: PastGrades | null): readonly CurveCutoff[] {
    if (profile === 'lenient') return LENIENT_CUTOFFS;
    if (profile === 'strict') return STRICT_CUTOFFS;
    if (profile === 'past' && past) return pastCutoffs(past).cutoffs;
    return STANDARD_CURVE_CUTOFFS;
}

/** Letter cutoffs for this course's curve, highest first */
export function curveCutoffs(course: Pick<Course, 'gradingProfile' | 'pastGrades'>): readonly CurveCutoff[] {
    return cutoffsFor(course.gradingProfile, course.pastGrades);
}

/** The letters (A down to C) offered as targets in the "what do I need" views */
export function needCutoffs(course: Pick<Course, 'gradingProfile' | 'pastGrades'>): readonly CurveCutoff[] {
    return curveCutoffs(course).slice(0, NEED_TARGETS);
}

export const PROFILE_LABELS: Record<GradingProfile, string> = {
    standard: 'standard',
    lenient: 'lenient prof',
    strict: 'strict prof',
    past: 'past data',
};
