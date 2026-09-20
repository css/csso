import { isResettingShorthand } from './propertyFamily.js';

const { hasOwnProperty } = Object.prototype;

export function isEqualSelectors(a, b) {
    let cursor1 = a.head;
    let cursor2 = b.head;

    while (cursor1 !== null && cursor2 !== null && cursor1.data.id === cursor2.data.id) {
        cursor1 = cursor1.next;
        cursor2 = cursor2.next;
    }

    return cursor1 === null && cursor2 === null;
}

export function isEqualDeclarations(a, b) {
    let cursor1 = a.head;
    let cursor2 = b.head;

    while (cursor1 !== null && cursor2 !== null && cursor1.data.id === cursor2.data.id) {
        cursor1 = cursor1.next;
        cursor2 = cursor2.next;
    }

    return cursor1 === null && cursor2 === null;
}

export function compareDeclarations(declarations1, declarations2, canExtract) {
    const result = {
        eq: [],
        ne1: [],
        ne2: [],
        ne2overrided: []
    };

    const fingerprints = Object.create(null);
    const declarations2hash = Object.create(null);
    const extractable = typeof canExtract === 'function' ? canExtract : null;

    for (let cursor = declarations2.head; cursor; cursor = cursor.next)  {
        declarations2hash[cursor.data.id] = true;
    }

    for (let cursor = declarations1.head; cursor; cursor = cursor.next)  {
        const data = cursor.data;
        const allowExtract = extractable === null || extractable(data);

        // Skip fingerprints for declarations we refuse to extract so the
        // matching copy in declarations2 stays a real unique (ne2), not an
        // "overridden" leftover.
        if (data.fingerprint && allowExtract) {
            fingerprints[data.fingerprint] = data.important;
        }

        if (declarations2hash[data.id] && allowExtract) {
            declarations2hash[data.id] = false;
            result.eq.push(data);
        } else {
            result.ne1.push(data);
        }
    }

    for (let cursor = declarations2.head; cursor; cursor = cursor.next)  {
        const data = cursor.data;

        if (declarations2hash[data.id]) {
            // when declarations1 has an overriding declaration, this is not a difference
            // unless no !important is used on prev and !important is used on the following
            if (!hasOwnProperty.call(fingerprints, data.fingerprint) ||
                (!fingerprints[data.fingerprint] && data.important)) {
                result.ne2.push(data);
            }

            result.ne2overrided.push(data);
        }
    }

    return result;
}

function someReset(shorthands, longhand) {
    return shorthands.some((shorthand) => isResettingShorthand(shorthand, longhand));
}

// After compareDeclarations, decide which equal declarations would be unsafe
// to pull into a shared rule given where the leftover uniques will land.
//
// extract-equal, merge up:    shared rule is inserted first → all uniques after
// extract-equal, no merge up: shared rule sits between prev and current
// prev is subset:             eq stays in prev, ne1 stays in current (after)
// current is subset:          ne2 stays in prev (before), eq stays in current
function unsafeToExtract(decl, diff, allowMergeUp) {
    let uniqueBefore = [];
    let uniqueAfter = [];

    if (diff.ne1.length && diff.ne2.length) {
        if (allowMergeUp) {
            uniqueAfter = diff.ne1.concat(diff.ne2overrided);
        } else {
            uniqueBefore = diff.ne2overrided;
            uniqueAfter = diff.ne1;
        }
    } else if (diff.ne1.length) {
        uniqueAfter = diff.ne1;
    } else if (diff.ne2.length) {
        uniqueBefore = diff.ne2;
    }

    // leftover shorthand after this extracted longhand → longhand is wiped
    if (someReset(uniqueAfter, decl)) {
        return true;
    }

    // this extracted shorthand after a leftover longhand → longhand is wiped
    return uniqueBefore.some((unique) => isResettingShorthand(decl, unique));
}

// Keep longhands from being extracted when a leftover shorthand (or `all`)
// would sit on the other side of them and reset the shared atoms.
export function compareDeclarationsSafe(declarations1, declarations2, allowMergeUp) {
    const blockedIds = new Set();

    for (;;) {
        const diff = compareDeclarations(
            declarations1,
            declarations2,
            (data) => !blockedIds.has(data.id)
        );
        let added = false;

        for (const decl of diff.eq) {
            if (!blockedIds.has(decl.id) && unsafeToExtract(decl, diff, allowMergeUp)) {
                blockedIds.add(decl.id);
                added = true;
            }
        }

        if (!added) {
            return diff;
        }
    }
}

export function addSelectors(dest, source) {
    source.forEach((sourceData) => {
        const newStr = sourceData.id;
        let cursor = dest.head;

        while (cursor) {
            const nextStr = cursor.data.id;

            if (nextStr === newStr) {
                return;
            }

            if (nextStr > newStr) {
                break;
            }

            cursor = cursor.next;
        }

        dest.insert(dest.createItem(sourceData), cursor);
    });

    return dest;
}

// check if simpleselectors has no equal specificity and element selector
export function hasSimilarSelectors(selectors1, selectors2) {
    let cursor1 = selectors1.head;

    while (cursor1 !== null) {
        let cursor2 = selectors2.head;

        while (cursor2 !== null) {
            if (cursor1.data.compareMarker === cursor2.data.compareMarker) {
                return true;
            }

            cursor2 = cursor2.next;
        }

        cursor1 = cursor1.next;
    }

    return false;
}

// test node can't to be skipped
export function unsafeToSkipNode(node) {
    switch (node.type) {
        case 'Rule':
            // unsafe skip ruleset with selector similarities
            return hasSimilarSelectors(node.prelude.children, this);

        case 'Atrule':
            // can skip at-rules with blocks
            if (node.block) {
                // unsafe skip at-rule if block contains something unsafe to skip
                return node.block.children.some(unsafeToSkipNode, this);
            }
            break;

        case 'Declaration':
            return false;
    }

    // unsafe by default
    return true;
}
