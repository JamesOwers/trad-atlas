const { chromium } = require('playwright');
exports.launch = () =>
  chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' },
  );
exports.base = 'http://127.0.0.1:8080/trad-atlas/';
