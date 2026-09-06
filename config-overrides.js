const path = require('path');

module.exports = {
  paths: function (paths) {
    paths.appSrc = path.resolve(__dirname, 'source');
    paths.appIndexJs = path.resolve(__dirname, 'source/index.js');
    return paths;
  },
};
