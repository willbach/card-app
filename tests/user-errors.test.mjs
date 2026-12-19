import test from 'node:test';
import assert from 'node:assert/strict';
import {ApiError,userMessage,signInMessage} from '../src/lib/userErrors.ts';

test('request messages give a next step and keep status codes internal',()=>{
  for(const [status,match] of [[0,/connection/],[401,/sign in/],[404,/find/],[408,/taking longer/],
    [409,/change/],[413,/smaller/],[429,/wait/],[500,/try again/],[503,/try again/],[599,/try again/]]){
    const error=new ApiError(status);
    assert.equal(error.status,status);
    assert.match(error.message,match);
    assert.doesNotMatch(error.message,/\d{3}|HTTP/);
    error.message='raw diagnostic';
    assert.match(userMessage(error,'fallback'),match);
  }
});

test('unknown errors and provider text never become user messages',()=>{
  const raw='HTTP 503 internal database error';
  for(const value of [raw,Error(raw),{message:raw,status:500},null,undefined]){
    assert.equal(userMessage(value,'fallback'),'fallback');
    assert.doesNotMatch(signInMessage(value,'fallback'),/503|HTTP|database/);
  }
  const provider=code=>({errors:[{code,message:raw,longMessage:raw}]});
  assert.equal(signInMessage(provider('unknown'),'fallback'),'fallback');
  assert.match(signInMessage(provider('form_code_incorrect'),'fallback'),/code didn’t match/);
  assert.match(signInMessage(provider('verification_expired'),'fallback'),/new one/);
  assert.match(signInMessage(provider('too_many_requests'),'fallback'),/wait/);
});
