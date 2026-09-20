export function hasNoChildren(node) {
    return !node || !node.children || node.children.isEmpty;
}

// css-tree emits a Raw node (no `children` list) when a prelude fails to parse,
// e.g. Media Queries Level 4 nested `not` conditions. A non-empty Raw value is
// still a real prelude and must not be treated as missing (issue #476).
export function isEmptyAtrulePrelude(node) {
    if (!node) {
        return true;
    }

    if (node.type === 'Raw') {
        return !node.value;
    }

    return hasNoChildren(node);
}

export function isNodeChildrenList(node, list) {
    return node !== null && node.children === list;
}
