// The API sends accounts as a flat list where each row knows its parentId.
// These helpers turn that into a tree, the same way for accounts and report rows.

export type TreeItem = { id: number; parentId: number | null }

export type TreeNode<T extends TreeItem> = { item: T; depth: number; children: TreeNode<T>[] }

/** Builds the tree. Keeps the input order (the API sorts by code). Orphans become roots. */
export function buildTree<T extends TreeItem>(items: readonly T[]): TreeNode<T>[] {
  const nodes = new Map<number, TreeNode<T>>()
  for (const item of items) nodes.set(item.id, { item, depth: 0, children: [] })

  const roots: TreeNode<T>[] = []
  for (const item of items) {
    const node = nodes.get(item.id)!
    const parent = item.parentId === null ? undefined : nodes.get(item.parentId)
    if (parent) parent.children.push(node)
    else roots.push(node)
  }

  const setDepth = (node: TreeNode<T>, depth: number) => {
    node.depth = depth
    for (const child of node.children) setDepth(child, depth + 1)
  }
  for (const root of roots) setDepth(root, 0)
  return roots
}

/** All nodes in display order (parent, then its children), skipping hidden branches. */
export function flattenTree<T extends TreeItem>(
  roots: readonly TreeNode<T>[],
  showChildren: (node: TreeNode<T>) => boolean = () => true,
  include: (node: TreeNode<T>) => boolean = () => true,
): TreeNode<T>[] {
  const result: TreeNode<T>[] = []
  const visit = (node: TreeNode<T>) => {
    if (!include(node)) return
    result.push(node)
    if (showChildren(node)) node.children.forEach(visit)
  }
  roots.forEach(visit)
  return result
}

/** Depth of every item: 0 = top level. For indenting flat lists such as the trial balance. */
export function depthById(items: readonly TreeItem[]): Map<number, number> {
  const parentOf = new Map(items.map((item) => [item.id, item.parentId]))
  const depths = new Map<number, number>()
  const depthOf = (id: number): number => {
    const known = depths.get(id)
    if (known !== undefined) return known
    const parentId = parentOf.get(id)
    const depth = parentId === null || parentId === undefined || !parentOf.has(parentId) ? 0 : depthOf(parentId) + 1
    depths.set(id, depth)
    return depth
  }
  for (const item of items) depthOf(item.id)
  return depths
}

/** Ids of every item that has at least one child. */
export function parentIds(items: readonly TreeItem[]): Set<number> {
  const ids = new Set<number>()
  for (const item of items) if (item.parentId !== null) ids.add(item.parentId)
  return ids
}

/** Ids of an item's ancestors, nearest first. */
export function ancestorIds(items: readonly TreeItem[], id: number): number[] {
  const parentOf = new Map(items.map((item) => [item.id, item.parentId]))
  const result: number[] = []
  let current = parentOf.get(id) ?? null
  while (current !== null && !result.includes(current)) {
    result.push(current)
    current = parentOf.get(current) ?? null
  }
  return result
}

/** For search: the matching items plus all their ancestors, so matches keep their place in the tree. */
export function matchesWithAncestors<T extends TreeItem>(items: readonly T[], matches: (item: T) => boolean): Set<number> {
  const shown = new Set<number>()
  for (const item of items) {
    if (!matches(item)) continue
    shown.add(item.id)
    for (const ancestor of ancestorIds(items, item.id)) shown.add(ancestor)
  }
  return shown
}
