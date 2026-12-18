'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTTV } = require('./harness');

const { normalizeCode, apiBase } = loadTTV().live;

test('live codes are six digits, also said with spaces or dashes', () => {
  assert.equal(normalizeCode('482917'), '482917');
  assert.equal(normalizeCode(' 482 917 '), '482917');
  assert.equal(normalizeCode('482-917'), '482917');
  assert.equal(normalizeCode('48291'), null);
  assert.equal(normalizeCode('48a917'), null);
  assert.equal(normalizeCode(null), null);
});

test('the live API is the hub\'s own; only localhost may point elsewhere', () => {
  assert.equal(apiBase('?live=482917', 'tt.flocksserver.de'), '/mcp/live/');
  assert.equal(apiBase('?live=1&liveapi=https://evil.example/', 'tt.flocksserver.de'), '/mcp/live/');
  assert.equal(apiBase('?liveapi=http://localhost:8080/mcp/live', 'localhost'), 'http://localhost:8080/mcp/live/');
});
