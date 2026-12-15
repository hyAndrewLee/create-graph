import {test as base} from '@playwright/test';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from '../../scripts/build.mjs';

export {expect} from '@playwright/test';

export const test = base.extend({
  exampleUrl: [async ({}, use) => {
    const directory = await mkdtemp(join(tmpdir(), 'create-graph-browser-'));
    try {
      const output = join(directory, 'index.html');
      await writeFile(output, await build());
      await use(pathToFileURL(output).href);
    } finally {
      await rm(directory, {recursive: true, force: true});
    }
  }, {scope: 'worker'}],
});
