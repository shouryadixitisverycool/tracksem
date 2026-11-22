import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LETTER_CUTOFFS, courseGradeColor, getLetterColor, getLetterGrade, letterCutoffs } from './grading.ts';

const posted = {
    cutoffs: { A: 78, 'A-': 70, B: 62, 'B-': 51, C: 42, 'C-': 32, D: 24 },
    source: 'Moodle forum',
};

test('letterCutoffs falls back to the default scale', () => {
    assert.deepEqual(letterCutoffs(null), LETTER_CUTOFFS);
    assert.deepEqual(letterCutoffs({ markCutoffs: null }), LETTER_CUTOFFS);
});

test("professor's cutoffs replace the default scale", () => {
    const cutoffs = letterCutoffs({ markCutoffs: posted });
    assert.deepEqual(cutoffs.map((c) => c.min), [78, 70, 62, 51, 42, 32, 24]);
    assert.equal(getLetterGrade(74.2), 'B');
    assert.equal(getLetterGrade(74.2, cutoffs), 'A-');
    assert.equal(getLetterGrade(78, cutoffs), 'A');
    assert.equal(getLetterGrade(23.9, cutoffs), 'F');
    assert.equal(getLetterGrade(null, cutoffs), '—');
});

test('course grade color follows the letter, not the raw %', () => {
    const cutoffs = letterCutoffs({ markCutoffs: posted });
    assert.equal(courseGradeColor(80, cutoffs), getLetterColor('A'));
    assert.equal(courseGradeColor(80), getLetterColor('A-'));
    assert.equal(courseGradeColor(null), getLetterColor(null));
});
