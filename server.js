const express = require('express');
const path = require('node:path');

const app = express();
app.disable('x-powered-by');
if (process.env.DYNO) {
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    if (req.secure) return next();
    res.redirect(308, 'https://aiov.tech' + req.originalUrl);
  });
}
app.use('/api/journal', require('./journal'));
app.use(express.static(path.join(__dirname, 'atlas')));
app.listen(process.env.PORT || 3000, '0.0.0.0');
