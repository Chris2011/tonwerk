import { describe, expect, it } from 'vitest';
import { checkedLists, createSetlists, moved } from '@/plugins/builtin/setlists/setlists';

const memory = () => {
  const data = new Map<string, unknown>();
  return {
    get: async <T>(key: string, fallback: T) => (data.has(key) ? (data.get(key) as T) : fallback),
    set: async (key: string, value: unknown) => void data.set(key, value),
    data,
  };
};

describe('setlists', () => {
  it('creates, fills, orders, renames and deletes lists', async () => {
    const store = memory();
    const lists = createSetlists(store);
    await lists.lists.loaded;
    const gig = lists.create('  Friday gig ');
    expect(gig.name).toBe('Friday gig');
    lists.setSongs(gig.id, ['a', 'b', 'c']);
    expect(lists.place(gig.id, 1)).toMatchObject({ index: 1, previous: 'a', next: 'c' });
    expect(lists.place(gig.id, 2)?.next).toBeUndefined();
    expect(lists.place(gig.id, 3)).toBeUndefined();
    lists.rename(gig.id, 'Saturday');
    expect(lists.get(gig.id)?.name).toBe('Saturday');
    expect(() => lists.create('   ')).toThrow(expect.objectContaining({ code: 'setlists.noName' }));
    lists.remove(gig.id);
    expect(lists.lists.value).toEqual([]);
    expect(() => lists.remove(gig.id)).toThrow(expect.objectContaining({ code: 'setlists.missing' }));
  });

  it('moves a song one place and keeps stored lists usable', () => {
    expect(moved(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(checkedLists([{ id: 'x', name: '', songs: ['a', 3] }, { name: 'no id' }, null])).toEqual([{ id: 'x', name: '…', songs: ['a'] }]);
    expect(checkedLists('broken')).toEqual([]);
  });
});
