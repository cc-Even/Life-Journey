const express = require('express');
const path = require('node:path');

const app = express();
app.disable('x-powered-by');
if (process.env.DYNO) {
  // Heroku appends the connecting peer. Trust one more hop only for Cloudflare.
  // https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6
  const isCloudflare = require('proxy-addr').compile([
    '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22',
    '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20',
    '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13',
    '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22', '2400:cb00::/32',
    '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
    '2a06:98c0::/29', '2c0f:f248::/32'
  ]);
  app.set('trust proxy', (address, hop) => hop === 0 || (hop === 1 && isCloudflare(address)));
  app.use((req, res, next) => {
    if (req.secure) return next();
    res.redirect(308, 'https://aiov.tech' + req.originalUrl);
  });
}
app.use('/api/journal', require('./journal'));
app.use(require('compression')({ threshold: 512 }));
app.use(express.static(path.join(__dirname, 'dist'), {
  setHeaders(res, file) {
    const versioned = /\.[a-f0-9]{12}\.[^.]+$/.test(file);
    res.set('Cache-Control', versioned ? 'public, max-age=31536000, immutable' : 'no-cache');
  }
}));
app.use(express.static(path.join(__dirname, 'atlas')));
app.listen(process.env.PORT || 3000, '0.0.0.0');
