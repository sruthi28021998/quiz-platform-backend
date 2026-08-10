require('dotenv').config();
const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Quiz Platform API listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});