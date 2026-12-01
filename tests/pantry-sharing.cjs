const assert = require('node:assert/strict');
const {
  createHarness
} = require('./local-test-harness.cjs');
(async () => {
  let account = 'a',
    calls = [],
    failure = null,
    after = null;
  const code = '12345678-1234-4234-9234-123456789abc';
  let result = {
    members: [{
      id: 'a',
      name: 'Miguel',
      avatarColor: '#168a62'
    }],
    invite: null
  };
  const api = {
    read: async () => {
      after?.();
      return structuredClone(result);
    },
    invite: async () => {
      calls.push('invite');
      if (failure) throw failure;
      return {
        id: 'i',
        shareInvite: code,
        isActive: true,
        createdAt: '2026-12-01T12:00:00',
        expiresAt: '2026-12-02T00:00:00'
      };
    },
    revoke: async () => {
      calls.push('revoke');
      if (failure) throw failure;
    },
    remove: async () => {
      calls.push('remove');
      if (failure) throw failure;
    },
    join: async () => {
      calls.push('join');
      if (failure) throw failure;
      after?.();
      return {
        id: 'p'
      };
    }
  };
  const h = createHarness({
    mocks: {
      'src/services/pantrySharingApi.js': api,
      'src/services/pantryService.js': {
        listPantries: async () => [{
          id: 'p'
        }]
      },
      'src/repositories/sessionRepository.js': {
        getSession: async () => ({
          token: 'token',
          account: {
            id: account
          }
        })
      }
    }
  });
  const sharing = h.load('src/services/pantrySharingService.js');
  assert.equal((await sharing.readSharing('a', 'p')).members[0].name, 'Miguel');
  result.members.push({
    ...result.members[0]
  });
  await assert.rejects(sharing.readSharing('a', 'p'), /INVALID_API_RESPONSE/);
  result.members.pop();
  result.members[0].avatarColor = 'red';
  await assert.rejects(sharing.readSharing('a', 'p'), /INVALID_API_RESPONSE/);
  result.members[0].avatarColor = '#168a62';
  assert.equal((await sharing.createSharingInvite('a', 'p')).shareInvite, code);
  assert.throws(() => sharing.parseInviteCode('https://invalid.example/' + code), /SHARING_INVALID_CODE/);
  assert.equal(sharing.parseInviteCode(' ' + code.toUpperCase() + ' '), code);
  assert.equal((await sharing.joinSharingInvite('a', code)).id, 'p');
  failure = new Error('timeout');
  const before = calls.length;
  await assert.rejects(sharing.createSharingInvite('a', 'p'), /SHARING_OUTCOME_UNKNOWN/);
  assert.equal(calls.length, before + 1, 'no automatic retry');
  failure = null;
  after = () => {
    account = 'b';
  };
  await assert.rejects(sharing.readSharing('a', 'p'), /ACCOUNT_MISMATCH/);
  account = 'a';
  after = null;
  await sharing.removeSharingMember('a', 'p', 'a');
  await sharing.revokeSharingInvite('a', 'p');
  account = 'b';
  const blocked = calls.length;
  await assert.rejects(sharing.createSharingInvite('a', 'p'), /ACCOUNT_MISMATCH/);
  assert.equal(calls.length, blocked);
  console.log('pantry-sharing passed: contracts, IDs/colors, account isolation, invitation parsing, joins, removal, revoke and timeout without retries');
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
