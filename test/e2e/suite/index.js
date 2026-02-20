const path = require('node:path');
const Mocha = require('mocha');

function run() {
  const mocha = new Mocha({ ui: 'bdd', color: true, timeout: 120000 });
  mocha.addFile(path.resolve(__dirname, './smoke.test.js'));
  mocha.addFile(path.resolve(__dirname, './workflows.test.js'));

  return new Promise((resolve, reject) => {
    mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(`${failures} e2e test(s) failed.`));
      } else {
        resolve();
      }
    });
  });
}

module.exports = { run };
