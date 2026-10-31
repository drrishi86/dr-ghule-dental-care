// src/lib/syncGuard.ts

type SyncTask = () => Promise<any>;

class DatabaseSyncGuard {
  private isSyncing: boolean = false;
  private queue: Array<{ taskId: string; resolve: (val: any) => void; reject: (err: any) => void; fn: () => Promise<any> }> = [];

  // १. इंटरनेट कनेक्शन तपासणे
  public isOnline(): boolean {
    return typeof navigator !== "undefined" ? navigator.onLine : true;
  }

  // २. रांगेनुसार सुरक्षित सिंक चालवणे (Queue-Backed Locking Mechanism)
  public async runSafeSync<T>(taskId: string, syncFunction: () => Promise<T>): Promise<T | null> {
    if (!this.isOnline()) {
      console.warn(`[SyncGuard] ऑफलाइन मोड: '${taskId}' टास्क सुरक्षितपणे रांगेत ठेवत आहे.`);
      try {
        const result = await syncFunction();
        return result;
      } catch {
        return null;
      }
    }

    if (this.isSyncing) {
      return new Promise((resolve, reject) => {
        this.queue.push({ taskId, resolve, reject, fn: syncFunction });
      });
    }

    this.isSyncing = true;
    try {
      const result = await syncFunction();
      return result;
    } catch (error) {
      console.error(`[SyncGuard] त्रुटी (${taskId}):`, error);
      return null;
    } finally {
      this.isSyncing = false;
      this.processNextInQueue();
    }
  }

  private async processNextInQueue() {
    if (this.queue.length === 0) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clinic_sync_queue_cleared"));
      }
      return;
    }
    
    if (this.isSyncing) return;
    const nextItem = this.queue.shift();
    if (!nextItem) return;

    this.isSyncing = true;
    try {
      const res = await nextItem.fn();
      nextItem.resolve(res);
    } catch (err) {
      nextItem.reject(err);
    } finally {
      this.isSyncing = false;
      this.processNextInQueue();
    }
  }

  public getStatus() {
    return {
      isOnline: this.isOnline(),
      isSyncing: this.isSyncing,
      pendingCount: this.queue.length,
    };
  }
}

export const syncGuard = new DatabaseSyncGuard();