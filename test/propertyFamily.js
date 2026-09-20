import { strictEqual } from 'assert';
import { propertiesOverlap, isResettingShorthand } from '../lib/restructure/propertyFamily.js';

function decl(property, important) {
    return { property, important: Boolean(important) };
}

describe('propertyFamily', () => {
    describe('propertiesOverlap()', () => {
        it('matches a shorthand with the longhands it resets', () => {
            strictEqual(propertiesOverlap('background', 'background-size'), true);
            strictEqual(propertiesOverlap('background-size', 'background'), true);
            strictEqual(propertiesOverlap('border', 'border-bottom'), true);
            strictEqual(propertiesOverlap('font', 'line-height'), true);
            strictEqual(propertiesOverlap('transition', 'transition-property'), true);
        });

        it('does not match unrelated or sibling longhands', () => {
            strictEqual(propertiesOverlap('background-size', 'color'), false);
            strictEqual(propertiesOverlap('overflow', 'overflow-wrap'), false);
            strictEqual(propertiesOverlap('flex', 'flex-direction'), false);
            strictEqual(propertiesOverlap('border', 'border-radius'), false);
        });

        it('treats all as overlapping everything except unicode-bidi/direction', () => {
            strictEqual(propertiesOverlap('all', 'color'), true);
            strictEqual(propertiesOverlap('all', 'background-size'), true);
            strictEqual(propertiesOverlap('all', 'direction'), false);
            strictEqual(propertiesOverlap('all', 'unicode-bidi'), false);
            strictEqual(propertiesOverlap('all', '--foo'), false);
        });
    });

    describe('isResettingShorthand()', () => {
        it('detects when a shorthand would reset a longhand', () => {
            strictEqual(isResettingShorthand(decl('background'), decl('background-size')), true);
            strictEqual(isResettingShorthand(decl('background-size'), decl('background')), false);
            strictEqual(isResettingShorthand(decl('border'), decl('border-bottom')), true);
            strictEqual(isResettingShorthand(decl('border-bottom'), decl('border')), false);
            strictEqual(isResettingShorthand(decl('all'), decl('color')), true);
            strictEqual(isResettingShorthand(decl('color'), decl('all')), false);
        });

        it('ignores pairs whose !important flags differ', () => {
            strictEqual(isResettingShorthand(decl('background'), decl('background-size', true)), false);
            strictEqual(isResettingShorthand(decl('background', true), decl('background-size')), false);
        });
    });
});
