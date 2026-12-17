'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTTV } = require('./harness');

const TTV = loadTTV();
const { encode, decode } = TTV.link;

test('table drill survives a round trip', () => {
  const drill = { mode: 'table', multiball: false, rows: [
    { a: 'VHT aus VH diagonal', b: 'Block in Mitte' },
    { a: 'RHT aus RH in VH', b: '' },
  ] };
  const q = encode(drill);
  assert.match(q, /^a=VHT\+aus\+VH\+diagonal&b=Block\+in\+Mitte&a=/);
  assert.deepEqual(JSON.parse(JSON.stringify(decode('?' + q))), drill);
});

test('trailing empty rows are dropped, empty drill gives no link', () => {
  const q = encode({ mode: 'table', rows: [{ a: 'VHT in RH', b: '' }, { a: '', b: '' }] });
  assert.equal(decode(q).rows.length, 1);
  assert.equal(encode({ mode: 'table', rows: [{ a: ' ', b: '' }] }), '');
  assert.equal(encode({ mode: 'sequence', seqA: '' }), '');
});

test('sequence and multiball', () => {
  const q = encode({ mode: 'sequence', seqA: 'VH Mitte RH', seqB: 'ignored', multiball: true });
  assert.equal(q, 'seq=VH+Mitte+RH&mb=1');
  assert.deepEqual(JSON.parse(JSON.stringify(decode(q))), { mode: 'sequence', seqA: 'VH Mitte RH', seqB: '', multiball: true });
  const t = decode('a=VHT+in+RH&a=RHT+in+VH&mb=1');
  assert.equal(t.multiball, true);
  assert.deepEqual(t.rows.map((r) => r.b), ['', '']);
});

test('links without a drill and oversized links', () => {
  assert.equal(decode(''), null);
  assert.equal(decode('?lang=en'), null);
  const many = Array.from({ length: 15 }, (_, i) => 'a=VHT' + i).join('&');
  assert.equal(decode(many).rows.length, 10);
  assert.equal(decode('a=' + 'x'.repeat(500)).rows[0].a.length, 200);
});

test('every example drill can be shared and drawn from its link', () => {
  TTV.examples.EXAMPLES.forEach((ex) => {
    const d = decode(encode({ mode: 'table', rows: ex.rows, multiball: !!ex.multiball }));
    d.rows.forEach((r) => {
      assert.equal(TTV.notation.validateCell(r.a).valid, true, ex.name + ': ' + r.a);
      if (!d.multiball) assert.equal(TTV.notation.validateCell(r.b).valid, true, ex.name + ': ' + r.b);
    });
  });
});
