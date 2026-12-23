import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildWholeLineBackgroundCss, buildWholeLineGradient } from '../../gradient';

describe('whole-line gradient builder', () => {
  const colors = ['c0', 'c1'];

  it('builds crisp vertical lines in light mode', () => {
    const gradient = buildWholeLineGradient({
      depth: 3,
      tabSize: 4,
      colors,
      indicatorStyle: 'light',
      lineWidth: 1,
      letterSpacing: 0,
    });
    assert.equal(
      gradient,
      'linear-gradient(to right, ' +
        'c0 0, c0 1px, transparent 1px, ' +
        'transparent 4ch, c1 4ch, c1 calc(4ch + 1px), transparent calc(4ch + 1px), ' +
        'transparent 8ch, c0 8ch, c0 calc(8ch + 1px), transparent calc(8ch + 1px))'
    );
  });

  it('builds full-tab bands in classic mode', () => {
    const gradient = buildWholeLineGradient({
      depth: 2,
      tabSize: 2,
      colors,
      indicatorStyle: 'classic',
      lineWidth: 1,
      letterSpacing: 0,
    });
    assert.equal(
      gradient,
      'linear-gradient(to right, c0 0, c0 2ch, c1 2ch, c1 4ch, transparent 4ch)'
    );
  });

  it('accounts for non-zero editor.letterSpacing', () => {
    const gradient = buildWholeLineGradient({
      depth: 2,
      tabSize: 4,
      colors,
      indicatorStyle: 'light',
      lineWidth: 2,
      letterSpacing: 0.5,
    });
    assert.equal(
      gradient,
      'linear-gradient(to right, ' +
        'c0 0, c0 2px, transparent 2px, ' +
        'transparent calc(4ch + 2px), c1 calc(4ch + 2px), c1 calc(4ch + 4px), transparent calc(4ch + 4px))'
    );
  });

  it('wraps gradient in valid VS Code backgroundColor CSS', () => {
    const css = buildWholeLineBackgroundCss({
      depth: 1,
      tabSize: 4,
      colors,
      indicatorStyle: 'light',
      lineWidth: 1,
      letterSpacing: 0,
    });
    assert.equal(
      css,
      'transparent; background-image: linear-gradient(to right, c0 0, c0 1px, transparent 1px); background-repeat: no-repeat'
    );
  });

  it('appends light-mode error tail stop at depth * tabSize (including depth 0)', () => {
    const depth1 = buildWholeLineGradient({
      depth: 1,
      tabSize: 4,
      colors,
      indicatorStyle: 'light',
      lineWidth: 1,
      letterSpacing: 0,
      errorTailColor: 'err',
    });
    assert.equal(
      depth1,
      'linear-gradient(to right, c0 0, c0 1px, transparent 1px, transparent 4ch, err 4ch, err calc(4ch + 1px), transparent calc(4ch + 1px))'
    );

    const depth0 = buildWholeLineGradient({
      depth: 0,
      tabSize: 4,
      colors,
      indicatorStyle: 'light',
      lineWidth: 1,
      letterSpacing: 0,
      errorTailColor: 'err',
    });
    assert.equal(
      depth0,
      'linear-gradient(to right, err 0, err 1px, transparent 1px)'
    );
  });
});
