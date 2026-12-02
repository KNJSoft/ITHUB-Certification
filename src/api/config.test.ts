import test from 'node:test';
import assert from 'node:assert/strict';
import { getBackendOrigin, resolveMediaUrl } from './config';

test('getBackendOrigin extracts origin from API base URL', () => {
  assert.equal(getBackendOrigin('https://hubit.pythonanywhere.com/api/'), 'https://hubit.pythonanywhere.com');
  assert.equal(getBackendOrigin('http://localhost:8000/api/'), 'http://localhost:8000');
});

test('resolveMediaUrl handles empty, relative, media-less, and http URLs safely', () => {
  assert.equal(resolveMediaUrl(null, null, 'https://hubit.pythonanywhere.com/api/'), null);
  assert.equal(
    resolveMediaUrl('/media/profile_images/avatar.jpg', null, 'https://hubit.pythonanywhere.com/api/'),
    'https://hubit.pythonanywhere.com/media/profile_images/avatar.jpg',
  );
  assert.equal(
    resolveMediaUrl(null, 'profile_images/avatar.jpg', 'https://hubit.pythonanywhere.com/api/'),
    'https://hubit.pythonanywhere.com/media/profile_images/avatar.jpg',
  );
  assert.equal(
    resolveMediaUrl('http://hubit.pythonanywhere.com/media/profile_images/avatar.jpg', null, 'https://hubit.pythonanywhere.com/api/'),
    'https://hubit.pythonanywhere.com/media/profile_images/avatar.jpg',
  );
  assert.equal(
    resolveMediaUrl('http://localhost:8000/media/profile_images/avatar.jpg', null, 'http://localhost:8000/api/'),
    'http://localhost:8000/media/profile_images/avatar.jpg',
  );
  assert.equal(
    resolveMediaUrl('data:image/png;base64,AAA', null),
    'data:image/png;base64,AAA',
  );
});
