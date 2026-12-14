const test = require("node:test");
const assert = require("node:assert/strict");
const { webAddress } = require("./validate");

test("only real web pages are accepted", () => {
  assert.equal(webAddress("youtube.com"), "https://youtube.com/");
  assert.equal(webAddress("http://localhost:3000"), "http://localhost:3000/");
  for (const bad of ["", "hello", "file:///C:/Windows", "javascript:alert(1)", "ms-settings:", "two words.com"]) {
    assert.equal(webAddress(bad), null, bad);
  }
});
