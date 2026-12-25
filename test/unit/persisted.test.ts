import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { persisted } from '@/shared/persisted';

const store = (stored: string) => ({ get: vi.fn(async () => stored as never), set: vi.fn(async () => {}) });

describe('a ref that is remembered', () => {
  it('takes the stored value and saves later changes', async () => {
    const storage = store('flac');
    const format = persisted(storage, 'format', 'wav');
    await format.loaded;
    expect(format.value).toBe('flac');
    format.value = 'mp3';
    await nextTick();
    expect(storage.set).toHaveBeenLastCalledWith('format', 'mp3');
  });

  it('keeps and saves what was chosen before the stored value came', async () => {
    const storage = store('flac');
    const format = persisted(storage, 'format', 'wav');
    format.value = 'mp3';
    await format.loaded;
    expect(format.value).toBe('mp3');
    expect(storage.set).toHaveBeenCalledWith('format', 'mp3');
  });
});
