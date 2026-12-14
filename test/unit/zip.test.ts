import { expect, it } from 'vitest';
import { unzip, zip } from '@/shared/zip';

it('writes files into a ZIP and reads them back, names in UTF-8', async () => {
  const archive = await zip([
    { name: 'song.json', data: new Blob(['{"title":"Grüße"}']) },
    { name: 'audio/a.wav', data: new Blob([new Uint8Array([1, 2, 3, 255])]) },
  ]);
  // the checksum of "123456789" is the usual check value of CRC-32
  const check = await zip([{ name: 'c', data: new Blob(['123456789']) }]);
  expect(new DataView(await check.arrayBuffer()).getUint32(14, true)).toBe(0xcbf43926);
  const files = await unzip(archive);
  expect([...files.keys()]).toEqual(['song.json', 'audio/a.wav']);
  expect(await (await files.get('song.json')!()).text()).toBe('{"title":"Grüße"}');
  expect([...new Uint8Array(await (await files.get('audio/a.wav')!()).arrayBuffer())]).toEqual([1, 2, 3, 255]);
  await expect(unzip(new Blob(['no zip']))).rejects.toThrow('Not a ZIP file');
});
