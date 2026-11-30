import { describe, expect, it } from 'vitest';
import { createTaktilo, POSES } from '@/plugins/builtin/avatar-guide/figure';

describe('Taktilo', () => {
  it('is built from shapes, smiles at rest and eases into a pose instead of jumping', () => {
    const taktilo = createTaktilo();
    const part = (name: string) => taktilo.object.getObjectByName(name)!;
    expect(taktilo.pose).toBe('idle');
    expect(part('smile').visible).toBe(true);

    taktilo.setPose('cheering');
    taktilo.update(0.05);
    const halfway = part('armRight').rotation.z;
    expect(halfway).toBeGreaterThan(0.35);
    expect(halfway).toBeLessThan(2.6);
    taktilo.update(2);
    expect(part('armRight').rotation.z).toBeCloseTo(2.6, 1);
    expect(part('armLeft').rotation.z).toBeCloseTo(-2.6, 1);
    // cheering: the mouth stays open
    expect(part('mouth').visible).toBe(true);
    expect(part('smile').visible).toBe(false);
    taktilo.dispose();
  });

  it('knows every pose and survives each of them', () => {
    const taktilo = createTaktilo();
    for (const pose of POSES) {
      taktilo.setPose(pose);
      taktilo.update(1);
      expect(taktilo.pose).toBe(pose);
    }
    expect(() => taktilo.dispose()).not.toThrow();
  });

  it('opens his mouth with each spoken word and closes it after (lip sync)', () => {
    const taktilo = createTaktilo();
    const mouth = taktilo.object.getObjectByName('mouth')!;
    taktilo.setPose('talking');
    taktilo.update(2);
    taktilo.word();
    taktilo.update(0.01);
    const wide = mouth.scale.y;
    taktilo.update(0.3);
    expect(mouth.scale.y).toBeLessThan(wide * 0.4);
    taktilo.word();
    taktilo.update(0.01);
    expect(mouth.scale.y).toBeCloseTo(wide, 1);
    taktilo.dispose();
  });
});
