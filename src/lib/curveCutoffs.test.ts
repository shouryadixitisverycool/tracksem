import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Course, PastGrades } from './types';
import { LENIENT_CUTOFFS, STRICT_CUTOFFS, curveCutoffs, effectiveProfile, needCutoffs, pastCutoffs } from './curveCutoffs.ts';
import { STANDARD_CURVE_CUTOFFS, percentileToGrade } from './curveGrading.ts';
import { courseCurvedGrade, requiredScoreForPercentile } from './gradeMath.ts';

const percentiles = (cutoffs: readonly { percentile: number }[]) => cutoffs.map((cutoff) => cutoff.percentile);

const shares = (values: number[]): PastGrades => ({
    shares: { A: values[0], 'A-': values[1], B: values[2], 'B-': values[3], C: values[4], 'C-': values[5], D: values[6] },
    source: 'test',
});

test('presets move every cutoff by 0.25 SD', () => {
    assert.deepEqual(percentiles(STANDARD_CURVE_CUTOFFS), [90, 80, 65, 50, 35, 20, 10]);
    assert.deepEqual(percentiles(LENIENT_CUTOFFS), [85, 72, 55, 40, 26, 14, 6]);
    assert.deepEqual(percentiles(STRICT_CUTOFFS), [94, 86, 74, 60, 45, 28, 15]);
});

test('percentileToGrade uses the given cutoffs', () => {
    assert.equal(percentileToGrade(78), 'B');
    assert.equal(percentileToGrade(78, LENIENT_CUTOFFS), 'A-');
    assert.equal(percentileToGrade(78, STRICT_CUTOFFS), 'B');
    assert.equal(percentileToGrade(5, LENIENT_CUTOFFS), 'F');
    assert.equal(percentileToGrade(6, LENIENT_CUTOFFS), 'D');
});

test('past distribution sets cutoffs from cumulative shares', () => {
    const { cutoffs, clamped } = pastCutoffs(shares([12, 13, 15, 15, 15, 12, 9]));
    assert.deepEqual(percentiles(cutoffs), [88, 75, 60, 45, 30, 18, 9]);
    assert.ok(clamped.every((value) => !value));
});

test('past distribution is clamped between lenient and strict', () => {
    // 40% A and nothing else puts every cutoff at P60: A and A- are held at lenient,
    // B and B- can sit at P60, and C down to D are held at strict
    const { cutoffs, raw, clamped } = pastCutoffs(shares([40, 0, 0, 0, 0, 0, 0]));
    assert.ok(raw.every((value) => value === 60));
    assert.deepEqual(percentiles(cutoffs), [85, 72, 60, 60, 45, 28, 15]);
    assert.deepEqual(clamped, [true, true, false, false, true, true, true]);

    const harsh = pastCutoffs(shares([1, 1, 1, 1, 1, 1, 1]));
    assert.deepEqual(percentiles(harsh.cutoffs), percentiles(STRICT_CUTOFFS));
});

test('profile falls back to standard when past data is missing', () => {
    const base = { gradingProfile: 'past' as const, pastGrades: null };
    assert.equal(effectiveProfile(base), 'standard');
    assert.deepEqual(curveCutoffs(base), STANDARD_CURVE_CUTOFFS);
    assert.equal(effectiveProfile({ gradingProfile: null }), 'standard');
    assert.deepEqual(percentiles(needCutoffs({ gradingProfile: 'strict' })), [94, 86, 74, 60, 45]);
});

function course(extra: Partial<Course> = {}): Course {
    return {
        id: 'c',
        name: 'C',
        fullName: 'Course',
        color: '#fff',
        classSize: 200,
        components: [
            { id: 'mid', name: 'Midsem', weight: 50, maxScore: 100, score: 62, classAvg: 50, classStdDev: 15 },
            { id: 'end', name: 'Endsem', weight: 50, maxScore: 100, score: null, classAvg: 50, classStdDev: 15 },
        ],
        ...extra,
    };
}

test('course curved grade is re-lettered by the profile, keeping the standard letter', () => {
    const standard = courseCurvedGrade(course())!;
    const lenient = courseCurvedGrade(course({ gradingProfile: 'lenient' }))!;
    const strict = courseCurvedGrade(course({ gradingProfile: 'strict' }))!;

    // The standing itself doesn't move, only the letter it maps to
    assert.equal(lenient.percentile, standard.percentile);
    assert.equal(standard.letter, percentileToGrade(standard.percentile));
    assert.equal(lenient.letter, percentileToGrade(standard.percentile, LENIENT_CUTOFFS));
    assert.equal(strict.letter, percentileToGrade(standard.percentile, STRICT_CUTOFFS));
    for (const grade of [standard, lenient, strict]) assert.equal(grade.standardLetter, standard.letter);
    assert.notEqual(lenient.letter, standard.letter);

    assert.equal(lenient.projected!.letter, percentileToGrade(lenient.projected!.percentile, LENIENT_CUTOFFS));
});

test('need targets follow the profile: lenient asks for less', () => {
    const lenientCourse = course({ gradingProfile: 'lenient' });
    const standardA = requiredScoreForPercentile(course(), 'end', needCutoffs(course())[0].percentile)!;
    const lenientA = requiredScoreForPercentile(lenientCourse, 'end', needCutoffs(lenientCourse)[0].percentile)!;
    assert.ok(lenientA.score < standardA.score);
});
