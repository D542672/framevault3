import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelDownload,
  clearFinishedDownloads,
  enqueueDownload,
  markDownloadCompleted,
  pauseDownload,
  resumeDownload,
  updateDownloadProgress,
} from './downloadStore';

test('download queue handles enqueue, progress, pause, resume, complete, cancel, and clear', () => {
  let queue = enqueueDownload([], {
    id: 'd1',
    title: 'Clip One',
    sourceWebsite: 'pornhub',
    sourceName: 'Pornhub',
    mediaUrl: 'https://www.pornhub.com/file1.mp4',
    originalPageUrl: 'https://www.pornhub.com/view_video.php?viewkey=1',
    totalBytes: 1000,
  });

  assert.equal(queue.length, 1);
  assert.equal(queue[0].status, 'queued');

  // Duplicate URL should not enqueue twice
  queue = enqueueDownload(queue, {
    id: 'd2',
    title: 'Clip One Dup',
    sourceWebsite: 'pornhub',
    sourceName: 'Pornhub',
    mediaUrl: 'https://www.pornhub.com/file1.mp4',
    originalPageUrl: 'https://www.pornhub.com/view_video.php?viewkey=1',
  });
  assert.equal(queue.length, 1);

  queue = updateDownloadProgress(queue, 'd1', 500, 1000);
  assert.equal(queue[0].status, 'downloading');
  assert.equal(queue[0].progress, 50);

  queue = pauseDownload(queue, 'd1');
  assert.equal(queue[0].status, 'paused');

  queue = resumeDownload(queue, 'd1');
  assert.equal(queue[0].status, 'queued');

  queue = markDownloadCompleted(queue, 'd1', 1000);
  assert.equal(queue[0].status, 'completed');
  assert.equal(queue[0].progress, 100);

  queue = enqueueDownload(queue, {
    id: 'd3',
    title: 'Clip Two',
    sourceWebsite: 'xvideos',
    sourceName: 'XVideos',
    mediaUrl: 'https://www.xvideos.com/file2.mp4',
    originalPageUrl: 'https://www.xvideos.com/video2/clip',
  });
  queue = cancelDownload(queue, 'd3');
  assert.equal(queue[0].status, 'cancelled');

  queue = clearFinishedDownloads(queue);
  assert.equal(queue.length, 0);
});
