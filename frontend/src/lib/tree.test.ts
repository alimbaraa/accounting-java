import { describe, expect, it } from 'vitest'
import { ancestorIds, buildTree, depthById, flattenTree, matchesWithAncestors, parentIds } from './tree'

const items = [
  { id: 1, parentId: null, code: '1000' },
  { id: 2, parentId: 1, code: '1100' },
  { id: 3, parentId: 2, code: '1110' },
  { id: 4, parentId: 1, code: '1200' },
  { id: 5, parentId: null, code: '2000' },
]

describe('tree helpers', () => {
  it('builds the tree in input order, with depths', () => {
    const rows = flattenTree(buildTree(items)).map((node) => [node.item.code, node.depth])
    expect(rows).toEqual([
      ['1000', 0],
      ['1100', 1],
      ['1110', 2],
      ['1200', 1],
      ['2000', 0],
    ])
  })

  it('skips the children of collapsed rows', () => {
    const rows = flattenTree(buildTree(items), (node) => node.item.id !== 2).map((node) => node.item.code)
    expect(rows).toEqual(['1000', '1100', '1200', '2000'])
  })

  it('treats a row whose parent is missing as a top-level row', () => {
    expect(buildTree([{ id: 9, parentId: 99 }]).map((node) => node.depth)).toEqual([0])
  })

  it('knows ancestors, parents and depths', () => {
    expect(ancestorIds(items, 3)).toEqual([2, 1])
    expect([...parentIds(items)].sort()).toEqual([1, 2])
    expect(depthById(items).get(3)).toBe(2)
  })

  it('keeps the ancestors of search matches, so they stay in place', () => {
    expect([...matchesWithAncestors(items, (item) => item.code === '1110')].sort()).toEqual([1, 2, 3])
  })
})
