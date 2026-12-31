const assert = require('node:assert/strict');
const test = require('node:test');
const { parsePlainText, normalizeCourses, resolveSlots } = require('../schedule');

test('VTOP theory pair resolves two meetings; NIL course does not consume next row', () => {
  const rows = parsePlainText('BCSE301 Operating Systems D1+TD1 SJT315\nBCSE302 Online Course NIL NIL\nBCSE303 Database Systems E1 PRP137');
  const result = normalizeCourses(rows);
  assert.equal(result.classes.length,3);
  const os = result.classes.filter(x => x.courseCode === 'BCSE301');
  assert.deepEqual(os.map(x=>[x.day,x.start]), [['Monday','10:00'],['Friday','12:00']]);
  assert.equal(result.classes.find(x=>x.courseCode==='BCSE303').venue,'PRP137');
  assert.match(result.warnings.join(' '),/BCSE302/);
});
test('consecutive lab slots collapse into a single occurrence', () => {
  const result = resolveSlots(['L41','L42']);
  assert.deepEqual(result.occurrences,[{day:'Tuesday',start:'17:40',end:'19:20',slot:'L41+L42'}]);
});
test('unknown slot is returned as a warning instead of an invented meeting', () => {
  const result = resolveSlots(['A99']);
  assert.deepEqual(result.occurrences,[]);
  assert.deepEqual(result.unresolvedSlots,['A99']);
});
test('valid course without a venue is flagged for review', () => {
  const result = normalizeCourses([{courseCode:'BCSE301',courseName:'Operating Systems',slots:['D1']}]);
  assert.equal(result.classes[0].status,'needs-review');
  assert.match(result.warnings.join(' '),/venue not detected/);
});
