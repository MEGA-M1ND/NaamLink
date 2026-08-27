interface Bucket {
  count: number;
  resetAt: number;
}

export class FixedWindowRateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly requestLimit: number,
    private readonly windowMs: number,
    private readonly bucketLimit: number
  ) {}

  isLimited(key: string, now = Date.now()) {
    this.prune(now);
    const bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= this.bucketLimit) return true;
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return false;
    }
    bucket.count += 1;
    return bucket.count > this.requestLimit;
  }

  activeBucketCount(now = Date.now()) {
    this.prune(now);
    return this.buckets.size;
  }

  private prune(now: number) {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
