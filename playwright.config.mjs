import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/browser',workers:1,retries:0,reporter:'list',
 use:{browserName:'chromium',locale:'en-US',timezoneId:'UTC',colorScheme:'light',contextOptions:{reducedMotion:'reduce'},deviceScaleFactor:1,offline:true},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'narrow',use:{viewport:{width:390,height:844}}}]
});
