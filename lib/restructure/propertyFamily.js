import { property as resolveProperty } from 'css-tree';

// Shorthand → the longhands it sets (and therefore resets when omitted).
// A leading "-" is treated as a suffix of the shorthand name, matching the
// historical property-family map on the unfinished `property-family` branch.
// Two properties overlap when their expanded atomic longhands intersect.
const SHORTHANDS = {
    // CSS 2.1
    'list-style': ['-type', '-position', '-image'],
    'margin': ['-top', '-right', '-bottom', '-left'],
    'padding': ['-top', '-right', '-bottom', '-left'],
    'outline': ['-width', '-style', '-color'],
    'border': ['-width', '-style', '-color', '-image'],
    'border-width': ['border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width'],
    'border-style': ['border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style'],
    'border-color': ['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color'],
    'border-top': ['-width', '-style', '-color'],
    'border-right': ['-width', '-style', '-color'],
    'border-bottom': ['-width', '-style', '-color'],
    'border-left': ['-width', '-style', '-color'],

    // CSS Backgrounds and Borders
    'background': ['-image', '-position', '-size', '-repeat', '-origin', '-clip', '-attachment', '-color'],
    'background-position': ['-x', '-y'],
    'border-radius': ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'],
    'border-image': ['-source', '-slice', '-width', '-outset', '-repeat'],

    // CSS Fonts
    'font': ['-style', '-variant', '-weight', '-stretch', '-size', 'line-height', '-family'],
    'font-variant': ['-ligatures', '-alternates', '-caps', '-numeric', '-east-asian'],

    // CSS Masking
    'mask': ['-image', '-mode', '-position', '-size', '-repeat', '-origin', '-clip', '-composite'],
    'mask-border': ['-source', '-slice', '-width', '-outset', '-repeat', '-mode'],

    // CSS Multi-column
    'columns': ['column-width', 'column-count'],
    'column-rule': ['-width', '-style', '-color'],

    // CSS Text Decoration
    'text-decoration': ['-line', '-style', '-color', '-thickness'],
    'text-emphasis': ['-style', '-color'],

    // CSS Animations / Transitions
    'animation': ['-name', '-duration', '-timing-function', '-delay', '-iteration-count', '-direction', '-fill-mode', '-play-state'],
    'transition': ['-property', '-duration', '-timing-function', '-delay'],

    // CSS Flexible Box / Grid
    'flex': ['-grow', '-shrink', '-basis'],
    'flex-flow': ['-direction', '-wrap'],
    'gap': ['row-gap', 'column-gap'],
    'grid-gap': ['grid-row-gap', 'grid-column-gap'],
    'place-content': ['align-content', 'justify-content'],
    'place-items': ['align-items', 'justify-items'],
    'place-self': ['align-self', 'justify-self'],
    'grid': ['grid-template-rows', 'grid-template-columns', 'grid-template-areas', 'grid-auto-rows', 'grid-auto-columns', 'grid-auto-flow'],
    'grid-template': ['-rows', '-columns', '-areas'],
    'grid-area': ['grid-row-start', 'grid-column-start', 'grid-row-end', 'grid-column-end'],
    'grid-row': ['-start', '-end'],
    'grid-column': ['-start', '-end'],

    // CSS Overflow / Position
    'overflow': ['-x', '-y'],
    'inset': ['top', 'right', 'bottom', 'left'],

    // CSS Logical
    'margin-block': ['-start', '-end'],
    'margin-inline': ['-start', '-end'],
    'padding-block': ['-start', '-end'],
    'padding-inline': ['-start', '-end'],
    'inset-block': ['-start', '-end'],
    'inset-inline': ['-start', '-end'],
    'border-block': ['-width', '-style', '-color'],
    'border-inline': ['-width', '-style', '-color'],
    'border-block-width': ['border-block-start-width', 'border-block-end-width'],
    'border-block-style': ['border-block-start-style', 'border-block-end-style'],
    'border-block-color': ['border-block-start-color', 'border-block-end-color'],
    'border-inline-width': ['border-inline-start-width', 'border-inline-end-width'],
    'border-inline-style': ['border-inline-start-style', 'border-inline-end-style'],
    'border-inline-color': ['border-inline-start-color', 'border-inline-end-color'],
    'border-block-start': ['-width', '-style', '-color'],
    'border-block-end': ['-width', '-style', '-color'],
    'border-inline-start': ['-width', '-style', '-color'],
    'border-inline-end': ['-width', '-style', '-color']
};

// `all` resets every property except these (CSS Cascading).
const ALL_EXEMPT = new Set(['unicode-bidi', 'direction']);

const atomCache = new Map();

function resolveChild(parent, child) {
    // "-size" → "background-size"; leave full names and custom props alone
    if (child.charCodeAt(0) === 45 && child.charCodeAt(1) !== 45) {
        return parent + child;
    }

    return child;
}

function computeAtoms(basename, seen) {
    if (seen.has(basename)) {
        return [];
    }

    seen.add(basename);

    const children = SHORTHANDS[basename];

    if (!children) {
        return [basename];
    }

    const atoms = [];

    for (const child of children) {
        atoms.push(...computeAtoms(resolveChild(basename, child), seen));
    }

    return atoms;
}

function getAtoms(basename) {
    let atoms = atomCache.get(basename);

    if (!atoms) {
        atoms = computeAtoms(basename, new Set());
        atomCache.set(basename, atoms);
    }

    return atoms;
}

function atomsIntersect(a, b) {
    if (a === b) {
        return true;
    }

    const atomsA = getAtoms(a);
    const atomsB = getAtoms(b);
    const setA = atomsA.length >= atomsB.length ? new Set(atomsA) : new Set(atomsB);
    const other = atomsA.length >= atomsB.length ? atomsB : atomsA;

    return other.some((atom) => setA.has(atom));
}

export function propertiesOverlap(propertyA, propertyB) {
    const a = resolveProperty(propertyA);
    const b = resolveProperty(propertyB);

    if (a.custom || b.custom) {
        return a.custom && b.custom && a.name === b.name;
    }

    if (a.basename === 'all' || b.basename === 'all') {
        const other = a.basename === 'all' ? b.basename : a.basename;

        return other === 'all' || !ALL_EXEMPT.has(other);
    }

    return atomsIntersect(a.basename, b.basename);
}

// True when `shorthandDecl` sets every atom of `longhandDecl`, so placing
// the shorthand later would reset the longhand. Different !important flags
// make cascade order irrelevant, so those pairs are not treated as unsafe.
export function isResettingShorthand(shorthandDecl, longhandDecl) {
    if (Boolean(shorthandDecl.important) !== Boolean(longhandDecl.important)) {
        return false;
    }

    const shorthand = resolveProperty(shorthandDecl.property);
    const longhand = resolveProperty(longhandDecl.property);

    if (shorthand.custom || longhand.custom) {
        return false;
    }

    if (shorthand.basename === 'all') {
        return longhand.basename !== 'all' && !ALL_EXEMPT.has(longhand.basename);
    }

    if (shorthand.basename === longhand.basename) {
        return false;
    }

    if (!atomsIntersect(shorthand.basename, longhand.basename)) {
        return false;
    }

    const shorthandAtoms = new Set(getAtoms(shorthand.basename));

    return getAtoms(longhand.basename).every((atom) => shorthandAtoms.has(atom));
}
