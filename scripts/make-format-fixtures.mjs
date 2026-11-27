// Writes the format fixtures that alphaTab can make from our own alphaTex (MASTERPLAN P3): `node scripts/make-format-fixtures.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';

const settings = new alphaTab.Settings();
const importer = new alphaTab.importer.AlphaTexImporter();
importer.initFromString(readFileSync('test/fixtures/alphatex/riff.atex', 'utf8'), settings);
const score = importer.readScore();

writeFileSync('test/fixtures/guitarpro/riff.gp', new alphaTab.exporter.Gp7Exporter().export(score, settings));
console.log('test/fixtures/guitarpro/riff.gp');
