// Amizade online: código pessoal, normalização e lista salva no aparelho.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFriend,
  friendRequestText,
  getMyFriendCode,
  isFriend,
  loadFriends,
  normalizeFriendCode,
  removeFriend,
  resetFriendsForTest
} from '../src/friends.js';

test('código pessoal é gerado uma vez e mantido', () => {
  resetFriendsForTest();
  const code = getMyFriendCode();
  assert.match(code, /^BF-[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(getMyFriendCode(), code); // estável
});

test('normalização aceita várias formas e recusa lixo', () => {
  assert.equal(normalizeFriendCode('bf-abcd23'), 'BF-ABCD23');
  assert.equal(normalizeFriendCode('ABCD23'), 'BF-ABCD23');
  assert.equal(normalizeFriendCode('abcd-23'), 'BF-ABCD23');
  assert.equal(normalizeFriendCode('AB'), null); // curto demais
  assert.equal(normalizeFriendCode('ABCDE1'), null); // 1 não existe no alfabeto
  assert.equal(normalizeFriendCode(''), null);
});

test('adiciona, atualiza nome, confere e remove amigo', () => {
  resetFriendsForTest();
  assert.equal(addFriend({ name: 'Ana', code: 'bf-kk2345' }), true);
  assert.equal(isFriend('BF-KK2345'), true);
  assert.equal(addFriend({ name: 'Ana Maria', code: 'KK2345' }), false); // já era
  assert.equal(loadFriends()[0].name, 'Ana Maria');
  assert.equal(removeFriend('kk2345'), true);
  assert.equal(isFriend('BF-KK2345'), false);
  assert.equal(removeFriend('BF-KK2345'), false);
  assert.equal(addFriend({ name: 'X', code: 'invalido!' }), false);
});

test('texto da notificação cita o remetente', () => {
  assert.equal(friendRequestText('Bem'), 'Bem quer ser seu amigo');
  assert.match(friendRequestText(''), /Alguém/);
});
