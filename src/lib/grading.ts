import type { Course } from './types';

/** Absolute letter cutoffs (minimum %), highest first */
export const LETTER_CUTOFFS = [
    { letter: 'A', min: 90 },
    { letter: 'A-', min: 80 },
    { letter: 'B', min: 70 },
    { letter: 'B-', min: 60 },
    { letter: 'C', min: 50 },
    { letter: 'C-', min: 40 },
    { letter: 'D', min: 33 },
] as const;

/** IIIT-H 10-point scale */
export const GRADE_POINTS: Record<string, number> = {
    'A': 10,
    'A-': 9,
    'B': 8,
    'B-': 7,
    'C': 6,
    'C-': 5,
    'D': 4,
    'F': 0,
};

export const LETTERS = Object.keys(GRADE_POINTS);

export type LetterCutoff = { letter: (typeof LETTER_CUTOFFS)[number]['letter']; min: number };

/** The course's % cutoffs: the professor's posted ones when entered, else the default scale */
export function letterCutoffs(course?: Pick<Course, 'markCutoffs'> | null): readonly LetterCutoff[] {
    const posted = course?.markCutoffs?.cutoffs;
    if (!posted) return LETTER_CUTOFFS;
    return LETTER_CUTOFFS.map(({ letter, min }) => ({ letter, min: posted[letter] ?? min }));
}

/** Letter grade scale: A, A-, B, B-, C, C-, D, F */
export function getLetterGrade(grade: number | null, cutoffs: readonly LetterCutoff[] = LETTER_CUTOFFS): string {
    if (grade === null) return '—';
    return cutoffs.find((cutoff) => grade >= cutoff.min)?.letter ?? 'F';
}

const LETTER_COLORS: Record<string, string> = {
    'A': 'var(--grade-a)',
    'A-': 'var(--grade-a-minus)',
    'B': 'var(--grade-b)',
    'B-': 'var(--grade-b-minus)',
    'C': 'var(--grade-c)',
    'C-': 'var(--grade-c-minus)',
    'D': 'var(--grade-d)',
    'F': 'var(--grade-f)',
};

/** Color for a letter, the same tiers as getGradeColor */
export function getLetterColor(letter: string | null): string {
    return (letter && LETTER_COLORS[letter]) || 'var(--grade-none)';
}

/** Color for a course %, following the letter it earns under the given cutoffs */
export function courseGradeColor(grade: number | null, cutoffs: readonly LetterCutoff[] = LETTER_CUTOFFS): string {
    return grade === null ? getLetterColor(null) : getLetterColor(getLetterGrade(grade, cutoffs));
}

/** Color for the grade tier */
export function getGradeColor(grade: number | null): string {
    if (grade === null) return 'var(--grade-none)';
    if (grade >= 90) return 'var(--grade-a)';
    if (grade >= 80) return 'var(--grade-a-minus)';
    if (grade >= 70) return 'var(--grade-b)';
    if (grade >= 60) return 'var(--grade-b-minus)';
    if (grade >= 50) return 'var(--grade-c)';
    if (grade >= 40) return 'var(--grade-c-minus)';
    if (grade >= 33) return 'var(--grade-d)';
    return 'var(--grade-f)';
}

/** Color for a value on the 10-point GPA scale, using the matching letter tier */
export function getGpaColor(gpa: number | null): string {
    if (gpa === null) return getGradeColor(null);
    const tiers: [number, number][] = [[9.5, 90], [8.5, 80], [7.5, 70], [6.5, 60], [5.5, 50], [4.5, 40], [4, 33]];
    return getGradeColor(tiers.find(([points]) => gpa >= points)?.[1] ?? 0);
}
