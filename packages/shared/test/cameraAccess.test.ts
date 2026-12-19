import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraAvailable } from '../src/ui/hooks/useCameraAccess.ts';

test('camera buttons need getUserMedia, a secure context and a video input (#260, #346)', () => {
  const api = { getUserMedia: true, secure: true };
  assert.equal(cameraAvailable(api, [{ kind: 'audioinput' }, { kind: 'videoinput' }]), true);
  assert.equal(cameraAvailable(api, [{ kind: 'audioinput' }]), false);
  assert.equal(cameraAvailable(api, null), false, 'not known yet');
  assert.equal(cameraAvailable({ getUserMedia: true, secure: false }, [{ kind: 'videoinput' }]), false);
  assert.equal(cameraAvailable({ getUserMedia: false, secure: true }, [{ kind: 'videoinput' }]), false);
});
