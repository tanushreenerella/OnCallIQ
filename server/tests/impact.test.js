const { affectedServices } = require('../src/engine/impact');

test('walks dependents through a chain and terminates on a cycle', () => {
  const chain = [
    { id: 'db', dependsOn: [] },
    { id: 'payments', dependsOn: ['db'] },
    { id: 'checkout', dependsOn: ['payments'] },
    { id: 'auth', dependsOn: [] },
  ];
  expect(affectedServices('db', chain)).toEqual(['payments', 'checkout']);
  expect(affectedServices('checkout', chain)).toEqual([]);

  const cycle = [
    { id: 'a', dependsOn: ['c'] },
    { id: 'b', dependsOn: ['a'] },
    { id: 'c', dependsOn: ['b'] },
  ];
  expect(affectedServices('a', cycle)).toEqual(['b', 'c']);
});
