type QueuedRequest = {
  id: string;
  resolve: (value: any) => void;
  reject: (error: any) => void;
  execute: () => Promise<any>;
  addedAt: number;
};

class RequestQueue {
  private queues: Map<string, QueuedRequest[]> = new Map();
  private processing: Set<string> = new Set();
  private readonly MAX_QUEUE_SIZE = 3;
  private readonly REQUEST_TIMEOUT = 30000; // 30 seconds

  async enqueue<T>(userId: string, execute: () => Promise<T>): Promise<T> {
    const requestId = `${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    
    return new Promise((resolve, reject) => {
      const queue = this.queues.get(userId) || [];
      
      // Limit queue size per user
      if (queue.length >= this.MAX_QUEUE_SIZE) {
        reject(new Error('Too many pending requests. Please wait for previous requests to complete.'));
        return;
      }
      
      queue.push({
        id: requestId,
        resolve,
        reject,
        execute,
        addedAt: Date.now(),
      });
      
      this.queues.set(userId, queue);
      this.processQueue(userId);
    });
  }

  private async processQueue(userId: string): Promise<void> {
    if (this.processing.has(userId)) return;
    
    const queue = this.queues.get(userId);
    if (!queue || queue.length === 0) return;
    
    this.processing.add(userId);
    
    const request = queue.shift()!;
    this.queues.set(userId, queue);
    
    // Check if request has timed out while waiting
    if (Date.now() - request.addedAt > this.REQUEST_TIMEOUT) {
      request.reject(new Error('Request timed out while waiting in queue.'));
      this.processing.delete(userId);
      this.processQueue(userId);
      return;
    }
    
    try {
      const result = await Promise.race([
        request.execute(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request execution timed out.')), this.REQUEST_TIMEOUT)
        )
      ]);
      request.resolve(result);
    } catch (error) {
      request.reject(error);
    } finally {
      this.processing.delete(userId);
      // Process next in queue
      setImmediate(() => this.processQueue(userId));
    }
  }

  getQueueLength(userId: string): number {
    return this.queues.get(userId)?.length || 0;
  }

  isProcessing(userId: string): boolean {
    return this.processing.has(userId);
  }

  clearUserQueue(userId: string): void {
    const queue = this.queues.get(userId);
    if (queue) {
      queue.forEach(req => req.reject(new Error('Queue cleared.')));
      this.queues.delete(userId);
    }
  }
}

export const requestQueue = new RequestQueue();
