import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',workers:1,retries:0,reporter:'list',updateSnapshots:'none',
 snapshotPathTemplate:'{testDir}/../../examples/screenshots/{projectName}/{arg}{ext}',
 expect:{toHaveScreenshot:{maxDiffPixels:0,threshold:0,animations:'disabled',caret:'hide',scale:'css'}},
 use:{browserName:'chromium',locale:'en-US',timezoneId:'UTC',colorScheme:'light',contextOptions:{reducedMotion:'reduce'},deviceScaleFactor:1,offline:true},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'narrow',use:{viewport:{width:390,height:844}}}]
});
