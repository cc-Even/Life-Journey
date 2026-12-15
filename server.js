const express = require('express');
const path = require('node:path');

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'atlas')));
app.listen(process.env.PORT || 3000, '0.0.0.0');
