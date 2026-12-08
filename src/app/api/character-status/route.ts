import { NextResponse } from 'next/server';
import { nanoBananaClient } from '@/lib/nano-banana';
import { protectedApi } from '@/lib/api-utils';
import type { AuthenticatedRequest } from '@/lib/api-utils';
import { placeholderAvatar } from '@/lib/influencers';

// Mock images for development: generated placeholders, never photos of real people.
const MOCK_CHARACTER_IMAGES = ['Mock A', 'Mock B', 'Mock C'].map((n, i) => placeholderAvatar(n, i));

export const GET = protectedApi(async (request: AuthenticatedRequest) => {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');

    if (!taskId) {
      return NextResponse.json({ error: 'taskId is required' }, { status: 400 });
    }

    // Handle mock tasks
    if (taskId.startsWith('mock_')) {
      const mockCreatedAt = parseInt(taskId.split('_')[2]) || Date.now();
      const elapsed = Date.now() - mockCreatedAt;

      // Simulate 5-second generation time
      if (elapsed < 5000) {
        const progress = Math.min(95, Math.floor((elapsed / 5000) * 100));
        return NextResponse.json({
          taskId,
          status: 'waiting',
          progress,
          imageUrls: [],
          message: 'Mock generation in progress...',
          isMock: true,
        });
      }

      // Return mock success
      const randomImage = MOCK_CHARACTER_IMAGES[Math.floor(Math.random() * MOCK_CHARACTER_IMAGES.length)];
      return NextResponse.json({
        taskId,
        status: 'success',
        progress: 100,
        imageUrls: [randomImage],
        imageUrl: randomImage,
        message: 'Mock generation complete',
        isMock: true,
      });
    }

    // Check API configuration
    if (!nanoBananaClient.isConfigured()) {
      return NextResponse.json(
        { error: 'API not configured', status: 'fail' },
        { status: 500 }
      );
    }

    // Get real status
    const status = await nanoBananaClient.getTaskStatus(taskId);
    const imageUrls = nanoBananaClient.parseResultUrls(status.data.resultJson);

    // Calculate progress
    let progress = 0;
    if (status.data.state === 'success') {
      progress = 100;
    } else if (status.data.state === 'fail') {
      progress = 0;
    } else {
      const elapsed = Date.now() - status.data.createTime;
      const estimatedTime = 30000; // 30 seconds estimated
      progress = Math.min(95, Math.floor((elapsed / estimatedTime) * 100));
    }

    return NextResponse.json({
      taskId: status.data.taskId,
      status: status.data.state,
      progress,
      imageUrls,
      imageUrl: imageUrls[0] || undefined,
      error: status.data.failMsg,
      errorCode: status.data.failCode,
      createdAt: status.data.createTime,
      completedAt: status.data.completeTime,
      processingTime: status.data.costTime,
    });

  } catch (error) {
    console.error('[Character Status] Error:', error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
